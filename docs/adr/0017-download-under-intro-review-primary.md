# 0017. Apply의 다운로드 버튼은 설명 바로 아래 왼쪽에, 지난 연습의 주 버튼은 Continue Practice

- 상태: 일부 대체됨 (→ 0031, Apply. 지난 연습의 주 버튼은 유효)
- 날짜: 2026-12-16
- 관련: 0014(Apply 부분을 대체), 브랜치 `feature/ui-polish`, PR #6, `frontend/src/paper.css`("Primary action placement" 덩어리), `frontend/src/features/practice-track/pages/SessionReview.tsx`

## 맥락

- 0014로 Apply의 `Download extension`을 제목 줄 오른쪽에 두었다. 사용자가 버튼만 위에 떨어져 있어 어색하다고 했다. 1단계 안내도 "위의 버튼을 누르라"고 위로 되돌려 보냈다.
- 다른 서비스를 직접 열어 보았다(2026-12-16).
  - Docker Desktop 설치 안내: 제목, 설명 다음 본문 흐름 안 왼쪽에 다운로드 버튼, 바로 아래 설치 단계
  - Grammarly for Chrome: 제목, 설명 바로 아래 왼쪽에 버튼
  - Notion Desktop: 제목, 한 줄 설명 아래 Download
  - Chrome 웹 스토어: 제목 줄 오른쪽 "Add to Chrome". 아이콘·별점·사용자 수가 함께 놓인 머리띠라 버튼이 혼자 뜨지 않는다.
- 설치 안내 페이지에서는 버튼이 설명 바로 아래, 단계 바로 위에 있는 것이 보통이다.
- 지난 연습 화면은 답이 없을 때도 누를 수 없는 초록 `Practice Weak Answers Again`이 흐리게 떠 있었다. 할 수 있는 `Continue Practice`는 흰 보조 버튼이었다. Vercel「Web Interface Guidelines」의 "No dead ends", 0014의 "페이지 동작은 제목 줄 오른쪽 주 버튼"과 어긋났다.
- 시안을 보고 사용자가 둘 다 골랐다. 표 세로줄 빼기와 폰 저장 버튼 한 줄은 고르지 않았다.

## 결정

- Apply는 제목, 설명, `[Download extension] v0.7.0 · 82 KB · .zip · Chrome 116+`, User Guide 순서다. 버튼은 왼쪽에 둔다.
  - CSS만 바꿨다(`paper.css`). 팀원 파일 `Apply.tsx`는 그대로라 1단계 문구 "above"도 맞다.
- 0014의 나머지(다른 페이지의 제목 줄 오른쪽 동작, 입력칸 아래 왼쪽 제출, Profile 저장 줄 고정)는 유효하다.
- 지난 연습은 다음과 같이 바꾼다.
  - 아직 끝나지 않은 세션의 `Continue Practice`는 제목 줄의 초록 주 버튼이다(`a.btn.primary`, 지원 상세의 `Practice for This Application`과 같다).
  - 답이 하나도 없으면 `Practice Weak Answers Again`을 보이지 않는다.
  - 답이 있는데 다시 연습할 것이 없으면 전처럼 꺼진 버튼과 "Nothing to practice again yet."을 보인다.

## 결과

- 다운로드부터 설치 단계까지 위에서 아래로 한 흐름으로 읽힌다.
- 지난 연습 화면에 누를 수 없는 주 버튼이 남지 않는다. 시험 `review-insights.spec.ts`(답 없는 세션)는 버튼이 없음을 확인하도록 바꿨다.
