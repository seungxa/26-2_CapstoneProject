# 0014. 페이지 동작은 제목 줄 오른쪽, 입력을 보내는 버튼은 입력칸 아래 왼쪽에 늘 보이게 둔다

- 상태: 일부 대체됨 (→ 0017 Apply 다운로드 버튼 자리, → 0031 Profile·Apply. Practice·Track은 유효)
- 날짜: 2026-12-16
- 관련: 0013, 브랜치 `feature/ui-polish`, PR #6, `frontend/src/paper.css`(맨 끝 "Primary action placement" 덩어리)

## 맥락

- toss.tech 글 「디자인 시스템이 있는데도 화면은 왜 제각각일까?」(2026-11-25)의 요지는 같은 목적의 행동을 모든 화면에서 같은 자리·같은 방식에 두라는 것이다.
- 화면마다 주 버튼을 표시해 나란히 놓고 비교했다. 페이지 동작은 Track(`New Application`), 지원 상세(`Practice for This Application`), Review(`Continue Practice`)가 모두 제목 줄 오른쪽이었다. 입력을 보내는 버튼은 Practice(`Start Interview`)가 입력칸 아래 왼쪽이었다.
- 어긋난 곳은 두 군데였다. Apply는 제목이 회색 판 안에 있고 `Download extension`이 판 안 오른쪽에 컸다. Profile은 `Save Profile`이 긴 페이지 맨 아래라 스크롤해야 보였다.
- 두 화면은 팀원 파일(`Apply.tsx`, `Profile.tsx`)이다. 화면 구조를 바꾸지 않으려고 CSS로만 맞췄다.

## 결정

- **페이지 동작:** 제목 줄 오른쪽에 둔다. Apply의 첫 판을 제목 줄로 바꾼다(판 배경 없음, 제목 크기는 다른 페이지 제목과 같음). `Download extension`은 다른 주 버튼과 같은 크기다. 폰에서는 설명 아래 왼쪽에 둔다.
- **입력을 보내는 버튼:** 입력칸 아래 왼쪽에 두고, 늘 보이게 한다. Profile의 `Save Profile`·`Export JSON` 줄은 스크롤해도 화면 아래에 붙어 있다(`position: sticky`). 폰에서는 두 버튼을 한 줄에 같은 너비로 두고, 오른쪽에 Unwind 버튼 자리를 비운다.
- **예외:** Home 첫 판은 환영 화면이라 지금 자리(판 안 왼쪽)를 둔다. 대화상자 버튼은 오른쪽 아래(취소·저장)를 둔다.
- 모두 `paper.css` 맨 끝 한 덩어리에 있다. 덩어리를 지우면 팀원 원래 모양으로 돌아간다.

## 결과

- 페이지를 옮겨 다녀도 "다음에 할 일" 버튼은 제목 줄 오른쪽, "저장" 버튼은 아래 왼쪽에서 찾는다.
- Profile은 이 날 처음 화면으로 봤다(시안 캡처 때 브라우저에서 빈 프로필 응답을 끼워 넣음). 팀 서버에서 저장까지 한 번 눌러 확인해야 한다(TODO).
- 다시 볼 조건: 팀원이 Apply·Profile 구조를 바꾸면 이 덩어리도 같이 본다.
