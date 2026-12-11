# 0003. 연습 API는 Azure VM에 둔다

- 상태: 채택
- 날짜: 2026-11-29 (2026-11-30 배포 완료)
- 관련: [guides/deploy-azure.md](../guides/deploy-azure.md), `scripts/practice-track/deploy/install.sh`

## 맥락

전사·꼬리질문 모델이 CPU와 메모리(약 1.5 GB)를 써서 무료 서버리스로는 못 돌린다. 처음엔 Oracle 무료 VM을 계획했지만 가입이 되지 않았다.

## 결정

- Azure 크레딧으로 Ubuntu VM 하나를 만든다. 계획은 Azure for Students였지만 실제로는 **무료 평가판**(`Azure subscription 1`, 크레딧 약 ₩26만)으로 가입됐다. 종량제로 올리지 않는 한 청구되지 않는다.
- 지금: `jobseeker-api`, Korea Central, **D4as_v5(4코어, 16 GB)**. 처음엔 B2ls_v2(2코어, 4 GB)였고 2026-12-09에 질문 다듬기 모델 때문에 키웠다(0011). 평가판은 지역당 4코어가 상한이다.
- 주소는 DuckDNS `https://team-api.duckdns.org`(Caddy가 HTTPS 인증서). 팀 웹(Vercel)은 `VITE_API_URL`로 이 주소를 부른다.
- 설치는 `install.sh` 하나로 한다. 설정값은 서버의 `/etc/jobseeker/api.env`에만 둔다(저장소에 비밀값 없음).
- 서버는 `feature/local-ai-gaze-direction` 브랜치를 받아 돈다.

## 결과

- **평가판 구독이 2026-12-29에 끝난다.** 시연은 그 전이어야 하고, 끝나면 리소스 그룹 `jobseeker`를 지운다(TODO.md).
- 연습 기록·녹음은 Supabase에 있어서 서버를 지워도 남는다.
