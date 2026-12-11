# 0004. 로그인·DB는 팀 Supabase를 쓴다

- 상태: 채택
- 날짜: 2026-11-18 (테이블 적용)
- 관련: [guides/supabase-apply.md](../guides/supabase-apply.md), `scripts/practice-track/check_supabase.py`, `backend/app/auth.py`

## 맥락

팀은 Supabase로 로그인과 Profile을 이미 쓴다. 연습 기록·지원 건을 다른 DB에 두면 사용자와 계정이 따로 논다.

## 결정

- 로그인: 팀 Supabase 세션의 액세스 토큰을 API에 붙인다. 서버는 JWKS(ES256)로 검사한다.
- DB: 운영은 팀 Supabase Postgres, 개발·시험은 SQLite. 코드는 둘 다에서 돌게 유지한다.
- 테이블은 `schema.sql`과 migration으로 넣었고 RLS를 켰다(2026-11-18, `check_supabase` 전부 통과).
- 질문 유형·역량 태그 기능은 `PRACTICE_INSIGHTS_ENABLED` 플래그 뒤에 있다. migration은 적용됐지만 **서버에서는 아직 꺼져 있다**(켜기는 TODO.md).

## 결과

- 접속값은 이 PC의 `~/jobseeker-team.env`와 서버 `api.env`에만 있다. 저장소·문서에 비밀값을 적지 않는다.
- Supabase secret key와 DB 비밀번호가 대화에 노출된 적이 있어 시연 뒤 바꾼다(TODO.md).
