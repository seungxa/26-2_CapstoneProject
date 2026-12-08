# JobSeeker 캡스톤 (seungxa/26-2_CapstoneProject)

취업 준비 웹앱. 팀원마다 맡은 기능이 있다: 로그인·Profile·홈·UI(프런트 담당), 크롬 확장·Apply(seungxa), **Practice(면접 연습)·Track(지원 관리)과 그 API 서버(정우)**. 이 저장소에서 Claude가 주로 하는 일은 Practice·Track이다.

## 먼저 읽을 것

- `docs/README.md`: 문서 구조와 규칙. 결정은 `docs/adr/`, 절차는 `docs/guides/`, 할 일은 `docs/TODO.md`.
- `docs/TODO.md`: 지금 남은 일. 일을 끝내면 같은 커밋에서 고친다.
- 결정을 하거나 docs를 고칠 때는 스킬 `adr-docs`를 따른다. 훅(`.claude/hooks/docs_guard.py`)이 docs 구조를 검사한다.

## 구조

| 위치 | 무엇 |
|---|---|
| `frontend/src/features/practice-track/` | 우리 프런트 전부(React 19, Router 8, Vite 8, TS 6) |
| `frontend/src/pages/{Practice,Track}.tsx` | 팀 셸에 붙는 지연 불러오기 껍데기 |
| `backend/` | FastAPI + SQLAlchemy. 운영 DB는 팀 Supabase, 개발·시험은 SQLite |
| `scripts/practice-track/` | 배포(`deploy/install.sh`), Supabase 점검, 시선 실험실, 시연 데이터(`seed_demo.py`) |
| `extension/` | seungxa의 확장 0.7.0 원본. 고치지 않는다(ADR 0005) |

## 지킬 것

- **유료·외부 AI API를 넣지 않는다.** 전사 faster-whisper, 꼬리질문 EXAONE(로컬), 질문·코칭은 규칙(ADR 0002). `backend/tests/test_no_external_calls.py`가 지킨다.
- **팀원 파일**(`App.tsx`, `pages/Profile.tsx`, `pages/Dashboard.tsx`, `lib/`, 공통 CSS, `extension/`)은 연결에 필요한 몇 줄 말고는 고치기 전에 사용자에게 묻는다(ADR 0001).
- 화면 문구는 **영어**, 최소로. 한국어 내용(질문·답변)은 `lang="ko"`.
- DB 코드는 SQLite·Postgres 양쪽에서 돌게 한다.
- 비밀값(Supabase 키, DB 비밀번호)은 `~/jobseeker-team.env`와 서버 `/etc/jobseeker/api.env`에만 있다. 저장소·문서·커밋에 적지 않는다.
- 작업 브랜치는 `feature/local-ai-gaze-direction` 하나. `main`에는 PR로만. 머지는 사용자나 팀원이 한다.
- 사용자에게는 한국어로 답한다.

## 명령

```bash
# 타입 검사 (주의: `tsc -p .`는 아무것도 검사하지 않는다)
cd frontend && npx tsc -p tsconfig.practice-track.json --noEmit
# 프런트 단위 시험
cd frontend && npx playwright test -c playwright.unit.config.ts
# e2e (백엔드 venv가 PATH에 있어야 한다)
cd frontend && PATH="$PWD/../backend/.venv/bin:$PATH" npx playwright test -c playwright.practice-track.config.ts [이름]
# 백엔드 시험
cd backend && .venv/bin/python -m pytest -q
# 빌드
cd frontend && npm run build
```

## 배포·운영

- API: `https://team-api.duckdns.org` (Azure VM, 2026-12-29 만료, ADR 0003). 팀 웹: `https://jobseeker-topaz-three.vercel.app`.
- 서버 설정을 바꾸려면 SSH가 필요하다(`docs/guides/deploy-azure.md`).
- 시선 방향 실측은 카메라 있는 별도 노트북에서 저장소를 받아 돌린다. 고친 것은 브랜치에 푸시해야 그 노트북에 반영된다(`docs/guides/gaze-direction-protocol.md`).
