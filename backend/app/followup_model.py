"""Local follow-up question model. FOLLOWUP_MODEL=local|off (any other value is off; the app warns at startup).

local : a small Korean GGUF model run by llama.cpp (llama-cpp-python) on this server's CPU. Nothing is sent out.
        The model is loaded on the first request (or at startup with FOLLOWUP_PRELOAD) and reused. The file comes
        from the Hugging Face cache; only when it is missing is it downloaded, once (FOLLOWUP_ALLOW_DOWNLOAD).
off   : never loads anything. Callers use their template question.

generate() never raises and never takes longer than FOLLOWUP_TIMEOUT_SEC: waiting for a running generation and
generating share that limit. One generation runs at a time. No work is done for a request that has given up:
a generation is not started with less than MIN_GENERATION_SEC left, also when a slow load ends late.
A reply that fails validation gets one more try (MAX_ATTEMPTS), told what was wrong, when as much time is left
as the first try took. A generation
that passes the limit anyway keeps running (llama.cpp cannot be interrupted); its reply is dropped.
While the model is loading (first download, preload, a retry), only the request that started the load waits for
it; the others get "unavailable" at once instead of holding a server thread for the whole limit.
A failed load is tried again only after LOAD_RETRY_SEC, so requests do not retry a download each time but the
model recovers by itself (e.g. the network was not up at boot). A missing library is not retried.

llama_cpp and huggingface_hub are imported only inside the loader: the app and tests run without them
(backend/requirements-followup.txt installs them).
"""
import copy
import importlib.util
import logging
import sys
import threading
import time
from dataclasses import dataclass

from .config import settings
from .followup_text import build_messages, retry_messages, validate_followup

log = logging.getLogger(__name__)

# A 1,200-character answer full of numbers measured 1,178-1,256 prompt tokens with EXAONE (each digit is a token),
# and its second try (the failed reply and what was wrong) 1,395-1,473; 2048 leaves room for MAX_TOKENS after both.
# See docs/adr/0002-local-ai-only.md
N_CTX = 2048
MAX_TOKENS = 96
# The EXAONE 4.0 model card suggests 0.1 for Korean conversation with the 1.2B model (less code switching)
TEMPERATURE = 0.1
# A reply that fails validation gets one more try, told what was wrong (followup_text.retry_messages)
MAX_ATTEMPTS = 2
# Do not start a generation with less time left than this: it could not finish and would only hold the model
MIN_GENERATION_SEC = 1.0
# After a failed load (download, cache, model file), the next try waits this long (seconds)
LOAD_RETRY_SEC = 600.0
_POLL_SEC = 0.05  # how often a request waiting for the model checks whether a load has started

_NOT_INSTALLED = ("The local follow-up model is not installed. "
                  "Install backend/requirements-followup.txt, then restart the server.")


@dataclass
class FollowupResult:
    text: str | None  # validated Korean follow-up question, None when the caller should use its template
    fallback_reason: str | None  # "off" | "unavailable" | "timeout" | "error" | a validate_followup reason code
    elapsed_ms: int
    attempts: int = 0  # generations run for this request (0 when the model was not asked)


@dataclass
class Attempt:
    raw: str  # the model's reply as written
    reason: str | None  # None when it passed validate_followup
    seconds: float
    reply: dict  # the llama.cpp response (usage, finish_reason) for the probe


def ask_model(model, question: str, transcript: str, ask: str, deadline: float,
              **options) -> tuple[str | None, str | None, list[Attempt]]:
    """Generate and validate, with one more try after a failed reply: (question or None, reason, attempts).
    The second try starts only when at least as much time is left as the first one took. `options` override
    the generation settings (the probe passes temperature and seed)."""
    settings_ = {"max_tokens": MAX_TOKENS, "temperature": TEMPERATURE, **options}
    messages = build_messages(question, transcript, ask)
    attempts: list[Attempt] = []
    while True:
        started = time.monotonic()
        reply = model.create_chat_completion(messages=messages, **settings_)
        raw = reply["choices"][0]["message"]["content"] or ""
        text, reason = validate_followup(raw, question, transcript, ask)
        took = time.monotonic() - started
        attempts.append(Attempt(raw, reason, took, reply))
        if text is not None:
            return text, None, attempts
        if len(attempts) >= MAX_ATTEMPTS or deadline - time.monotonic() < max(took, MIN_GENERATION_SEC):
            return None, reason, attempts
        messages = retry_messages(messages, raw, reason)


def _loader(cfg):
    """Open the configured GGUF model with llama.cpp. Tests replace this function: (settings) -> object with
    create_chat_completion(messages, max_tokens, temperature) -> dict.

    The file is looked up in the cache first and downloaded only when missing (and FOLLOWUP_ALLOW_DOWNLOAD is on);
    the cache-only lookup is the per-call form of HF offline mode. Llama.from_pretrained is not used because it
    lists the repository online on every load, so it would contact Hugging Face at each start and fail offline
    even with the file cached.
    """
    return open_gguf(cfg.followup_model_repo, cfg.followup_model_file, cfg.followup_model_dir or None,
                     cfg.followup_allow_download, cfg.followup_threads, N_CTX)


