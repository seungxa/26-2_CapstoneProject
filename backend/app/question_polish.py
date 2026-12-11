"""Question polishing with a local model. POLISH_MODEL=local|off (any other value is off; the app warns at startup).

The rule templates (llm.template_questions) quote the essay or the posting and wrap the quote in a fixed frame.
A local model rewrites the frame so it reads like an interviewer; every rewrite is checked, and any that changes a
quote, adds a number, runs to two sentences or stops being a question is dropped for the rule question.
Nothing is sent out: the model runs on this server's CPU with llama.cpp, like the follow-up model
(docs/adr/0011-question-polish-model.md).

polish() never raises and never takes longer than POLISH_TIMEOUT_SEC for one request: questions it has not reached
by then stay as the rules wrote them. One polishing runs at a time; the model is loaded on first use, or at startup
with POLISH_PRELOAD. The loading, retry and status rules are the follow-up model's (followup_model._Runner).
"""
import logging
import re
import threading
import time
from dataclasses import dataclass

from . import followup_model
from .config import settings
from .followup_text import FORBIDDEN, _ENDING, _SENTENCE_END, _clean

log = logging.getLogger(__name__)

# The longest template is about 150 characters; a rewrite, its prompt and the rules fit in 1,024 tokens
N_CTX = 1024
MAX_TOKENS = 200
TEMPERATURE = 0.1
# A fixed seed: the same rule question gives the same rewrite, so generating again finds it already saved
SEED = 0

_SYSTEM = ("당신은 면접 질문의 말투만 다듬는 편집자입니다. 규칙: 1) 큰따옴표 안의 인용은 큰따옴표째 한 글자도 바꾸지 말고 "
           "그대로 둡니다. 2) 원문에 없는 숫자, 경험, 사실, 역할을 더하지 않습니다. 3) 묻는 내용은 빼지 않습니다. "
           "4) 면접관이 말하듯 자연스러운 한 문장 질문으로 씁니다. 고친 질문 한 문장만 쓰세요.")
_QUOTE = re.compile(r"\"([^\"]+)\"")
_CURLY = str.maketrans({"“": '"', "”": '"'})
_DIGITS = re.compile(r"\d+(?:\.\d+)?")
# Words of the prompt that a rewrite sometimes repeats ("원래 질문에 …")
_LEAK = ("원래 질문", "고친 질문", "편집자")


def quotes(text: str) -> list[str]:
    """The quoted parts of a question, without spaces: what a rewrite keeps and what marks a question as seen."""
    return [re.sub(r"\s+", "", q) for q in _QUOTE.findall(text or "")]


def build_messages(question: str) -> list[dict]:
    return [{"role": "system", "content": _SYSTEM}, {"role": "user", "content": f"원래 질문: {question}\n고친 질문:"}]


def validate_polish(question: str, raw: str) -> tuple[str | None, str | None]:
    """The rewrite, or None and why it cannot replace `question`."""
    text = _clean(raw).translate(_CURLY)
    if not text:
        return None, "empty"
    letters = [c for c in text if c.isalpha()]
    if not letters or sum("가" <= c <= "힣" for c in letters) / len(letters) < 0.5:
        return None, "not_korean"
    if not 15 <= len(text) <= max(200, len(question) + 60):
        return None, "length"
    if not (text.endswith("?") or _ENDING.search(text)):
        return None, "not_question"
    if _SENTENCE_END.search(text.rstrip("?？!！.")):
        return None, "not_one_sentence"
    if any(word in text for word in _LEAK):
        return None, "leaked_prompt"
    kept = re.sub(r"\s+", "", text)
    if any(q not in kept for q in quotes(question)):
        return None, "quote_changed"
    if set(_DIGITS.findall(text)) - set(_DIGITS.findall(question)):
        return None, "new_number"
    if text.count("(") > question.count("("):
        return None, "added_aside"  # "(예: 이전 프로젝트에서 …)": an example the applicant never gave
    if any(word in text and word not in question for word in FORBIDDEN):
        return None, "forbidden"
    return text, None


