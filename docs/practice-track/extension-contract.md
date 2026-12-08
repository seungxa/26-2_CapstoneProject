# JobSeeker 확장 계약 문서 (0.7.0)

2026-11-20 팀 결정으로 확장은 **seungxa의 JobSeeker Apply 0.7.0 원본**이다. 지원 관리 팝업을 합친 0.8.0 안은 철회했다(커밋 `28f0725`).

## 지금 상태

- **위치:** `extension/`. `origin/chrome-extension` 커밋 `e103160`의 `jobseeker-v0.7.0/jobseeker-extension/`과 파일이 같다(2026-12-09 확인).
- **사용법:** `extension/README.md`를 따른다. 아이콘을 누르면 사이드 패널이 열리고, 저장한 프로필(아카이브 JSON)로 지원서를 채운다.
- **서버·웹과의 연결:** 없다. 확장은 팀 API(`/track/…`)를 부르지 않고, 웹과 메시지를 주고받지 않는다. 지원 관리(Track)는 웹에서만 한다.
- **Apply 탭:** seungxa가 PR #4(`feature/apply`)로 설치 안내와 `frontend/public/downloads/jobseeker-apply.zip`(0.7.0) 내려받기를 넣었다. zip은 `scripts/build-extension-zip.mjs`가 `extension/`에서 시험·데모를 빼고 만들며, 내용이 `extension/`과 같다(2026-12-09 확인).
- **AI 판단 계층:** 기본 꺼짐. 팀은 외부 유료 API를 쓰지 않으므로, 켤 때는 로컬 모델 주소를 쓴다.

## 철회한 0.8.0 안

필요하면 이력에서 볼 수 있다. 다시 살릴 계획은 없다.
- 팝업(오늘 할 일·공고 저장·지원 완료 표시), 웹 로그인 토큰 전달, 고정 확장 ID, 배포용 zip
- 마지막 모습: `28f0725^`의 `extension/`과 이 문서
- 함께 지운 시험: `extension-popup.spec.ts`, `track-extension.spec.ts`(마지막 것은 `0f65dcc`에서 지움)
