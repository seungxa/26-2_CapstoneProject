# 앞으로 할 일

마지막 갱신: 2026-12-18. 팀 목표: **다음 주 금요일까지 기능 마무리 → 그 뒤 발표 준비.** Azure 서버는 **2026-12-29**에 끝난다(ADR 0003).

일을 끝내면 `[x]`로 바꾸고 날짜·커밋을 붙인다. 다 끝난 절은 다음 정리 때 지운다(이력은 git에 있다).

## 1. 지금 (이번 주)

- [x] **PR #5 리뷰·머지** (main `1a5e9cf`로 머지됨). 시선 방향 기본 켬, Profile 질문, 홈 요약, 시연 스크립트, 문서 정리가 들어 있다. 머지 뒤 팀 웹에서 연습·리포트·홈 화면을 눈으로 확인한다(초록 테마 적용).
- [ ] **팀 웹이 우리 서버를 보게 하기** (프런트 담당). Vercel 환경변수 `VITE_API_URL=https://team-api.duckdns.org` 넣고 Redeploy.
- [ ] **Supabase 로그인 주소 확인** (Supabase 담당). Site URL·Redirect URLs에 `https://jobseeker-topaz-three.vercel.app` 있는지.
- [x] **서버를 최신 브랜치로** (2026-12-09, 서버 `0748f77`). `git pull` + `install.sh`, check_server 전부 PASS.

- [ ] **화면 정리 마무리** (정우, ADR 0010). 화면 정리는 `3586df0`로 커밋·푸시했다.
  - [x] 여는 방식 통일: 모두 상세 페이지로(2026-12-09, ADR 0010). 색·폭·탭 바 팀과 통일, 우클릭 메뉴, 고정 칸 `…`.
  - [x] 지원서 기반 질문(규칙): 공고 본문 칸, 자소서·공고 근거 뽑기, 연결 질문, 인용은 말줄임 없이(2026-12-09).
  - [x] 보기 통일: 목록·달력도 끌어 옮기기, 달력 우클릭, 노션식 표(열 머리 메뉴·검색 아이콘·묶음 토글·옅은 줄), 탭 아이콘, 경로 표시(2026-12-09).
  - [x] 지원서 기반 질문 말투 다듬기(2026-12-09, ADR 0011): 템플릿 조사·한 문장·인원수 수정, 서버 Kanana 15.7B-A3B가 인용 든 질문만 다듬고 검사 못 넘으면 규칙 질문. 서버는 D4as_v5(4코어 16 GB)로 키움.
  - 다음 단계(선택): 질문마다 근거 문장·자소서 버전 저장.
  - [x] 셀 편집 통일: 목록·달력 팝업, 글 상자, Board 칩, History 이름·상태, 상세 페이지 속성·Results 줄·Essays 단순화, 합격 축하, 결과를 더하면 Stage·Status 자동 반영, History 이름·Type·Date 열 분리(2026-12-09).
  - [x] 통일성 점검 1차(2026-12-09): 좁은 화면 표 넘침 그림자, `Empty`·꺼진 별 대비, 회고 삭제를 휴지통 버튼으로, `+ New Application` 선 아이콘. 팀 화면(Home의 D-day 색, Last practice 카드 이름·날짜)은 우리 파일이 아니라 손대지 않음.
  - [x] 회고 면접관 메모(2026-12-09): 큰 숫자 + 한 줄, 사실 도장 3종, 숫자 문장 펜 동그라미(ADR 0010).
  - [x] 연습 잔디(2026-12-09): History 위 연속 일수 + 12주 칸(ADR 0010).
  - [x] 면접 명찰(2026-12-09): 러너 위 클립 명찰, 회사 · 직무 + 연습 회차, 움직임 줄이기 존중(ADR 0010). 지연 불러오기 문구도 영어로.
  - [x] Apple HIG 점검 1차(2026-12-10): 폰 표 칸 누를 곳 44px, Start Interview 글자 늘 보임, 회고 Summary 중복 개수 뺌.
  - [x] Apple HIG 점검 2차(2026-12-10): 면접 중 하위 탭 숨김, 폰 Short/Full 줄 맞춤, 폰 아이콘 버튼 40px, 초록 큰 숫자는 History 연속 일수 한 곳(ADR 0010).
  - **배포 전 필수:** 팀 Supabase에 `supabase/migrations/20261209_application_job_description.sql`과 `20261209_session_name.sql`을 먼저 적용(`guides/supabase-apply.md`). 안 하면 서버가 시작을 거부한다.
  - [x] Stats 숫자 칸 → 걸러진 Applications 표로(2026-12-09).
  - [x] Settings > Interview: 생각 시간·답변 시간·기본 길이·꼬리질문(브라우저 저장, `practice/prefs.ts`, 2026-12-09).
  - Settings 다음 단계(서버 코드 필요): 카메라·음성 리포트 켜기·끄기를 서버 설정(`PRACTICE_INSIGHTS_ENABLED`)이 아니라 사용자별 설정으로(`user_settings` 열 추가 + Supabase 마이그레이션). Interview 설정도 서버에 저장하면 기기가 바뀌어도 유지된다.
  - [x] e2e 고치기(2026-12-09, `3586df0`): 데스크톱·모바일 전체 통과.
  - 보고 전 점검: 잘림 검사(4너비) 0건 + 바뀐 화면 스크린샷 + 상태별 확인.