@dataclass
class Polished:
    text: str  # the rewrite, or the question as it was
    polished: bool
    reason: str | None  # why it was kept: "off" | "unavailable" | "timeout" | "error" | a validate_polish reason


def _local() -> bool:
    return settings.polish_model == "local"


def _open():
    """Tests replace this function: () -> object with create_chat_completion(messages, max_tokens, temperature, seed)."""
    return followup_model.open_gguf(settings.polish_model_repo, settings.polish_model_file,
                                    settings.followup_model_dir or None, settings.followup_allow_download,
                                    settings.polish_threads, N_CTX)


def _runner_for_polish() -> followup_model._Runner:
    return followup_model._Runner(opener=lambda: _open(), what="question polish", env="POLISH",
                                  name=lambda: f"{settings.polish_model_repo}/{settings.polish_model_file}")


_runner = _runner_for_polish()


def polish(texts: list[str]) -> list[Polished]:
    """Each question rewritten, or as it was with the reason. Takes at most POLISH_TIMEOUT_SEC in all."""
    if not _local() or not texts:
        return [Polished(t, False, "off") for t in texts]
    runner = _runner
    deadline = time.monotonic() + settings.polish_timeout_sec
    out = [Polished(t, False, "timeout") for t in texts]
    waited = followup_model._take_slot(runner, deadline)
    if waited:
        return [Polished(t, False, waited) for t in texts]

    def work():  # owns the slot from here and frees it when it ends, even after the limit
        try:
            model = runner.load(wait=False)
            for i, question in enumerate(texts):
                if deadline - time.monotonic() < followup_model.MIN_GENERATION_SEC:
                    return
                reply = model.create_chat_completion(messages=build_messages(question), max_tokens=MAX_TOKENS,
                                                     temperature=TEMPERATURE, seed=SEED)
                text, reason = validate_polish(question, reply["choices"][0]["message"]["content"] or "")
                if time.monotonic() > deadline:
                    return  # the request has moved on: its list is no longer read
                out[i] = Polished(text, True, None) if text else Polished(question, False, reason)
        except followup_model._Unavailable:
            for i, p in enumerate(out):
                if p.reason == "timeout":
                    out[i] = Polished(p.text, False, "unavailable")
        except Exception as e:
            log.warning("question polish: generation failed: %r", e)
            for i, p in enumerate(out):
                if p.reason == "timeout":
                    out[i] = Polished(p.text, False, "error")
        finally:
            runner.slot.release()

    worker = threading.Thread(target=work, name="question-polish", daemon=True)
    try:
        worker.start()
    except RuntimeError as e:
        runner.slot.release()
        log.warning("question polish: cannot start a worker: %r", e)
        return [Polished(t, False, "error") for t in texts]
    worker.join(timeout=max(0.0, deadline - time.monotonic()))
    done = list(out)
    kept = [p.reason for p in done if not p.polished]
    if kept:
        log.info("question polish: %d of %d kept as written (%s)", len(kept), len(texts), ", ".join(sorted(set(kept))))
    return done


def status() -> dict:
    """For /health. Never loads the model."""
    if not _local():
        return {"mode": "off", "available": False, "model": None, "state": "idle", "error": None}
    r = _runner
    available, error = r.state != "error", r.error
    if r.state == "idle" and not r.installed():
        available, error = False, followup_model._NOT_INSTALLED
    return {"mode": "local", "available": available, "state": r.state, "error": error,
            "model": f"{settings.polish_model_repo}/{settings.polish_model_file}"}


def preload() -> None:
    """Load the model before the first request (POLISH_PRELOAD). Failures are logged and shown by status()."""
    if not _local():
        return
    try:
        _runner.load()
    except Exception:
        pass  # load() logged it and status() reports it
