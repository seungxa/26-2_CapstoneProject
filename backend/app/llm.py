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


def _said(quote: str) -> str:
    """인용 뒤 '(이)라고': "…경험"이라고, "…줄였습니다"라고."""
    return f"\"{quote}\"" + ("이라고" if _has_final(quote) else "라고")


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


# 자소서 문장에서 면접관이 파고드는 근거: 수치(측정), 결정(선택 이유), 본인 역할.
# 인원수("5명의 일정을 조율")는 결과가 아니라 맥락이라 측정 근거로 보지 않는다
_MEASURE = re.compile(r"\d+(?:\.\d+)?\s*(?:%|퍼센트|배|건|시간|초|분|일|주|개월|만|억|원|점|위|ms)|절반|두 배|세 배")
_DECISION = re.compile(r"(선택|결정|판단|도입|전환|바꾸|바꿨|제안)")
_ROLE = re.compile(r"(담당|맡아|맡았|맡은|주도|이끌|이끌었|리드|직접)")
# 공고 머리말은 회사마다 다르다(자격 요건 / 이런 분을 찾아요 / Requirements …). 머리말 줄을 만나면 그 아래 줄의 종류가 바뀐다.
# 복리후생·채용 절차·근무 조건 같은 구역은 질문 근거가 아니라 건너뛴다. 자격 요건 → 주요 업무 → 우대 사항 순으로 쓴다
_POSTING_HEAD = [
    ("preferred", re.compile(r"(우대|더\s*좋아요|있으면\s*좋|플러스|preferred|nice to have|bonus)", re.I)),
    ("requirement", re.compile(r"(자격|필수|요건|필요\s*역량|지원\s*조건|이런\s*분|찾고\s*있어요|찾아요|requirements?|qualifications?|who you are|must have)", re.I)),
    ("task", re.compile(r"(주요\s*업무|담당\s*업무|하는\s*일|업무\s*내용|함께\s*할\s*일|이런\s*일|합류하면|맡게\s*될|responsibilit|what you.ll do|role|job description)", re.I)),
    ("skip", re.compile(r"(복리\s*후생|혜택|채용\s*(절차|과정|전형)|전형\s*절차|근무\s*(조건|지|시간|형태)|접수|마감|제출\s*서류|고용\s*형태|급여|연봉|문의|benefits?|perks|hiring process|location)", re.I)),
]
_BULLET = re.compile(r"^[\s\-*•·●○▪■□◦‣>✓✔]+|^\s*\d+[.)]\s*")
_JOSA = re.compile(r"(으로|에서|에게|까지|부터|이나|이며|하고|하여|해서|했고|했던|하는|하며|을|를|이|가|은|는|에|와|과|의|도|로|만)$")
_STOP = {"경험", "있습니다", "했습니다", "위해", "통해", "대한", "관련", "업무", "직무", "능력", "이해", "사용", "활용", "개발", "경력", "이상", "가능", "우대"}


# 절이 끝나는 어절: 쉼표, 연결 어미(-고·-며·-서·-려·-지만·-는데). '프로젝트에서'의 '에서'는 조사라 뺀다
_CLAUSE_END = re.compile(r"(?:,|고|며|(?<!에)서|려|지만|는데)$")


def _quote(text: str, limit: int, keep: re.Pattern | None = None) -> str:
    """인용은 말줄임 없이 온전한 절 단위로. 길면 근거(keep)가 든 절만, 맞는 절이 없으면 문장 전체."""
    text = text.strip().rstrip(".")
    if len(text) <= limit:
        return text
    clauses, cur = [], []
    for word in text.split():
        cur.append(word)
        if _CLAUSE_END.search(word):
            clauses.append(" ".join(cur).rstrip(","))
            cur = []
    if cur:
        clauses.append(" ".join(cur))
    best = ""
    for i in range(len(clauses)):
        for j in range(i, len(clauses)):
            span = " ".join(clauses[i : j + 1])
            if len(span) > limit:
                break
            if (keep is None or keep.search(span)) and len(span) > len(best):
                best = span
    return best or text


_EVIDENCE = re.compile(f"{_MEASURE.pattern}|{_DECISION.pattern}|{_ROLE.pattern}")


def _essay_evidence(essay: str) -> list[tuple[str, str]]:
    """(문장, 근거 종류) 점수 높은 순. 자소서 문항 줄("Q. …")은 인용하지 않는다."""
    lines = [re.sub(r"^A\.\s*", "", line) for line in (essay or "").splitlines() if not line.strip().startswith("Q.")]
    sentences = [s.strip() for s in re.split(r"(?<=[.!?。])\s+|\n+", "\n".join(lines)) if len(s.strip()) >= 15]
    scored = []
    for i, s in enumerate(sentences):
        measure, decision, role = bool(_MEASURE.search(s)), bool(_DECISION.search(s)), bool(_ROLE.search(s))
        score = 3 * measure + 2 * decision + 2 * role + bool(_EXPERIENCE_HINT.search(s))
        if score:
            kind = "measure" if measure else "decision" if decision else "role"
            scored.append((-score, i, s, kind))
    return [(s, kind) for _, _, s, kind in sorted(scored)]