## 2. SSH 권한이 되면 (정우)

- [x] **질문 유형·역량 태그 켜기** (2026-12-09). 서버 `PRACTICE_INSIGHTS_ENABLED=true`, check_server·check_supabase PASS. 원래 설정은 서버 `/etc/jobseeker/api.env.bak-20261209`.
- [x] **전사 품질 측정** (2026-12-09, 서버에서 `evals/stt`, 2스레드, Zeroth 낭독 108개·29분). FLEURS는 HF API 422로 빠짐.
  - 오류율(CER, 숫자 정규화): base 12.4% → small 6.5% (−5.8%p, 95% −6.9 ~ −4.8). 용어 재현율 48 → 64%. 무음 지어냄 3 → 0.
  - 답변 1개 전사(중앙): 30초 3.1 → 7.6초, 60초 4.3 → 12.5초, 120초 10.1 → 29.4초.
  - 메모리: small이 약 460MB 더 씀(최대 RSS 449 → 909MB), 서버 여유 충분. small 모델은 서버 캐시에 받아 둠.
- [x] **STT 모델 결정** (2026-12-09): 서버를 `small`로 바꿈, check_server PASS(ADR 0009).
- [ ] **시연 리허설에서 전사 대기 확인** (정우). 60초 답변에 12초쯤 걸린다. 너무 길게 느껴지면 `api.env`를 `base`로 되돌리고 재시작(ADR 0009).

## 3. 기능 마무리 전 점검 (다음 주 금요일까지)

