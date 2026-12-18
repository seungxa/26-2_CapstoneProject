# 0023. 같은 것은 한 이름·한 기준·한 낱말로 보인다

- 상태: 채택
- 날짜: 2026-12-18
- 관련: PR #6 §22, `home/HomeSummary.tsx`, `pages/StatsPage.tsx`, `components/track/dday.ts`, `components/track/DueChip.tsx`, `pages/TrackList.tsx`, `components/track/StageTrack.tsx`

## 맥락

닐슨 휴리스틱·WCAG·시각 위계 기준으로 Practice·Track 화면을 스스로 평가했더니(예시 데이터, 데스크톱·휴대폰) 같은 것이 화면마다 다르게 보였다.

- 같은 연습 세션이 Home에서는 저장된 한국어 제목("자유 연습 12/18 14:39"), History·리뷰에서는 "General Questions".
- Stats 한 화면에 합격률 기준이 둘: 타일은 결과 난 것 중 합격(100%), 직군별은 전체 중 합격(14%). 단계별 줄은 진행 중이 많아도 "100% passed".
- "Closed"가 두 뜻: 마감일 칸은 "지원 전에 마감일이 지남", 눈 아이콘은 "합격·불합격으로 끝난 지원".
- 휴대폰 Track 표는 회사·직무만 보이고 D-day·단계는 옆으로 밀어야 보임.
- 지원일이 없으면 By Month가 빈 막대 12개만 그림.
- 지원서 페이지 단계 막대에 이름이 없어 뜻을 알 수 없음.

## 결정

- Home 마지막 연습은 History와 같은 `sessionName`·`sessionKind`·날짜 표기를 쓴다.
- 퍼센트는 Pass Rate 타일 하나만(결과 난 것 중 합격, 기준은 툴팁에 "2 of 3"). 단계별·직군별 줄은 "1 of 7 passed"처럼 건수로 쓴다. 표 보기의 Pass Rate 열은 합격·탈락 열이 옆에 있어 그대로 둔다.
- 지원 전 지난 마감일은 "Expired". "Closed"는 끝난 지원(Show Closed)에만 쓴다.
- 휴대폰(640px 이하) Track 표는 열을 숨기지 않고 순서만 바꾼다: 회사·D-day·단계·상태·직무·수정일. 모든 칸은 그대로 고칠 수 있다.
- By Month는 최근 12개월에 지원일이 하나도 없으면 막대 대신 안내 문장(지원일 없는 건수 포함)을 보인다.
- 단계 막대는 칸마다 단계 이름을 달고 현재 단계를 굵게, 순서 목록(`aria-current="step"`)으로 읽힌다.

## 결과

- 단위 208 통과, 빌드 통과. Home·Track·Stats·접근성·일정·보드·팀 셸·Track→연습 E2E 56 통과, 28 건너뜀(데스크톱·휴대폰 전용), 실패 0. `track-stats.spec.ts`는 새 표기와 빈 By Month를 확인한다.
- 팀원 화면에서 찾은 것(Apply 안내의 "JSON 내보내기" ↔ 버튼 "Export JSON", 휴대폰 Unwind 버튼이 글을 가림)은 고치지 않고 PR #6에 질문으로 남긴다.
