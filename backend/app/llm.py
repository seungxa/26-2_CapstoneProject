"""규칙 기반 도우미: 맞춤 질문 템플릿과 인용 확인. 외부 서비스를 부르지 않는다.

모듈 이름은 예전 OpenAI 호출 모듈(llm)을 그대로 쓴다. 맞춤 질문은 템플릿으로만 만들고, 답변 코칭은 coaching._basic이 한다.
"""
import re

from .config import settings


# ───────── 맞춤 질문(템플릿) ─────────

_EXPERIENCE_HINT = re.compile(r"(경험|프로젝트|담당|개선|해결|협업|리더|성과|달성|극복|도전)")


def _has_final(word: str) -> bool:
    """마지막 글자가 받침 있는 한글이면 True. 한글이 아니면(영문·숫자) 받침 없는 것으로 본다."""
    ch = word[-1:] if word else ""
    return "가" <= ch <= "힣" and (ord(ch) - 0xAC00) % 28 != 0


def _ro(word: str) -> str:
    """'(으)로': 받침이 없거나 ㄹ 받침이면 '로'."""
    ch = word[-1:] if word else ""
    rieul = "가" <= ch <= "힣" and (ord(ch) - 0xAC00) % 28 == 8
    return word + ("으로" if _has_final(word) and not rieul else "로")


def _eul(word: str) -> str:
    return word + ("을" if _has_final(word) else "를")


def _profile_question(item: dict, position: str) -> tuple[str, str, str, list[str]]:
    """(분류, 질문, 질문 유형, 역량). 팀 Profile의 항목 하나로 만드는 질문."""
    kind, title, role, detail = item["kind"], item["title"], item.get("role") or "", item.get("detail") or ""
    if kind == "experience":
        where = f"{title}에서 {_ro(role)} 일하며" if role else f"{title}에서 일하며"
        return "직무", f"{where} 맡은 일과 가장 큰 성과를 구체적으로 말씀해 주세요.", "behavioral", ["problem_solving"]
    if kind == "activity":
        if detail and _EXPERIENCE_HINT.search(detail):
            return "인성", f"'{title}' 활동에서 본인이 맡은 역할과, 그 과정에서 겪은 어려움을 어떻게 풀었는지 말씀해 주세요.", "behavioral", ["collaboration", "problem_solving"]
        return "인성", f"'{title}' 활동에서 본인이 맡은 역할과 그 활동에서 배운 점을 말씀해 주세요.", "behavioral", ["collaboration"]
    if kind == "award":
        return "인성", f"'{title}' 수상 과정에서 본인이 기여한 부분과 가장 어려웠던 점을 말씀해 주세요.", "project_deep_dive", ["problem_solving"]
    if kind == "license":
        return "직무", f"{_eul(title)} 취득한 이유와, {position} 업무에 어떻게 활용할 수 있을지 말씀해 주세요.", "motivation", ["technical_expertise"]
    return "직무", f"{_eul(title)} 전공하며 배운 것 중 {position} 업무에 가장 도움이 될 내용은 무엇인가요?", "self_description", ["technical_expertise"]


_PROFILE_ORDER = {"experience": 0, "activity": 1, "award": 2, "license": 3, "education": 4}


