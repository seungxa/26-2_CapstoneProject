# 0029. 면접 화면은 쓰는 순서대로 놓고 시작 단추는 하나만 둔다

- 상태: 채택
- 날짜: 2026-12-20
- 관련: PR #6, `frontend/src/features/practice-track/pages/SessionRunner.tsx`, `components/ConsentPanel.tsx`, ADR 0014, 0028

## 맥락

첫 녹음 전 면접 화면에는 누를 수 없는 Start Answer가 먼저 보이고, 실제로 시작하는 Agree & Start는 카메라 안내 아래에 있었다. 답변 방식(Record/Type)도 시작 단추 아래에 있어, 고르기 전에 시작부터 보였다.

## 결정

- 순서는 질문 → 답변 방식 → 시간 → 시작 → 카메라(선택)다.
- 동의가 필요하면 동의 카드가 Start Answer 자리를 대신한다. 카드 안에 Agree & Start, Details, Skip을 둔다. 시작 단추는 늘 하나다.
- 답변 방식은 Practice 시작 화면의 Length와 같은 두 칸 단추로 보인다. 라디오 단추라는 점과 이름은 그대로다.
- 카메라는 선으로 나눈 맨 아래 줄에 둔다.

## 결과

- 시안(현재와 비교)을 보고 정했다. 동의 문구와 저장 방식은 바뀌지 않았다.
- `runner.spec.ts`의 순서 검사를 새 배치로 고쳤다.
