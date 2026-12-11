# 0005. 크롬 확장은 seungxa 0.7.0 원본을 쓴다

- 상태: 채택 (0.8.0 통합안을 대체)
- 날짜: 2026-11-20
- 관련: 커밋 `28f0725`, PR #4, `extension/README.md`

## 맥락

11-17에 seungxa의 자동입력 확장(JobSeeker Apply 0.7.0)과 우리 Track 팝업을 하나로 합친 0.8.0을 만들었다(팝업, 웹 로그인 토큰 전달, 고정 확장 ID, 배포 zip). 팀은 확장을 원래 것으로 두기로 했다.

## 결정

- `extension/`은 `origin/chrome-extension` 커밋 `e103160`의 `jobseeker-v0.7.0/jobseeker-extension/`과 같다(2026-12-09 파일 단위 확인).
- 확장은 서버·웹과 연결하지 않는다. 지원 관리는 웹 Track에서만 한다.
- Apply 탭: seungxa가 PR #4로 설치 안내와 `frontend/public/downloads/jobseeker-apply.zip`(0.7.0)을 넣었다. zip은 `scripts/build-extension-zip.mjs`가 시험·데모를 빼고 만들며 `extension/`과 내용이 같다.
- 확장의 AI 판단 계층은 기본 꺼짐. 켤 때는 로컬 모델 주소를 쓴다(0002).

## 결과

- 0.8.0의 팝업 시험이 남아 실패하던 것을 `0f65dcc`에서 지웠다.
- 0.8.0 코드는 `28f0725^`의 `extension/`에 있다. 다시 살릴 계획은 없다.
