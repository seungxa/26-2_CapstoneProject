---
name: adr-docs
description: Use in this repo whenever a design/tech decision is made or changed, a task from docs/TODO.md is finished or a new one appears, or any file under docs/ is about to be written. Keeps docs/ in ADR form (docs/adr), procedures in docs/guides, and the to-do list in docs/TODO.md.
---

# 문서 규칙 지키기 (ADR + TODO)

이 저장소의 `docs/`는 세 가지만 둔다. 규칙 원문은 `docs/README.md`다.

## 언제 무엇을 쓰나

| 상황 | 할 일 |
|---|---|
| 되돌리기 어려운 선택을 함(라이브러리·구조·배포·데이터·기본값 켜고 끄기) | 새 ADR |
| 이미 있는 결정을 뒤집음 | 새 ADR + 옛 ADR 상태를 `대체됨 (→ NNNN)` |
| 일을 끝냄 / 새 할 일이 생김 / 막힌 일이 생김 | `docs/TODO.md` 고치기 |
| 사람이 순서대로 따라 할 절차(배포·설정·측정) | `docs/guides/이름.md` |
| 계획서·설계서·회의록 | 만들지 않는다. 계획은 TODO, 근거는 ADR, 원자료는 PR·커밋 메시지 |

## 새 ADR 쓰기

1. `ls docs/adr`로 마지막 번호를 보고 다음 번호를 쓴다. 파일 이름은 `NNNN-영문-소문자-하이픈.md`.
2. `docs/adr/0000-template.md` 꼴을 따른다: 제목 `# NNNN. 결정 한 문장`, `- 상태:`, `- 날짜:`, `- 관련:`, `## 맥락`, `## 결정`, `## 결과`. 훅이 이 네 부분이 없으면 막는다.
3. 사실만 짧게. 코드 위치·커밋·PR을 `관련`에 적는다. 비밀값(키·비밀번호·접속 문자열)은 절대 적지 않는다.
4. `docs/README.md`의 ADR 표에 한 줄 더한다.
5. 남은 위험이나 후속 작업은 `docs/TODO.md`에도 항목으로 넣는다.

## TODO.md 고치기

- 끝낸 일: `- [x] … (YYYY-MM-DD, 커밋 abc1234)`로 바꾼다.
- 새 일: 알맞은 절(지금 / SSH 권한 / 마무리 점검 / 발표 / 시연 뒤)에 `- [ ] **무엇** (누가). 어떻게` 꼴로 넣는다.
- 맨 위 `마지막 갱신` 날짜를 바꾼다.
- 코드 변경과 같은 커밋에 넣는다.

## 하지 말 것

- `docs/` 아래 다른 폴더나 날짜 붙은 파일 만들기(훅이 막는다. Bash로 우회하지 않는다).
- 옛 ADR 지우기(상태만 바꾼다).
- 사용자에게 보내는 요약을 문서 대신 쓰기: 결정은 문서에 남기고, 답에는 어디에 적었는지 한 줄로 알린다.
