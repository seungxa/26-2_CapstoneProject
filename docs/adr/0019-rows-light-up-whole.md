# 0019. 누르는 행·카드는 마우스를 올리면 전체가 한 단계 어두워진다

- 상태: 일부 대체됨 (→ 0021, Home 요약 카드. 나머지는 유효)
- 날짜: 2026-12-16
- 관련: 0010, 0013, 브랜치 `feature/ui-polish`, PR #6, `features/practice-track/home/HomeSummary.(tsx|css)`, `features/practice-track/styles.css`(Stats 목록·막대 행·타일), `frontend/src/paper.css`(Profile 칸 메뉴)

## 맥락

- 사용자가 Home의 Coming up·Last practice는 밑줄만 생기고, 다른 곳처럼 칸 전체에 불이 들어오지 않는다고 했다.
- 모든 페이지에서 마우스를 올렸을 때의 효과를 쟀다(2026-12-16).
  - Track·History 표 행(흰 바탕): #f0f3f0로 채움
  - Board 카드(회색 패널 위): #eaedeb로 채움
  - Stats 목록·막대 행(회색 패널 #f4f6f5 위): #f7f8f7, 패널보다 오히려 밝았다.
  - Stats 숫자 타일: #f0f3f0
  - Home 행: 밑줄만
  - Profile 칸 메뉴: 민트(#e8fff1). 왼쪽 메뉴는 회색이다.
- 팀 테마(`paper.css`)에 이미 기준이 있었다: `--neutral-soft` #eaedeb, "hover: 패널보다 한 단계 어둡게".

## 결정

- 누르는 행과 카드는 마우스를 올리면 전체가 채워진다. 회색 패널 위에서는 `--neutral-soft` #eaedeb이고, 흰 바탕 표에서는 #f0f3f0이다.
- Home
  - Coming up 행과 Last practice 행은 Stats의 Next 14 Days 행과 같은 모양이다(안쪽 여백 6px 8px, 모서리 8px). 행 어디를 눌러도 이동한다.
  - Applications 카드는 Stats 숫자 타일처럼 카드 전체가 Track으로 가는 링크다.
  - 키보드 포커스는 행 전체에 테두리로 보인다.
  - 카드 제목 링크(Coming up 등)는 지금처럼 밑줄을 쓴다.
- Stats 목록·막대 행과 숫자 타일은 `--neutral-soft`를 쓴다.
- Profile 칸 메뉴는 왼쪽 메뉴와 같은 회색이다. 민트는 마우스 올림에 쓰지 않는다(0013: 초록은 행동에만).

## 결과

- 누르는 곳의 반응이 화면마다 같다.
- Home 요약은 우리 파일만 바꿨다. Profile 칸 메뉴 줄은 이 브랜치에서 우리가 넣은 줄이다.
- 남은 차이(팀원 코드): Profile `+ Add` 버튼만 마우스를 올리면 1px 떠오르고, Apply의 `Show AI setup`과 안내 속 `Profile` 링크는 반응이 없다. PR #6에서 물어본다.
