#!/usr/bin/env python3
"""docs/ 구조를 지킨다(docs/README.md 규칙). Claude Code 훅으로 두 가지 일을 한다.

  session  : 대화 시작 때 문서 규칙과 docs/TODO.md의 남은 일을 맥락에 넣는다(SessionStart).
  guard    : docs/ 아래에 정해진 자리 밖의 파일을 쓰거나, 꼴이 틀린 ADR을 새로 만들면 막는다(PreToolUse Write|Edit).

허용: docs/README.md, docs/TODO.md, docs/adr/NNNN-이름.md, docs/guides/이름.md
"""
import json
import os
import re
import sys

ROOT = os.environ.get("CLAUDE_PROJECT_DIR") or os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DOCS = os.path.join(ROOT, "docs")
ALLOWED = [
    re.compile(r"^README\.md$"),
    re.compile(r"^TODO\.md$"),
    re.compile(r"^adr/\d{4}-[a-z0-9][a-z0-9.-]*\.md$"),
    re.compile(r"^guides/[a-z0-9][a-z0-9.-]*\.md$"),
]
ADR_SECTIONS = ("- 상태:", "## 맥락", "## 결정", "## 결과")
RULES = """[이 저장소의 문서 규칙 — docs/README.md]
- 되돌리기 어려운 결정을 하면 docs/adr/NNNN-이름.md 로 ADR을 새로 쓴다(템플릿 docs/adr/0000-template.md, docs/README.md 표에 한 줄 추가). 결정을 바꾸면 옛 ADR 상태를 '대체됨 (→ NNNN)'으로.
- 일을 끝내거나 새 일이 생기면 docs/TODO.md 를 같은 커밋에서 고친다([x] + 날짜·커밋).
- 날짜 붙은 계획서·설계서는 만들지 않는다. docs/ 에는 README.md, TODO.md, adr/, guides/ 만 둔다(훅이 막는다).
- 자세한 순서: 스킬 `adr-docs`."""


def session() -> None:
    lines = [RULES]
    todo = os.path.join(DOCS, "TODO.md")
    if os.path.exists(todo):
        open_items = [l.rstrip() for l in open(todo, encoding="utf-8") if l.lstrip().startswith("- [ ]")]
        if open_items:
            lines.append(f"[docs/TODO.md 남은 일 {len(open_items)}개 중 앞의 8개]")
            lines += [l[:160] for l in open_items[:8]]
    print("\n".join(lines))


def guard() -> None:
    try:
        data = json.load(sys.stdin)
    except json.JSONDecodeError:
        return
    tool_input = data.get("tool_input") or {}
    path = tool_input.get("file_path") or ""
    if not path:
        return
    path = os.path.realpath(path)
    docs = os.path.realpath(DOCS)
    if not path.startswith(docs + os.sep):
        return
    rel = os.path.relpath(path, docs).replace(os.sep, "/")
    if not any(p.match(rel) for p in ALLOWED):
        sys.stderr.write(
            f"docs/{rel} 는 문서 규칙에 맞지 않습니다. docs/ 에는 README.md, TODO.md, adr/NNNN-이름.md, guides/이름.md 만 둡니다.\n"
            "결정이면 ADR(docs/adr/), 따라 하는 절차면 가이드(docs/guides/), 할 일이면 docs/TODO.md 에 쓰세요. 스킬 `adr-docs` 참고.\n")
        sys.exit(2)
    if rel.startswith("adr/") and data.get("tool_name") == "Write" and not rel.startswith("adr/0000-"):
        missing = [s for s in ADR_SECTIONS if s not in (tool_input.get("content") or "")]
        if missing:
            sys.stderr.write(f"ADR 꼴이 아닙니다. 빠진 부분: {', '.join(missing)}. docs/adr/0000-template.md 를 따르세요.\n")
            sys.exit(2)


if __name__ == "__main__":
    {"session": session, "guard": guard}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: None)()
