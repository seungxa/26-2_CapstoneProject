# 0003. 연습 API는 Azure for Students VM에 둔다

- 상태: 채택
- 날짜: 2026-11-29 (2026-11-30 배포 완료)
- 관련: [guides/deploy-azure.md](../guides/deploy-azure.md), `scripts/practice-track/deploy/install.sh`

## 맥락

전사·꼬리질문 모델이 CPU와 메모리(약 1.5 GB)를 써서 무료 서버리스로는 못 돌린다. 처음엔 Oracle 무료 VM을 계획했지만 가입이 되지 않았다.

## 결정

- Azure for Students(학교 계정, 카드 없음, 크레딧 $100)로 Ubuntu VM 하나를 만든다. 지금: `jobseeker-api`, B2ls_v2, Korea Central.
- 주소는 DuckDNS `https://team-api.duckdns.org`(Caddy가 HTTPS 인증서). 팀 웹(Vercel)은 `VITE_API_URL`로 이 주소를 부른다.
- 설치는 `install.sh` 하나로 한다. 설정값은 서버의 `/etc/jobseeker/api.env`에만 둔다(저장소에 비밀값 없음).
- 서버는 `feature/local-ai-gaze-direction` 브랜치를 받아 돈다.

## 결과

- **평가판 구독이 2026-12-29에 끝난다.** 시연은 그 전이어야 하고, 끝나면 리소스 그룹 `jobseeker`를 지운다(TODO.md).
- 연습 기록·녹음은 Supabase에 있어서 서버를 지워도 남는다.
