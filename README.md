# JobSeeker

> 지원서 작성부터 면접 연습, 지원 현황 관리까지 한곳에서 하는 취업 준비 웹앱
> 2026-2학기 캡스톤 디자인 프로젝트

취업 준비생은 회사마다 같은 인적사항을 다시 입력하고, 면접 연습은 혼자 하기 어렵고, 지원 현황은 엑셀·메모장에 흩어져 있습니다. JobSeeker는 **한 번 저장한 프로필**을 중심으로 이 세 가지를 잇습니다.

| 메뉴 | 하는 일 |
|---|---|
| **Home** | D-day, 최근 연습, 진행 중인 지원 건 요약 |
| **Profile** | 인적사항·학력·경력·자격 등 지원서에 들어갈 정보를 한 번만 저장 |
| **Apply** | 크롬 확장(JobSeeker Apply)이 채용 사이트 지원서를 프로필 값으로 자동 입력 |
| **Practice** | 자소서·공고·프로필로 만든 맞춤 질문으로 모의 면접. 녹음 전사, 꼬리질문, 답변 코칭, 시선·말하기 리포트 |
| **Track** | 지원 건을 보드·목록·달력으로 관리. 전형 단계, 일정, 자소서 문항별 버전 기록 |

- 웹: https://jobseeker-topaz-three.vercel.app
- Practice·Track API: https://team-api.duckdns.org (Azure VM, 2026-12-29까지 운영)

---

## 주요 기능

### Apply: 지원서 자동 입력 (크롬 확장 0.7.0)
- 규칙 기반으로 항목을 찾아 프로필 값을 넣습니다. 형식 변환(남성→남, 동탄국제고등학교→동탄국제고), 동의어 선택지, 토글·커스텀 드롭다운·검색 팝업, iframe·Shadow DOM을 처리합니다.
- 규칙이 못 정한 항목만 **선택적으로** AI에 묻고, 결과는 검증을 통과할 때만 입력합니다.
- 다음·저장·제출 버튼은 누르지 않습니다. 개인정보 동의 체크도 사용자가 직접 합니다.
- 자세한 내용: [`extension/README.md`](extension/README.md)

### Practice: 면접 연습
- **맞춤 질문**: 자소서 문장, 공고 본문, Profile 항목, 회사·직무로 질문을 만듭니다(규칙 템플릿 + 로컬 모델의 말투 다듬기).
- **모의 면접**: 생각 시간·답변 시간 타이머, 녹음, 일시정지.
- **음성 전사**: 서버 CPU에서 faster-whisper로 전사. 녹음은 외부로 나가지 않으며 전사 후 원본은 삭제됩니다.
- **꼬리질문**: 답변을 보고 로컬 LLM(EXAONE 4.0 1.2B)이 한 문장 꼬리질문 생성.
- **코칭·리포트**: 규칙 기반 답변 코칭, 말 빠르기·공백 등 음성 지표, 브라우저 안 MediaPipe로 얼굴·시선 방향(영상은 브라우저 밖으로 나가지 않음).
- **회고**: 세션 디브리프, 다시 연습(redrill), 연습 잔디·연속 일수.

### Track: 지원 관리
- 지원 건을 Board / List / Calendar 보기로 관리, 끌어 옮기기로 단계 변경.
- 서류·면접 등 전형 이벤트와 결과를 기록하면 단계·상태가 자동 반영됩니다.
- 자소서 문항별 버전 기록·복원·제출본 고정, 지난 답변 검색, 통계(Stats).

---

## 아키텍처

```mermaid
flowchart LR
  subgraph Browser
    W[React 웹앱<br/>Vercel]
    X[크롬 확장<br/>JobSeeker Apply]
    MP[MediaPipe<br/>얼굴·시선]
  end
  subgraph Supabase
    AUTH[Auth]
    DB[(Postgres + RLS)]
    ST[(Storage<br/>recordings)]
  end
  subgraph AzureVM[Azure VM]
    API[FastAPI]
    STT[faster-whisper]
    LLM[llama.cpp<br/>EXAONE · Kanana]
  end
  W -- 로그인·Profile --> AUTH
  W -- Practice·Track API --> API
  W --- MP
  X -- 프로필 아카이브 --> W
  API --> DB
  API --> ST
  API --> STT
  API --> LLM
```

- **유료·외부 AI API를 쓰지 않습니다.** 전사·꼬리질문·질문 다듬기는 모두 서버의 로컬 모델이고, 코칭은 규칙 기반입니다. 외부 요청은 모델 파일을 처음 한 번 Hugging Face에서 받는 것뿐입니다([ADR 0002](docs/adr/0002-local-ai-only.md)).
- 모든 사용자 데이터는 Supabase `auth.users`에 묶이고 RLS로 본인 행만 접근합니다.

### 기술 스택

