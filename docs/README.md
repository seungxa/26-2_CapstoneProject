# 문서 안내

Practice·Track(면접 연습·지원 관리)과 그 서버에 관한 문서다. 세 종류만 둔다.

| 위치 | 무엇 | 언제 쓰나 |
|---|---|---|
| [adr/](adr/) | 결정 기록(ADR). 한 결정에 한 파일 | 되돌리기 어려운 선택을 했을 때 |
| [guides/](guides/) | 지금 따라 하는 절차 | 배포·설정·측정처럼 사람이 순서대로 하는 일 |
| [TODO.md](TODO.md) | 앞으로 할 일 | 일을 끝내거나 새로 생길 때마다 고친다 |

## 결정 기록 (ADR)

| 번호 | 제목 | 상태 |
|---|---|---|
| [0001](adr/0001-team-repo-integration.md) | 팀 저장소에 기능 폴더로 들어간다 | 채택 |
| [0002](adr/0002-local-ai-only.md) | 유료 AI API 없이 로컬 모델만 쓴다 | 채택 |
| [0003](adr/0003-deploy-azure-vm.md) | 연습 API는 Azure VM에 둔다 | 채택 |
| [0004](adr/0004-team-supabase.md) | 로그인·DB는 팀 Supabase를 쓴다 | 채택 |
| [0005](adr/0005-extension-stays-0.7.0.md) | 크롬 확장은 seungxa 0.7.0 원본을 쓴다 | 채택 |
| [0006](adr/0006-gaze-direction-head-and-eyes.md) | 시선 방향은 고개 각도·눈 점수로 4방향만 본다 | 채택 |
| [0007](adr/0007-profile-questions.md) | 팀 Profile 항목으로 면접 질문을 만든다 | 채택 |
| [0008](adr/0008-home-summary-and-demo-data.md) | 홈 요약 카드와 시연용 데이터 스크립트 | 채택 |
| [0009](adr/0009-stt-small-on-server.md) | 서버 음성 전사 모델을 base에서 small로 바꾼다 | 채택 |
| [0010](adr/0010-practice-track-notion-style-ui.md) | Practice·Track 화면은 노션처럼 적게 보이고, 고치기 전에 스스로 점검한다 | 일부 대체됨 (→ 0022) |
| [0011](adr/0011-question-polish-model.md) | 맞춤 질문의 말투는 서버의 로컬 모델(Kanana 15.7B-A3B)이 다듬는다 | 채택 |
| [0012](adr/0012-paper-sage-one-column.md) | 흰 바탕과 숲색 하나로 칠하고, 모든 페이지를 한 열에 맞춘다 | 대체됨 (→ 0013, 0031) |
| [0013](adr/0013-white-page-soft-panels-team-mint.md) | 흰 바탕에 선 없는 회색 판, 초록은 팀 민트로 행동에만, 글꼴은 팀 규칙 | 일부 대체됨 (색 → 0030) |
| [0014](adr/0014-primary-action-placement.md) | 페이지 동작은 제목 줄 오른쪽, 입력을 보내는 버튼은 입력칸 아래 왼쪽에 늘 보이게 | 일부 대체됨 (→ 0017, 0031) |
| [0015](adr/0015-one-tag-equal-lightness.md) | 꼬리표는 한 벌: 같은 크기·글꼴, 색이 달라도 밝기는 같게 | 채택 |
| [0016](adr/0016-left-aligned-word-breaks-sticky-sidebar.md) | 글은 모두 왼쪽에서 시작, 한글은 어절로 끊기, 데스크톱 사이드바는 스크롤을 따라옴 | 일부 대체됨 (→ 0031) |
| [0017](adr/0017-download-under-intro-review-primary.md) | Apply 다운로드 버튼은 설명 바로 아래 왼쪽, 지난 연습의 주 버튼은 Continue Practice | 일부 대체됨 (→ 0031) |
| [0018](adr/0018-one-tracking-scale.md) | 자간은 한 단계 규칙: 큰 제목 -0.02em, 중간 제목 -0.01em, 본문 0 | 일부 대체됨 (→ 0031) |
| [0019](adr/0019-rows-light-up-whole.md) | 누르는 행·카드는 마우스를 올리면 전체가 한 단계 어두워진다 | 일부 대체됨 (→ 0021) |
| [0020](adr/0020-extension-team-green.md) | 익스텐션도 웹과 같은 팀 초록을 쓴다 | 대체됨 (→ 0031) |
| [0021](adr/0021-one-link-cards-compact-empty-one-frame-table.md) | Home 요약 카드는 카드 하나가 링크 하나, Profile 빈 칸은 한 줄, Track 표는 액자 한 겹 | 일부 대체됨 (→ 0031) |
| [0022](adr/0022-view-tools-above-the-view.md) | 검색·정렬·닫힌 지원 보기는 제목 옆이 아니라 표·보드·달력 바로 위에 둔다 | 채택 |
| [0023](adr/0023-one-name-one-rate-one-word.md) | 같은 것은 한 이름·한 기준·한 낱말로 보인다(세션 이름, 합격률, Expired, 휴대폰 열 순서, 단계 이름) | 채택 |
| [0024](adr/0024-coaching-asks-by-question-type.md) | 코칭은 질문 유형에 맞는 것을 묻는다 | 일부 대체됨 (→ 0025) |
| [0025](adr/0025-behavioral-keeps-the-general-ask.md) | 경험 질문의 꼬리질문은 예전 일반 문장을 그대로 쓴다 | 채택 |
| [0026](adr/0026-merge-team-theme-keep-placement.md) | 팀의 새 편지·제목·도구 카드를 가져오고, 배치와 색은 PR #6 값을 둔다 | 일부 대체됨 (→ 0030, 0031) |
| [0027](adr/0027-same-part-same-look.md) | 같은 부품은 모든 화면에서 같은 글꼴·크기·색으로 보인다 | 일부 대체됨 (→ 0031) |
| [0028](adr/0028-phone-screens-use-the-width.md) | 휴대폰 화면은 폭을 다 쓰고 빈 자리는 줄인다 | 채택 |
| [0029](adr/0029-interview-screen-in-the-order-of-use.md) | 면접 화면은 쓰는 순서대로 놓고 시작 단추는 하나만 둔다 | 채택 |
| [0030](adr/0030-team-mint-paper-colors.md) | 바탕·카드·버튼 색은 팀의 민트 종이 테마로 되돌린다 | 채택 |
| [0031](adr/0031-team-pages-same-as-main.md) | 팀원 화면은 main과 똑같이 두고, PR #6은 Practice·Track만 바꾼다 | 채택 |

