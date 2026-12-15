# 0022. 검색·정렬·닫힌 지원 보기는 제목 옆이 아니라 표·보드·달력 바로 위에 둔다

- 상태: 채택
- 날짜: 2026-12-16
- 관련: 0010(검색 자리를 대체), 0014, 브랜치 `feature/ui-polish`, PR #6, `features/practice-track/pages/(SessionList|TrackList|TrackBoard|TrackCalendar).tsx`, `features/practice-track/styles.css`(`.table-tools`)

## 맥락

- 사용자가 History의 돋보기·정렬 버튼이 큰 제목 옆에 있는데, 표가 쓰는 기능이니 표에 붙어 있어야 한다고 했다.
- History는 제목과 표 사이에 연습 달력(잔디)이 있어서, 버튼과 표가 200px 넘게 떨어져 있었다.
- Applications·Board·Calendar도 0010에 따라 검색·정렬·눈 아이콘을 제목 줄 `New Application` 옆에 두었다.
- 노션은 표·보드·달력 바로 위에 그 보기의 도구 줄(거르기·정렬·검색)을 둔다. 페이지 제목 옆에는 두지 않는다.

## 결정

- 검색·정렬·닫힌 지원 보기 아이콘은 그 보기(표·보드·달력) 바로 위 오른쪽 끝 도구 줄(`.table-tools`)에 둔다. History, Applications, Board, Calendar 모두 같다.
- 페이지 동작(`New Application`)은 0014대로 제목 줄 오른쪽에 남는다.
- Practice의 질문 목록은 이미 목록 바로 위에 도구가 있어 그대로 둔다.

## 결과

- 도구가 그것이 다루는 내용 바로 옆에 있다. 제목 줄에는 제목과 페이지 동작만 남는다.
- 0010의 "검색은 주 버튼 옆" 부분은 이 ADR로 대체된다. 나머지(열 머리 정렬·거르기, 칩, 칸 편집)는 그대로다.