- [ ] **팀 웹에서 처음부터 끝까지 써 보기:** 로그인 → Profile → 면접 연습(녹음·전사·꼬리질문·시선) → 리포트 → Track → 홈 요약. [guides/deploy-azure.md](guides/deploy-azure.md) 9절.
- [x] **꼬리질문 속도 재기** (2026-12-09, `followup_probe`): 2코어 평균 7.3초·최대 21.6초, D4as_v5(4스레드) 평균 3.7초·최대 11.6초, 10/10 통과.
- [x] **AI 견고성 점검** (2026-12-18, `followup_probe --set robustness --repeat 3`, 로컬 i7 4스레드): 프롬프트 주입 4/4 방어, 오타 많은 답변은 칭찬 문장이 나와 템플릿으로 대체, 같은 입력 3번 반복 29/30 통과·같은 문장 2/10(주제는 같고 표현이 바뀜). 주입·오타 단위 테스트는 `test_followup_text.py`, `test_question_polish.py`.
- [ ] **코칭 사례 12개 사람 검토** (정우 혼자). `backend/evals/coaching/review-sheet.md`를 채운다.
- [x] **스스로 한 디자인 평가 1~6번 고침** (2026-12-18, ADR 0023): Home 세션 이름을 History와 맞춤, Stats 퍼센트는 Pass Rate 하나만·나머지는 건수, 지난 마감일은 Expired, 휴대폰 Track 열 순서, 빈 By Month 안내, 단계 막대 이름. 7·8번과 팀원 화면 두 건은 PR #6 질문으로.
- [ ] **동시 요청 60건 이상에서 DB 연결 대기로 실패** (팀 결정). 로컬 측정(2026-12-18, 워커 1개): 동시 50명까지 오류 0·초당 약 68건, 같은 순간 60건이면 25건이 30초 뒤 실패. 스레드 40개가 연결 15개(SQLAlchemy 기본 5+10)를 기다리며 멈춘다. 고치는 방법: `app/db.py` `create_engine`의 `pool_size`+`max_overflow`를 스레드 수 이상으로 하거나 스레드 수를 줄인다. Supabase 연결 한도를 먼저 확인. 시연 규모에서는 영향 없음.
- [ ] **서버에 질문 다듬기 켜기** (정우, 마이그레이션 적용 뒤 서버 업데이트할 때 같이): `api.env`에 `POLISH_MODEL=local`, `POLISH_PRELOAD=true`, `FOLLOWUP_THREADS=4` → 재시작 → check_server에서 question polish model PASS. 실제 자소서로 질문을 만들어 읽어 보고, 이상하면 `POLISH_MODEL=off`(ADR 0011).
- [ ] **시선 방향 팀원 실측:** 팀원 1~2명이 각자 노트북으로 실험실 1회씩([guides/gaze-direction-protocol.md](guides/gaze-direction-protocol.md)). 크게 틀리면 `VITE_GAZE_DIRECTION=false`로 끈다(ADR 0006).
- [ ] **합격 팝업 연결 제안** (팀원 담당 기능): Track의 `합격` 상태를 쓰면 진짜 데이터로 띄울 수 있다고 전한다(ADR 0008). Track 안에서 Passed로 바꿀 때 뜨는 작은 축하 창은 우리 쪽에 있다(ADR 0010): 팀원 팝업과 겹치지 않게 맞춘다.
- [ ] **녹음 삭제 판정이 서버 시계에 기댄다 (알려진 한계):** 동의 철회·전체 삭제 뒤 업로드인지를 서버 시각으로 비교한다(`retention.cleared_since`). 시계가 뒤로 맞춰지면 새 녹음을 지운 것으로 볼 수 있다. WSL에서 e2e가 가끔 이것으로 실패해 해당 시험은 새 사용자로 돌게 고쳤다(2026-12-10). 운영 서버(NTP)는 보통 시계를 천천히 맞추므로 그대로 두고, 문제가 보이면 시각 대신 순번으로 비교한다.
- [ ] **팀 페이퍼 테마 위 UI 손질** (정우, 브랜치 `feature/ui-polish`, 팀원이 UI를 손봐도 된다고 함). main `845f72e`(Gaeun8055의 페이퍼 테마) 위에서:
  - [x] (2026-12-16) Home Toolkit 카드 줄무늬가 글자를 가로지름 → 줄무늬를 문단 배경으로(`Landing.css`). Unwind 버튼이 본문을 가림 → 데스크톱은 왼쪽 메뉴 열 아래, 폰은 본문 아래 여백(`unwind.css`). 폰 메뉴: 페이퍼 규칙이 모바일 규칙을 덮어 글자 넘침·세로 막대 → `paper.css`에 폰 규칙, Practice·Track 하위 탭 한 줄. 표 양끝 밝은 띠 → 넘침 신호 위에 종이 질감(`paper.css`).
  - [x] (2026-12-16) main에서 깨져 있던 시험 4개를 새 Home·테마에 맞춤(design-tokens, home-summary, team-shell, interview-pause).
  - [x] (2026-12-16, ADR 0012) 버튼 글꼴 통일, 모든 페이지 한 열·같은 왼쪽 시작점, 앱 전체 스크롤바 자리, 민트 → 세이지 팔레트, 메뉴·탭 선택 표시에서 초록 막대 제거.
  - [x] (2026-12-16) 로그인 편지는 Track에 아직 축하하지 않은 합격 건이 있을 때만, 그 회사·직무로 뜬다(`home/passedLetter.ts`, 축하한 id는 이 브라우저 `localStorage`에 기억). Track에서 합격으로 바꿀 때 뜨는 축하 창과 겹치지 않는다.
  - [x] (2026-12-16) 상자 모양을 팀원의 종이 카드 모양(6px 14px 14px 14px)에 맞춤: Stats 숫자 타일, Board 판·지원 카드, 대화상자.
  - [x] (2026-12-16, ADR 0013) 흰 바탕 + 선 없는 회색 판(애플·토스에서 가져온 원리), 초록은 팀 Mint Breeze 값으로 되돌려 행동·상태에만, 메뉴·탭·버튼 글꼴은 팀 규칙(고정폭)으로 되돌림.
  - [x] (2026-12-16, ADR 0014) 주 버튼 자리: 페이지 동작은 제목 줄 오른쪽(Apply를 제목 줄로), 입력을 보내는 버튼은 입력칸 아래 왼쪽에 늘 보이게(Profile 저장 줄 고정). CSS만, `paper.css` 맨 끝 한 덩어리.
  - [x] (2026-12-16, ADR 0015) 꼬리표 한 벌: D-day·상태 꼬리표를 같은 크기·고정폭으로, 배경은 색마다 같은 밝기(OKLCH L .94). 홈 D-day도 Track과 같은 회색. 토스 컬러 시스템·노션 페이지 디자인 글에서 가져온 원리. 보조 버튼 통일·마감 임박 규칙 통일은 시안만 보고 하지 않기로 함.
  - [x] (2026-12-16, ADR 0016) 데스크톱 사이드바가 스크롤을 따라옴. 앱 전체 한글 어절 끊기(`keep-all`)와 왼쪽 정렬(로그인·대화상자·면접 화면·축하 창·편지·랜딩), 제목 줄 균형·문단 외톨이 줄 방지, 고정 헤더 아래 스크롤 여백. 랜딩은 팀원 화면이라 PR #6에서 확인받기.
  - [x] (2026-12-16, ADR 0017) Apply 다운로드 버튼을 설명 바로 아래 왼쪽으로(Docker 설치 안내·Grammarly 방식, CSS만). 지난 연습: Continue Practice를 제목 줄 주 버튼으로, 답이 없으면 Practice Weak Answers Again 숨김. 표 세로줄 빼기·폰 저장 버튼 한 줄은 시안만 보고 하지 않기로 함.
  - [x] (2026-12-16, ADR 0018) 자간 한 단계 규칙: -0.03~-0.05em이던 제목을 큰 제목 -0.02em, 중간 제목 -0.01em으로(애플 HIG 자간표 참고). 팀원 값은 덮어쓰기만 해서 `paper.css` 맨 끝 덩어리를 지우면 돌아감. 랜딩·Profile은 PR #6에서 팀원 확인.
  - [x] (2026-12-16, ADR 0019) 누르는 행·카드는 마우스를 올리면 전체가 채워짐: Home Coming up·Last practice 행과 Applications 카드, Stats 목록·막대·타일을 `--neutral-soft`로, Profile 칸 메뉴는 민트 대신 회색. 팀원 코드에 남은 차이(Profile `+ Add`만 떠오름, Apply `Show AI setup` 반응 없음)는 PR #6에서 질문.
  - [x] (2026-12-16, ADR 0020) 익스텐션 초록을 팀 초록(#0b7a5e·#0e8f6e·#12352d)으로, 안내 사진 3장은 초록 픽셀만 바꿈, zip 다시 묶음. 팀원(seungxa) 코드라 PR #6에서 확인.
  - [x] (2026-12-16, ADR 0021) Home 요약 카드 셋은 Toolkit처럼 카드 하나가 링크 하나(떠오름), Profile 빈 칸은 제목+추가 버튼 한 줄(팀원 페이지, `paper.css` 덮어쓰기), Track 표는 History처럼 흰 판 한 겹. Profile은 PR #6에서 팀원 확인.
  - [x] (2026-12-16, ADR 0022) 검색·정렬·눈 아이콘을 제목 옆에서 표·보드·달력 바로 위 도구 줄로(History·Applications·Board·Calendar). `New Application`은 제목 줄에 남김.
  - [ ] **초록 하나를 팀과 확정** (이정우·팀). 받은 버전에는 웹 #0c3b30(Gaeun 페이퍼 테마), 팀 이름표 #0b7a5e, 익스텐션 #24644e(seungxa) 셋이 있었고 지금은 모두 #0b7a5e(ADR 0013·0020). PR #6에서 팀원 답을 받는다.
  - [ ] **들쭉날쭉한 시험 하나** (정우). `e2e/practice-track/coaching.spec.ts:109`(녹음 업로드 실패 뒤 재시도)가 2026-12-16에 20번 중 1번 실패(데스크톱·폰 번갈아). 바뀐 CSS가 닿지 않는 화면. 실패 trace를 잡아 기다리는 조건을 본다.
  - [ ] **Profile 저장을 팀 서버에서 한 번 눌러 확인** (정우). 로컬은 시험 서버에 프로필 표가 없어, 빈 프로필 응답을 끼워 넣어 화면만 봤다(판 모양·저장 줄 고정은 확인). 팀원에게 Apply·Profile 모양 바꾼 것 괜찮은지 PR #6에서 확인받기.
- [ ] **팀 Home 화면 차이 (알려진 이슈, 손대지 않음):** 팀원 파일 `frontend/src/pages/Dashboard.tsx`라 우리가 고치지 않는다(ADR 0001). (1) D-day 꼬리표 모양은 ADR 0015로 맞췄다. 마감 임박 기준(홈 3일 이하 빨강, Track D-1부터 주황)은 아직 다르다. (2) Last practice 카드가 옛 이름(`모의 면접 12/09 08:18`, 지금 규칙은 ADR 0010 세션 이름)과 `2026-12-08` 날짜 형식(우리 화면은 `Dec 8, 2026`)을 쓴다. 팀원이 고친다고 하면 그때 맞춘다(2026-12-09 통일성 점검에서 찾음).

## 4. 발표 준비

- [ ] **시연 계정 만들고 데이터 채우기** (시연 1~2일 전):
  `python3 scripts/practice-track/seed_demo.py --api https://team-api.duckdns.org --env-file ~/jobseeker-team.env --email <시연 계정>`
  Profile에 경력·활동도 몇 개 넣어 두면 Profile 질문(0007)을 보여 줄 수 있다.
  그 뒤 시연 날까지 **하루 한 번** 같은 명령에 `--add-practice`를 붙여 돌린다. 연습 날짜는 서버가 정하므로, 이렇게 해야 History 연속 일수와 러너 명찰 `Practice #N`이 쌓인다(ADR 0008). 도장 `In Time`·`Steady Pace`는 녹음 답변에서만 나오므로 시연 때 모의 면접을 녹음해 보여 준다.
- [ ] **우리 파트 시연 대본:** Profile 질문 생성 → 답변 1~2개(녹음) → 꼬리질문 → 리포트(시선·말 속도·코칭) → Track D-day·통계 → 홈 요약.
- [ ] **백업 녹화 영상:** 카메라·서버·와이파이 문제에 대비해 위 대본을 한 번 녹화해 둔다.
- [ ] **발표 자료에 EXAONE 표기(라이선스 의무):** "꼬리질문 생성: EXAONE 4.0 1.2B (LG AI Research), EXAONE AI Model License Agreement 1.2 - NC" (ADR 0002).
- [ ] **발표 자료에 Kanana 표기:** "질문 다듬기: Kanana 1.5 15.7B-A3B (Kakao), Kanana License Agreement" (ADR 0011).

## 5. 시연이 끝나면

- [ ] Azure 리소스 그룹 `jobseeker` 삭제(deploy-azure.md 12절).
- [ ] Supabase secret key와 DB 비밀번호 바꾸기(대화에 노출된 적 있음, ADR 0004).