## 가이드

- [deploy-azure.md](guides/deploy-azure.md): Azure VM에 연습 API 배포·점검
- [supabase-apply.md](guides/supabase-apply.md): 팀 Supabase에 테이블 적용
- [gaze-direction-protocol.md](guides/gaze-direction-protocol.md): 시선 방향 실측 절차와 기록표

## 규칙

- **새 결정 = 새 ADR.** 다음 번호로 `adr/NNNN-짧은-이름.md`를 만들고 [adr/0000-template.md](adr/0000-template.md)를 따른다. 위 표에 한 줄 더한다.
- **결정을 바꾸면** 옛 ADR은 지우지 않고 상태를 `대체됨 (→ NNNN)`으로 바꾼 뒤 새 ADR을 쓴다.
- **날짜 붙은 계획서·설계서는 만들지 않는다.** 계획은 TODO.md에, 결정과 근거는 ADR에 적는다. 긴 측정 원자료는 커밋 메시지나 PR에 남긴다.
- `docs/` 아래에는 이 파일, `TODO.md`, `adr/`, `guides/`만 둔다. 저장소 훅(`.claude/hooks/docs_guard.py`)이 다른 경로를 막는다.
- 지운 옛 문서(2026-11 계획서·설계서 등)는 git 이력에 있다: `git log --diff-filter=D --name-only -- docs/practice-track`.