def open_gguf(repo: str, name: str, cache: str | None, allow_download: bool, threads: int, n_ctx: int):
    """A GGUF model from the Hugging Face cache, opened with llama.cpp (also used by question_polish)."""
    from huggingface_hub import hf_hub_download
    from llama_cpp import Llama

    try:
        path = hf_hub_download(repo_id=repo, filename=name, cache_dir=cache, local_files_only=True)
    except OSError:  # not in the cache yet (LocalEntryNotFoundError)
        if not allow_download:
            raise FileNotFoundError(f"{repo}/{name} is not in the cache and downloads are off") from None
        log.info("follow-up model: downloading %s/%s (first use only)", repo, name)
        path = hf_hub_download(repo_id=repo, filename=name, cache_dir=cache)
    # n_threads_batch too: llama.cpp would otherwise use every core for reading the prompt.
    # use_mmap=False reads the weights into the process's own memory instead of mapping the file: the model then counts
    # as used memory, and the OS cannot drop its pages while the server is idle, so the first request after a quiet
    # night does not read them again
    return Llama(model_path=path, n_ctx=n_ctx, n_threads=threads, n_threads_batch=threads, use_mmap=False, verbose=False)


def _describe(e: Exception, allow_download: bool | None = None, what: str = "follow-up", env: str = "FOLLOWUP") -> str:
    """Why the model is unavailable, safe to show on /health (no paths or raw library messages)."""
    if isinstance(e, ImportError):
        return _NOT_INSTALLED
    if isinstance(e, OSError):
        if not (settings.followup_allow_download if allow_download is None else allow_download):
            return (f"The {what} model is not in the local cache and downloading is turned off. "
                    "The server checks the cache again in a few minutes.")
        return (f"The {what} model could not be downloaded. Check the network connection; "
                "the server tries again in a few minutes.")
    # An older llama.cpp fails here too: it cannot read a newer architecture (EXAONE 4 was tested with 0.3.36)
    return (f"The {what} model could not be loaded. Check {env}_MODEL_REPO and {env}_MODEL_FILE, "
            "or upgrade llama-cpp-python; the server tries again in a few minutes.")


class _Unavailable(Exception):
    """The model cannot be used now: it failed to load (and the retry wait is not over), or another thread is
    loading it. The public reason of a failure is in the runner's error."""


class _Runner:
    """The loaded model, its state, and the one-at-a-time slot. Tests start each case with a fresh runner."""

    def __init__(self, installed: bool | None = None, opener=None, name=None, what: str = "follow-up",
                 env: str = "FOLLOWUP"):
        # opener() opens the model and name() says which one, for the logs. The defaults are the follow-up model's;
        # question_polish gives its own. _loader is looked up at load time so tests can replace it
        self._open = opener or (lambda: _loader(settings))
        self._name = name or (lambda: f"{settings.followup_model_repo}/{settings.followup_model_file}")
        self._what, self._env = what, env
        self.model = None
        self.state = "idle"  # idle | loading | ready | error
        self.error: str | None = None
        self._failed_at = 0.0  # time.monotonic() of the last failed load
        self._retry = True  # False after ImportError: installing the library needs a restart anyway
        self._installed = installed
        self._load_lock = threading.Lock()
        # Two generations on a laptop CPU slow each other down: run one, let the next wait within its time limit
        self.slot = threading.Semaphore(1)

    def installed(self) -> bool:
        if self._installed is None:
            self._installed = "llama_cpp" in sys.modules or importlib.util.find_spec("llama_cpp") is not None
        return self._installed

    def load(self, wait: bool = True):
        """The model, loaded once even when requests arrive together. Raises _Unavailable after a failed load
        until LOAD_RETRY_SEC has passed. With wait=False (requests) it also raises when another thread is loading,
        instead of waiting for a load that can take minutes."""
        if self.model is not None:
            return self.model
        if not self._load_lock.acquire(blocking=wait):
            raise _Unavailable("loading")
        try:
            if self.model is not None:
                return self.model
            if self.state == "error" and not (self._retry and time.monotonic() - self._failed_at >= LOAD_RETRY_SEC):
                raise _Unavailable(self.error)
            if self.state == "error":
                log.info("%s model: trying to load again after a failure", self._what)
            self.state = "loading"  # the last error stays visible until this try ends
            started = time.monotonic()
            try:
                model = self._open()
            except Exception as e:
                log.warning("%s model: cannot load %s: %r", self._what, self._name(), e)
                self.state, self.error = "error", _describe(e, what=self._what, env=self._env)
                self._failed_at, self._retry = time.monotonic(), not isinstance(e, ImportError)
                raise _Unavailable(self.error) from e
            self.model, self.state, self.error = model, "ready", None
            log.info("%s model: loaded %s in %.1fs", self._what, self._name(), time.monotonic() - started)
            return model
        finally:
            self._load_lock.release()


