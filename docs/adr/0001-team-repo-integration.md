# 0001. 팀 저장소에 기능 폴더로 들어간다

- 상태: 채택
- 날짜: 2026-11-14 (2026-11-20 PR #3 머지)
- 관련: PR #3, PR #5

## 맥락

Practice·Track은 개인 저장소(leejw0010/Jobseeker)에서 먼저 만들었다. 팀 저장소(seungxa/26-2_CapstoneProject)에는 다른 팀원이 만든 로그인·Profile·Dashboard·Apply·공통 CSS가 있다. 서로의 작업을 깨지 않게 합쳐야 했다.

## 결정

- 프런트 기능 코드는 모두 `frontend/src/features/practice-track/` 아래에 둔다. 팀 파일(`App.tsx`, `pages/Profile.tsx`, `pages/Dashboard.tsx`, `lib/supabase.ts`, 공통 CSS)은 연결에 필요한 몇 줄만 고친다. 더 고쳐야 하면 담당 팀원에게 먼저 묻는다.
- 로그인 토큰은 팀 Supabase 세션 하나에서 받는다(`integration/host.ts`). 로그아웃·사용자 변경 때 기능 화면을 초기화한다.
- CSS는 `.practice-track` 안으로 한정하고, 색·모서리는 팀 디자인 값을 따른다(2026-12-03 팀원이 초록 테마로 바꿈, `design-tokens.spec.ts`).
- 화면 문구는 영어(팀 셸이 영어). 면접 질문·답변처럼 한국어인 내용에는 `lang="ko"`를 단다. 문구는 최소로 둔다.
- 백엔드(`backend/`)는 FastAPI 하나다. 작업 브랜치는 `feature/local-ai-gaze-direction` 하나이고 `main`에는 PR로만 넣는다.

## 결과

- 팀 화면과 우리 화면이 따로 바뀌어도 충돌이 적다.
- 팀 홈(Dashboard)처럼 팀 파일에 우리 기능을 붙일 때는 지연 불러오기 몇 줄로 끝낸다(0008).