def template_questions(company: str, position: str, essay: str, count: int, profile_items=()) -> list[dict]:
    """규칙 기반 맞춤 질문. 순서: 자소서의 경험 문장 인용 → 팀 Profile 항목(경력·활동·수상·자격·전공) → 회사·직무 템플릿.
    자소서와 프로필이 둘 다 있으면 각각 절반까지만 쓰고 나머지는 회사·직무 템플릿으로 채운다."""
    company = company or "저희 회사"
    position = position or "해당 직무"
    qs: list[dict] = []
    def template(category, text, question_type, keys):
        item={"category":category,"text":text}
        if settings.practice_insights_enabled:
            item.update(question_type=question_type,competency_keys=keys,tagging_source="rule")
        return item
    sentences = [s.strip() for s in re.split(r"(?<=[.!?。])\s+|\n+", essay or "") if len(s.strip()) >= 15]
    for s in sentences:
        if _EXPERIENCE_HINT.search(s):
            quote = s if len(s) <= 60 else s[:57] + "…"
            qs.append(template("직무", f"자기소개서에 \"{quote}\"라고 쓰셨는데, 그때 본인의 역할과 결과를 구체적으로 설명해 주세요.", "behavioral", []))
        if len(qs) >= max(1, count // 2):
            break
    items = sorted((dict(i) for i in profile_items), key=lambda i: _PROFILE_ORDER.get(i["kind"], 9))
    limit = len(qs) + (max(1, count // 2) if sentences else count)
    for item in items:
        if len(qs) >= min(limit, count):
            break
        qs.append(template(*_profile_question(item, position)))
    base = [
        template("기업", f"{company}에 지원한 이유와, 입사 후 {position}로서 이루고 싶은 목표를 말씀해 주세요.","motivation",[]),
        template("직무", f"{position} 직무에 필요한 역량은 무엇이라고 생각하며, 본인은 그 역량을 어떻게 갖췄나요?","self_description",["technical_expertise"]),
        template("상황", "팀원과 의견이 크게 엇갈렸던 상황에서 어떻게 조율했는지 말씀해 주세요.","behavioral",["communication","collaboration"]),
        template("인성", "가장 크게 실패했던 경험과 그 경험에서 배운 점을 말씀해 주세요.","behavioral",["adaptability"]),
        template("기업", f"{company}의 최근 사업이나 서비스 중 관심 있게 본 것과, 개선하고 싶은 점이 있다면 말씀해 주세요.","knowledge",["analytical_thinking"]),
        template("직무", f"입사 후 3년 안에 {position}로서 어떤 전문성을 쌓고 싶은지 말씀해 주세요.","motivation",[]),
    ]
    for q in base:
        if len(qs) >= count:
            break
        qs.append(q)
    return qs[:count]


# ───────── 인용 확인 ─────────

# 인용 앞뒤에 붙는 따옴표·말줄임표
_QUOTE_EDGES = re.compile(r"^(?:[\s\"'“”‘’「」『』…]|\.{2,})+|(?:[\s\"'“”‘’「」『』…]|\.{2,})+$")
# 느슨한 인용 비교: 문장부호·따옴표로 끊고, 홀로 쓰인 말버릇은 뺀다
_WORD = re.compile(r"[^\s.,!?…~·\"'“”‘’「」『』()\[\]]+")
_FILLERS = {"음", "어", "그"}
MIN_QUOTE_CHARS = 4  # 근거로 인정하는 인용의 최소 글자 수(공백·문장부호·말버릇 제외)


def _squash(text: str) -> str:
    return " ".join(text.split())


def _loose(text: str) -> tuple[str, list[int]]:
    """문장부호·말버릇을 뺀 비교용 문자열과, 그 글자마다 원래 문자열에서의 위치."""
    out: list[str] = []
    pos: list[int] = []
    for m in _WORD.finditer(text or ""):
        if m.group() in _FILLERS:
            continue
        if out:
            out.append(" ")
            pos.append(m.start())
        out.extend(m.group())
        pos.extend(range(m.start(), m.end()))
    return "".join(out), pos


def verify_quote(quote, transcript: str) -> tuple[str | None, bool | None]:
    """인용이 전사문의 실제 구간인지 확인한다. (인용, 확인 여부) — 비었으면 (None, None), 지어냈으면 (None, False).

    문장부호나 말버릇(음·어·그)만 다르면 같은 구간으로 보고, 화면에는 전사문의 그 구간을 그대로 보여준다.
    """
    if not isinstance(quote, str):
        return None, None
    q = _squash(_QUOTE_EDGES.sub("", quote))
    if not q:
        return None, None
    lq, _ = _loose(q)
    if not lq:  # 말버릇·문장부호뿐인 인용은 빈 인용으로 본다
        return None, None
    if len(lq.replace(" ", "")) < MIN_QUOTE_CHARS:  # '네', '저는'처럼 짧은 인용은 근거로 치지 않는다
        return None, False
    if q in _squash(transcript or ""):
        return q, True
    lt, pos = _loose(transcript or "")
    i = lt.find(lq)
    if i < 0:
        return None, False
    return _squash((transcript or "")[pos[i]: pos[i + len(lq) - 1] + 1]), True