| 영역 | 사용 기술 |
|---|---|
| Frontend | React 19, React Router 8, Vite 8, TypeScript 6, Supabase JS, MediaPipe Tasks Vision |
| Backend | Python, FastAPI, SQLAlchemy 2, Pydantic 2, PyJWT(Supabase JWT 검증) |
| AI (로컬) | faster-whisper(STT), llama-cpp-python + EXAONE 4.0 1.2B(꼬리질문), Kanana 1.5 15.7B-A3B(질문 말투) |
| DB·인증 | Supabase(Postgres, Auth, Storage). 개발·테스트는 SQLite |
| Extension | Chrome Manifest V3, 순수 JavaScript |
| 배포 | Vercel(웹), Azure VM + Caddy(HTTPS) + systemd(API) |
| 테스트 | Playwright(프런트 단위·e2e), pytest(백엔드), Node test(확장) |

---

## 폴더 구조

```
.
├── frontend/                     # React 웹앱
│   ├── src/
│   │   ├── App.tsx               # 라우팅·공통 레이아웃(헤더, 사이드 내비)
│   │   ├── pages/                # Home(Dashboard)·Profile·Apply·Login·Signup, Practice·Track 진입점
│   │   ├── components/           # ProtectedRoute 등 공통 컴포넌트
│   │   ├── lib/                  # Supabase 클라이언트, 프로필 필드 정의
│   │   └── features/practice-track/
│   │       ├── pages/            # 연습 홈·러너·회고, Track 보드·목록·달력·통계 등
│   │       ├── components/       # 카메라·녹음·코칭·리포트 카드 등
│   │       ├── practice/         # 질문 선택, 프로필 질문, 연속 일수, 설정
│   │       ├── review/           # 회고 인사이트·코칭 계산
│   │       ├── video/            # MediaPipe 얼굴 감지·시선 지표
│   │       ├── delivery/         # 음성 지표(말 빠르기·공백)
│   │       ├── home/             # 홈 요약 카드
│   │       └── api.ts            # 백엔드 API 클라이언트
│   ├── e2e/                      # Playwright e2e 테스트
│   ├── tests/practice-track/     # Playwright 단위 테스트
│   └── public/downloads/         # 빌드된 크롬 확장 zip(Apply 페이지에서 내려받기)
│
├── backend/                      # FastAPI 서버 (Practice·Track)
│   ├── app/
│   │   ├── main.py               # 앱 진입점, /health
│   │   ├── routers/              # practice.py(/practice/*), track.py(/track/*)
│   │   ├── services/             # 지원 상태·자소서 버전·답변 코칭 등 도메인 로직
│   │   ├── models.py, schemas.py # ORM 모델, 요청·응답 스키마
│   │   ├── auth.py               # Supabase JWT 검증(HS256/JWKS)
│   │   ├── stt.py                # faster-whisper 전사
│   │   ├── followup_model.py     # 꼬리질문 로컬 LLM
│   │   ├── question_polish.py    # 맞춤 질문 말투 다듬기·검증
│   │   ├── llm.py, coaching.py   # 규칙 기반 질문 생성·코칭
│   │   └── storage.py, retention.py  # 녹음 저장·만료 정리
│   ├── tests/                    # pytest 단위 테스트
│   ├── integration/              # Postgres·Supabase 통합 테스트
│   └── evals/                    # STT·코칭·꼬리질문 평가 스크립트
│
├── extension/                    # 크롬 확장 JobSeeker Apply 0.7.0
│   ├── manifest.json, background.js, content.js
│   ├── matching.js, mappings.js, values.js, planner.js   # 항목 대응·값 변환 규칙
│   ├── widgets.js, address-agent.js                      # 드롭다운·검색 팝업 처리
│   ├── llm.js                    # 선택적 AI 판단 계층
│   ├── panel.*                   # 확장 패널 UI
│   ├── demo*.html                # 로컬 시험용 가짜 지원서
│   └── tests/
│
├── supabase/
│   ├── schema.sql                # 전체 스키마(테이블·RLS·버킷)
│   ├── precheck.sql              # 적용 전 읽기 전용 점검
│   └── migrations/               # 날짜별 변경분
│
├── scripts/
│   ├── build-extension-zip.mjs   # extension/ → frontend/public/downloads/*.zip
│   └── practice-track/
│       ├── deploy/               # install.sh, Caddyfile, systemd 서비스, 서버 점검
│       ├── seed_demo.py          # 시연용 데이터 채우기
│       ├── check_supabase.py     # Supabase 적용 상태 점검
│       └── start-gaze-lab.mjs    # 시선 측정 실험실
│
└── docs/
    ├── adr/                      # 결정 기록(ADR)
    ├── guides/                   # 배포·Supabase 적용·시선 측정 절차
    └── TODO.md                   # 남은 할 일
```

---

## 로컬에서 실행하기

### 준비물
- Node.js 20.19 이상(Vite 8 요구), npm
- Python 3.12 (`requirements-lock.txt` 검증 버전)
- (선택) Supabase 프로젝트. 없으면 백엔드는 SQLite로 동작합니다.

### 1. 백엔드

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt -r requirements-dev.txt
# (선택) 꼬리질문 로컬 LLM. 없으면 고정 문장으로 대신합니다
.venv/bin/pip install -r requirements-followup.txt

