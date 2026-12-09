# 앞으로 할 일

마지막 갱신: 2026-12-09. 팀 목표: **다음 주 금요일까지 기능 마무리 → 그 뒤 발표 준비.** Azure 서버는 **2026-12-29**에 끝난다(ADR 0003).

일을 끝내면 `[x]`로 바꾸고 날짜·커밋을 붙인다. 다 끝난 절은 다음 정리 때 지운다(이력은 git에 있다).

## 1. 지금 (이번 주)

- [ ] **PR #5 리뷰·머지** (정우 → 팀원 리뷰). 시선 방향 기본 켬, Profile 질문, 홈 요약, 시연 스크립트, 문서 정리가 들어 있다. 머지 뒤 팀 웹에서 연습·리포트·홈 화면을 눈으로 확인한다(초록 테마 적용).
- [ ] **팀 웹이 우리 서버를 보게 하기** (프런트 담당). Vercel 환경변수 `VITE_API_URL=https://team-api.duckdns.org` 넣고 Redeploy.
- [ ] **Supabase 로그인 주소 확인** (Supabase 담당). Site URL·Redirect URLs에 `https://jobseeker-topaz-three.vercel.app` 있는지.
- [x] **서버를 최신 브랜치로** (2026-12-09, 서버 `0748f77`). `git pull` + `install.sh`, check_server 전부 PASS.

- [ ] **화면 정리 마무리** (정우, ADR 0010). 지금 고친 화면은 아직 커밋 전이다.
  - [x] 여는 방식 통일: 모두 상세 페이지로(2026-12-09, ADR 0010). 색·폭·탭 바 팀과 통일, 우클릭 메뉴, 고정 칸 `…`.
  - [x] 지원서 기반 질문(규칙): 공고 본문 칸, 자소서·공고 근거 뽑기, 연결 질문, 인용은 말줄임 없이(2026-12-09).
  - [x] 보기 통일: 목록·달력도 끌어 옮기기, 달력 우클릭, 노션식 표(열 머리 메뉴·검색 아이콘·묶음 토글·옅은 줄), 탭 아이콘, 경로 표시(2026-12-09).
  - 지원서 기반 질문 다음 단계: 로컬 EXAONE은 문장 다듬기만(원문에 없는 수치·경험이 나오면 버림), 질문마다 근거 문장·자소서 버전 저장.
  - [x] 셀 편집 통일: 목록·달력 팝업, 글 상자, Board 칩, History 이름·상태, 상세 페이지 속성·Results 줄·Essays 단순화, 합격 축하, 결과를 더하면 Stage·Status 자동 반영, History 이름·Type·Date 열 분리(2026-12-09).
  - **배포 전 필수:** 팀 Supabase에 `supabase/migrations/20261209_application_job_description.sql`과 `20261209_session_name.sql`을 먼저 적용(`guides/supabase-apply.md`). 안 하면 서버가 시작을 거부한다.
  - [x] Stats 숫자 칸 → 걸러진 Applications 표로(2026-12-09).
  - [x] Settings > Interview: 생각 시간·답변 시간·기본 길이·꼬리질문(브라우저 저장, `practice/prefs.ts`, 2026-12-09).
  - Settings 다음 단계(서버 코드 필요): 카메라·음성 리포트 켜기·끄기를 서버 설정(`PRACTICE_INSIGHTS_ENABLED`)이 아니라 사용자별 설정으로(`user_settings` 열 추가 + Supabase 마이그레이션). Interview 설정도 서버에 저장하면 기기가 바뀌어도 유지된다.
  - e2e 고치기: 바뀐 화면에 맞춰 classification, practice-question-selection, profile-questions, team-shell, track-board 등을 고치고 전체를 다시 돌린다.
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
- [ ] **꼬리질문 속도 재기:** 서버에서 꼬리질문이 몇 초 걸리는지(deploy-azure.md 10절). 20초를 넘으면 시연 대본에 기다리는 말을 넣는다.
- [ ] **시선 방향 팀원 실측:** 팀원 1~2명이 각자 노트북으로 실험실 1회씩([guides/gaze-direction-protocol.md](guides/gaze-direction-protocol.md)). 크게 틀리면 `VITE_GAZE_DIRECTION=false`로 끈다(ADR 0006).
- [ ] **합격 팝업 연결 제안** (팀원 담당 기능): Track의 `합격` 상태를 쓰면 진짜 데이터로 띄울 수 있다고 전한다(ADR 0008). Track 안에서 Passed로 바꿀 때 뜨는 작은 축하 창은 우리 쪽에 있다(ADR 0010): 팀원 팝업과 겹치지 않게 맞춘다.

## 4. 발표 준비

- [ ] **시연 계정 만들고 데이터 채우기** (시연 1~2일 전):
  `python3 scripts/practice-track/seed_demo.py --api https://team-api.duckdns.org --env-file ~/jobseeker-team.env --email <시연 계정>`
  Profile에 경력·활동도 몇 개 넣어 두면 Profile 질문(0007)을 보여 줄 수 있다.
- [ ] **우리 파트 시연 대본:** Profile 질문 생성 → 답변 1~2개(녹음) → 꼬리질문 → 리포트(시선·말 속도·코칭) → Track D-day·통계 → 홈 요약.
- [ ] **백업 녹화 영상:** 카메라·서버·와이파이 문제에 대비해 위 대본을 한 번 녹화해 둔다.
- [ ] **발표 자료에 EXAONE 표기(라이선스 의무):** "꼬리질문 생성: EXAONE 4.0 1.2B (LG AI Research), EXAONE AI Model License Agreement 1.2 - NC" (ADR 0002).

## 5. 시연이 끝나면

- [ ] Azure 리소스 그룹 `jobseeker` 삭제(deploy-azure.md 12절).
- [ ] Supabase secret key와 DB 비밀번호 바꾸기(대화에 노출된 적 있음, ADR 0004).