_runner = _Runner()


def _local() -> bool:
    return settings.followup_model == "local"


def _take_slot(runner: _Runner, deadline: float) -> str | None:
    """Wait for the model until the deadline: None once this request holds it, else the fallback reason.
    A load in progress ends the wait at once ("unavailable"): the request that started it is the one that waits."""
    while runner.state != "loading":
        remaining = deadline - time.monotonic()
        if runner.slot.acquire(timeout=max(0.0, min(remaining, _POLL_SEC))):
            return None
        if remaining <= _POLL_SEC:
            return "timeout"
    return "unavailable"


def status() -> dict:
    """For /health. Never loads the model."""
    if not _local():
        return {"mode": "off", "available": False, "model": None, "state": "idle", "error": None}
    r = _runner
    available, error = r.state != "error", r.error
    if r.state == "idle" and not r.installed():
        available, error = False, _NOT_INSTALLED
    return {"mode": "local", "available": available, "state": r.state, "error": error,
            "model": f"{settings.followup_model_repo}/{settings.followup_model_file}"}


def generate(question: str, transcript: str, ask: str) -> FollowupResult:
    """One follow-up question from the local model, or text=None with the reason to use the template instead.
    `ask` is what the follow-up should ask about (coaching.followup_ask); empty uses a general request."""
    started = time.monotonic()

    def result(text: str | None, reason: str | None, attempts: int = 0) -> FollowupResult:
        return FollowupResult(text, reason, int((time.monotonic() - started) * 1000), attempts)

    if not _local():
        return result(None, "off")
    runner = _runner  # this request keeps the runner it started with
    limit = settings.followup_timeout_sec
    deadline = started + limit
    waited = _take_slot(runner, deadline)
    if waited == "unavailable":
        log.info("follow-up model: still loading, using the template")
        return result(None, waited)
    if waited == "timeout":
        log.info("follow-up model: still busy after %.0fs, using the template", limit)
        return result(None, waited)
    if deadline - time.monotonic() < MIN_GENERATION_SEC:
        runner.slot.release()
        log.info("follow-up model: too little time left after waiting, using the template")
        return result(None, "timeout")
    out: dict = {}

    def work():  # owns the slot from here and frees it when it ends, even after the limit
        try:
            model = runner.load(wait=False)
            if deadline - time.monotonic() < MIN_GENERATION_SEC:  # the load ended (too) late: nobody waits now
                log.info("follow-up model: loaded after the request's limit, not generating")
                out["result"] = (None, "timeout")
                return
            text, reason, attempts = ask_model(model, question, transcript, ask, deadline)
            out["result"] = (text, reason, len(attempts))
            if time.monotonic() > deadline:
                log.info("follow-up model: a generation ended %.1fs after its limit; its reply was dropped",
                         time.monotonic() - deadline)
        except _Unavailable:
            out["result"] = (None, "unavailable")
        except Exception as e:
            log.warning("follow-up model: generation failed: %r", e)
            out["result"] = (None, "error", 1)
        finally:
            runner.slot.release()

    worker = threading.Thread(target=work, name="followup-generate", daemon=True)
    try:
        worker.start()
    except RuntimeError as e:  # cannot start a thread: the worker will never free the slot
        runner.slot.release()
        log.warning("follow-up model: cannot start a worker: %r", e)
        return result(None, "error")
    worker.join(timeout=max(0.0, deadline - time.monotonic()))
    if worker.is_alive():
        log.warning("follow-up model: no reply within %.0fs, using the template", limit)
        return result(None, "timeout")
    return result(*out.get("result", (None, "error")))


def preload() -> None:
    """Load the model before the first request (FOLLOWUP_PRELOAD). Failures are logged and shown by status()."""
    if not _local():
        return
    try:
        _runner.load()
    except Exception:
        pass  # load() logged it and status() reports it


def _cli(argv: list[str]) -> int:
    """python -m app.followup_model download: put the model file in the cache before the server needs it, and open
    it once with llama.cpp to prove it works on this CPU. Downloads even when FOLLOWUP_ALLOW_DOWNLOAD is false."""
    if argv != ["download"]:
        print("usage: python -m app.followup_model download", file=sys.stderr)
        return 2
    cfg = copy.copy(settings)
    cfg.followup_allow_download = True
    try:
        _loader(cfg)
    except Exception as e:
        log.warning("follow-up model: download or load failed: %r", e)
        print(_describe(e, allow_download=True), file=sys.stderr)
        return 1
    print(f"ready: {cfg.followup_model_repo}/{cfg.followup_model_file}")
    return 0


if __name__ == "__main__":
    sys.exit(_cli(sys.argv[1:]))
