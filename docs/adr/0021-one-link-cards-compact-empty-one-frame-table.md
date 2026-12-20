# 0021. Home 요약 카드는 카드 하나가 링크 하나, Profile 빈 칸은 한 줄, Track 표는 액자 한 겹

- 상태: 일부 대체됨 (→ 0031, Profile 빈 칸. 나머지는 유효)
- 날짜: 2026-12-16
- 관련: 0010, 0013, 0019(Home 부분을 대체), 브랜치 `feature/ui-polish`, PR #6, `features/practice-track/home/HomeSummary.(tsx|css)`, `e2e/practice-track/home-summary.spec.ts`, `features/practice-track/styles.css`(Track 표), `frontend/src/paper.css`(맨 끝 "Empty Profile sections")

## 맥락

- 사용자가 Home에서 어떤 카드는 박스 전체가 눌리고 어떤 카드는 줄마다 눌리면 안 된다고 했다. Toolkit 카드는 카드 전체가 링크이고, 마우스를 올리면 떠오른다. 요약 카드는 0019 뒤에도 Coming up·Last practice는 행마다, Applications는 카드 전체가 눌렸다.
- "계속 뭔가 아쉽다"는 말에 모든 화면을 다시 찍어 봤다(2026-12-16). 크게 걸린 것은 두 가지였다.
  - Profile: 빈 칸 7개가 각각 큰 판, 안내 문장, 점선 상자, 점선 버튼을 달아 데스크톱에서도 페이지가 3000px였다.
  - Track 표는 회색 판 안에 흰 표가 한 겹 더 있었고, Practice History 표는 흰 판 하나였다. 같은 종류의 표가 두 모양이었다.
- 시안을 보여 주고 사용자가 골랐다: Toolkit처럼 떠오름, 빈 칸은 한 줄, History처럼 한 겹.

## 결정

- Home 요약 카드 셋은 카드 하나가 링크 하나다. 마우스를 올리면 Toolkit과 같은 움직임으로 떠오른다(-6px, -0.6도, 같은 그림자).
  - Coming up은 Calendar, Applications는 Track, Last practice는 그 연습의 리뷰로 간다.
  - 카드 안 회사 이름은 따로 눌리지 않는다.
  - 키보드 포커스는 카드 전체에 테두리로 보이고, 움직임 줄이기 설정에서는 움직이지 않는다.
- Profile에서 기록이 없는 칸은 제목과 추가 버튼 한 줄이다.
  - 안내 문장("No … added yet")은 빈 칸에서만 숨긴다. 기록이 생기면 지금처럼 펼쳐진다.
  - 휴대폰(760px 이하)에서는 모든 칸에서 버튼이 제목 아래로 간다.
  - 팀원 페이지라 `paper.css` 맨 끝 덮어쓰기만 했고, 지우면 돌아간다.
- Track 목록 표가 든 카드는 History와 같은 흰 판 한 겹이다. Stats의 "Show Table"처럼 켜고 끄는 표는 그대로다.

## 결과

- 한 화면 안에서 누르는 단위가 같다(Home은 카드, 표와 목록은 행). 0019의 Home 행 규칙은 이 ADR로 대체되고, Stats 목록·타일과 Profile 칸 메뉴 규칙은 그대로다.
- Home Coming up에서 회사로 바로 가는 길은 없어졌다. Calendar에서 한 번 더 누른다.
- Profile 빈 화면이 약 3000px에서 2300px으로 줄었다(데스크톱).
- Home 테스트는 카드가 Calendar로 가는지 보도록 바꿨다.