cp .env.example .env
# 로컬 개발: DATABASE_URL을 비우면 SQLite(jobseeker.db)를 씁니다.
# 로그인 없이 시험하려면 AUTH_DISABLED=true (production에서는 시작 오류)

.venv/bin/uvicorn app.main:app --reload --port 8000
# 확인: http://localhost:8000/health
```

전사·꼬리질문 모델은 첫 사용 때 Hugging Face에서 한 번 내려받습니다. 미리 받으려면:

```bash
.venv/bin/python -m app.stt download
.venv/bin/python -m app.followup_model download
```

### 2. 프런트엔드

```bash
cd frontend
npm install
cp .env.example .env
# VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY: 팀 Supabase의 공개(publishable) 키만
# VITE_API_URL=http://localhost:8000
npm run dev
# http://localhost:5173
```

### 3. 크롬 확장

1. `chrome://extensions` → 개발자 모드 켜기
2. **압축해제된 확장 프로그램 로드** → `extension/` 폴더 선택 (버전 0.7.0 확인)
3. 웹앱 Apply 페이지에서 프로필을 내보내 확장에 가져온 뒤, 채용 페이지에서 **현재 단계 채우기**

배포용 zip은 `npm run build:extension`(frontend 폴더에서)으로 만듭니다.

### 4. (선택) 시연 데이터

```bash
# 로컬 서버(AUTH_DISABLED=true)
python3 scripts/practice-track/seed_demo.py --api http://127.0.0.1:8000 \
  --dev-user 00000000-0000-0000-0000-00000000d3e0
```

---

## 테스트

```bash
# 백엔드
cd backend && .venv/bin/python -m pytest -q

# 프런트 타입 검사 (주의: `tsc -p .`는 아무것도 검사하지 않습니다)
cd frontend && npx tsc -p tsconfig.practice-track.json --noEmit
# 프런트 단위 테스트
cd frontend && npm run test:unit
# e2e (백엔드 venv가 PATH에 있어야 함)
cd frontend && PATH="$PWD/../backend/.venv/bin:$PATH" npm run test:e2e

# 빌드
cd frontend && npm run build
```

`backend/tests/test_no_external_calls.py`가 외부 AI API 호출이 들어오지 않았는지 검사합니다.

---

## 배포

| 대상 | 위치 | 방법 |
|---|---|---|
| 웹 | Vercel | GitHub 저장소 연결 배포. 환경변수 `VITE_API_URL=https://team-api.duckdns.org` |
| API | Azure VM (D4as_v5, Korea Central) | `scripts/practice-track/deploy/install.sh` 한 번으로 설치. Caddy가 HTTPS 처리 |
| DB | 팀 Supabase | `supabase/precheck.sql`로 점검 후 `schema.sql`·`migrations/` 적용 |

- 절차: [`docs/guides/deploy-azure.md`](docs/guides/deploy-azure.md), [`docs/guides/supabase-apply.md`](docs/guides/supabase-apply.md)
- 비밀값(Supabase 키, DB 비밀번호)은 서버 `/etc/jobseeker/api.env`에만 둡니다. **저장소·커밋에 적지 않습니다.**

---

## 문서

| 문서 | 내용 |
|---|---|
| [`docs/README.md`](docs/README.md) | 문서 구조와 규칙, ADR 목록 |
| [`docs/adr/`](docs/adr/) | 주요 기술 결정과 근거 (로컬 AI만 사용, Azure 배포, 팀 Supabase, 시선 방향 방식 등) |
| [`docs/TODO.md`](docs/TODO.md) | 남은 할 일 |
| [`extension/README.md`](extension/README.md) | 크롬 확장 기능·설치·AI 설정 |
| [`extension/VERIFICATION.md`](extension/VERIFICATION.md) | 확장 검증 기록 |

---

## 팀

| 이름 | 담당 |
|---|---|
| 이가은(Gaeun Lee) | 로그인·Profile·Home, 공통 UI·프런트엔드 |
| 이승아(Seunga Lee) | 크롬 확장(JobSeeker Apply), Apply 페이지 |
| 이정우(Jeongwoo Lee) | Practice(면접 연습)·Track(지원 관리), API 서버·배포 |

### 협업 규칙
- `main`에는 PR로만 머지합니다.
- 다른 팀원이 맡은 파일은 연결에 필요한 최소한만 고치고, 그 이상은 담당자와 먼저 이야기합니다([ADR 0001](docs/adr/0001-team-repo-integration.md)).
- 되돌리기 어려운 결정은 `docs/adr/`에 기록합니다.

---

## 라이선스·고지

- 꼬리질문 생성: **EXAONE 4.0 1.2B** (LG AI Research), EXAONE AI Model License Agreement 1.2 - NC. 연구·교육 목적으로만 사용합니다.
- 질문 말투 다듬기: **Kanana 1.5 15.7B-A3B** (Kakao).
- 얼굴·시선 분석: Google MediaPipe Tasks Vision.
- 음성 전사: faster-whisper (OpenAI Whisper 모델 기반, 로컬 실행).