def _posting_lines(posting: str) -> list[tuple[str, str]]:
    """공고 본문의 줄을 (줄, 종류)로. 머리말 아래 줄은 그 머리말의 종류, 머리말이 없으면 주요 업무로 본다.
    줄바꿈 없이 한 덩어리로 붙여 넣은 공고는 문장 단위로 나눠 본다."""
    text = posting or ""
    if text.count("\n") < 2:
        text = re.sub(r"(?<=[.!?。])\s+|\s*[•·●▪■]\s*", "\n", text)
    kind, out = "task", []
    for raw in text.splitlines():
        line = _BULLET.sub("", raw).strip().strip("[]<>【】#*: ")
        if not line:
            continue
        head = next((k for k, pattern in _POSTING_HEAD if pattern.search(line)), None)
        if head and (len(line) <= 25 or raw.strip().endswith(":") or raw.strip().startswith(("[", "<", "【", "#", "■"))):
            kind = head
            continue
        if kind != "skip" and 6 <= len(line) <= 120:
            out.append((line, kind))
    order = {"requirement": 0, "task": 1, "preferred": 2}
    return sorted(out, key=lambda x: order[x[1]])


def _words(text: str) -> set[str]:
    words = set()
    for w in re.findall(r"[가-힣]{2,}|[A-Za-z][A-Za-z0-9+#.]*", text):
        w = w.lower() if w.isascii() else _JOSA.sub("", w)
        if len(w) >= 2 and w not in _STOP:
            words.add(w)
    return words


def template_questions(company: str, position: str, essay: str, count: int, profile_items=(), job_description: str = "") -> list[dict]:
    """규칙 기반 맞춤 질문(외부 서비스 없음). 순서: 자소서와 공고를 잇는 질문 → 자소서 근거(수치·결정·역할) 질문과
    공고(자격 요건·주요 업무·우대) 질문 번갈아 → 팀 Profile 항목 → 회사·직무 템플릿.
    Profile 항목이 있으면 지원서 자료 질문은 절반 남짓까지만 쓰고 나머지 자리를 Profile에 준다."""
    company = company or "저희 회사"
    position = position or "해당 직무"
    qs: list[dict] = []
    def template(category, text, question_type, keys):
        item={"category":category,"text":text}
        if settings.practice_insights_enabled:
            item.update(question_type=question_type,competency_keys=keys,tagging_source="rule")
        return item

    def from_essay(sentence: str, kind: str) -> dict:
        q = _quote(sentence, 60, _EVIDENCE)
        if kind == "measure":
            return template("직무", f"자기소개서에 {_said(q)} 쓰셨는데, 그 결과는 어떻게 측정했고 그중 본인이 직접 한 일은 무엇인가요?", "project_deep_dive", ["problem_solving"])
        if kind == "decision":
            return template("직무", f"자기소개서에 {_said(q)} 쓰셨는데, 그때 왜 그 방법을 골랐고 다른 선택지와는 무엇을 비교했나요?", "project_deep_dive", ["analytical_thinking"])
        return template("직무", f"자기소개서에 {_said(q)} 쓰셨는데, 그때 본인의 역할과 결과를 구체적으로 설명해 주세요.", "behavioral", [])

    def from_posting(line: str, kind: str) -> dict:
        q = _quote(line, 50)
        if kind == "requirement":
            return template("직무", f"공고의 자격 요건에 {_said(q)} 되어 있는데, 이와 관련해 직접 해 본 경험을 구체적으로 말씀해 주세요.", "behavioral", ["technical_expertise"])
        if kind == "preferred":
            return template("직무", f"공고의 우대 사항에 {_said(q)} 되어 있는데, 이와 관련해 준비하거나 해 본 것이 있다면 말씀해 주세요.", "self_description", ["technical_expertise"])
        return template("직무", f"입사하면 \"{q}\" 업무를 맡게 되는데, 비슷한 일을 해 본 경험이 있다면 어떻게 접근했고 결과는 어땠는지 말씀해 주세요.", "behavioral", ["problem_solving"])

    evidence = _essay_evidence(essay)
    posting = _posting_lines(job_description)
    material_cap = count - (count // 2 if profile_items else 0)
    if not posting:
        # 공고가 없으면 예전처럼 자소서 질문은 절반까지만, 나머지는 Profile·템플릿으로 고르게
        material_cap = min(material_cap, max(1, count // 2))
    used_e, used_p = set(), set()
    # 자소서 문장과 공고 줄에 같은 낱말이 있으면 둘을 잇는 질문을 맨 앞에
    best = max(((len(_words(s) & _words(l)), ei, pi) for ei, (s, _) in enumerate(evidence) for pi, (l, _) in enumerate(posting)), default=(0, 0, 0))
    if best[0] >= 1 and material_cap >= 1:
        (s, _), (l, lk) = evidence[best[1]], posting[best[2]]
        what = "요건과" if lk in ("requirement", "preferred") else "업무와"
        qs.append(template("직무", f"자기소개서에 {_said(_quote(s, 50, _EVIDENCE))} 쓰셨는데, 이 경험이 공고의 \"{_quote(l, 40)}\" {what} 어떻게 이어지는지 그때 한 일을 근거로 말씀해 주세요.", "behavioral", ["problem_solving"]))
        used_e.add(best[1]); used_p.add(best[2])
    e_left = [x for i, x in enumerate(evidence) if i not in used_e]
    p_left = [x for i, x in enumerate(posting) if i not in used_p]
    while len(qs) < material_cap and (e_left or p_left):
        if e_left:
            qs.append(from_essay(*e_left.pop(0)))
        if p_left and len(qs) < material_cap:
            qs.append(from_posting(*p_left.pop(0)))
    items = sorted((dict(i) for i in profile_items), key=lambda i: _PROFILE_ORDER.get(i["kind"], 9))
    for item in items:
        if len(qs) >= count:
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
