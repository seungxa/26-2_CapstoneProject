#!/usr/bin/env python3
"""시연용 계정에 Track 지원 건과 Practice 연습 기록을 채운다. 우리 API만 부르므로 SQLite·Supabase 어디든 같다.

    # 팀 서버: 시연용 계정으로 로그인해 토큰을 받는다(SUPABASE_URL·SUPABASE_PUBLISHABLE_KEY는 --env-file이나 환경변수)
    python3 scripts/practice-track/seed_demo.py --api https://team-api.duckdns.org \\
        --env-file ~/jobseeker-team.env --email demo@example.com
    # 로컬 개발 서버(AUTH_DISABLED=true)
    python3 scripts/practice-track/seed_demo.py --api http://127.0.0.1:8000 --dev-user 00000000-0000-0000-0000-00000000d3e0

비밀번호는 --password가 없으면 물어본다. 다시 돌리면 이 스크립트가 만든 것([demo] 표시)만 지우고 새로 만든다.
날짜는 오늘 기준으로 잡으므로 시연 하루 이틀 전에 돌린다.
"""
from __future__ import annotations

import argparse
import getpass
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import date, timedelta

MARK = "[demo]"
SESSION_MARK = "[데모]"


class Api:
    def __init__(self, base: str, headers: dict[str, str]):
        self.base, self.headers = base.rstrip("/"), headers

    def __call__(self, method: str, path: str, body=None):
        data = None if body is None else json.dumps(body).encode()
        req = urllib.request.Request(self.base + path, data=data, method=method,
                                     headers={"Content-Type": "application/json", **self.headers})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                raw = r.read()
        except urllib.error.HTTPError as e:
            sys.exit(f"{method} {path} → {e.code}: {e.read().decode(errors='replace')[:300]}")
        return json.loads(raw) if raw else None


def env_file(path: str | None) -> dict[str, str]:
    out: dict[str, str] = {}
    if path:
        for line in open(os.path.expanduser(path), encoding="utf-8"):
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.strip().split("=", 1)
                out[k] = v.strip().strip('"').strip("'")
    return out


def login(url: str, key: str, email: str, password: str) -> str:
    req = urllib.request.Request(f"{url.rstrip('/')}/auth/v1/token?grant_type=password",
                                 data=json.dumps({"email": email, "password": password}).encode(),
                                 headers={"apikey": key, "Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read())["access_token"]
    except urllib.error.HTTPError as e:
        sys.exit(f"Supabase 로그인 실패({e.code}). 이메일·비밀번호와 이메일 인증 여부를 확인하세요.")


def day(offset: int) -> str:
    return (date.today() + timedelta(days=offset)).isoformat()


APPLICATIONS = [
    dict(company="네이버", position="백엔드 개발자", job_category="개발", stage="1차면접", status="진행중",
         applied_at=day(-12), next_step_on=day(3), next_step="1차 면접",
         essays=[("지원 동기와 입사 후 포부", "대규모 트래픽을 다루는 검색 서비스에서 일하고 싶어 지원했습니다. 캡스톤 프로젝트에서 API 응답 속도를 40% 개선한 경험을 살려 안정적인 서버를 만들겠습니다.")]),
    dict(company="카카오", position="서버 개발자", job_category="개발", stage="서류", status="진행중",
         deadline=day(5), essays=[("협업 경험", "팀 프로젝트에서 일정이 밀렸을 때 작업을 다시 나누고 매일 짧게 진행 상황을 공유해 마감을 지켰습니다.")]),
    dict(company="토스", position="프론트엔드 개발자", job_category="개발", stage="최종", status="합격", applied_at=day(-40)),
    dict(company="쿠팡", position="데이터 엔지니어", job_category="데이터", stage="인적성", status="불합격", applied_at=day(-25)),
    dict(company="당근", position="백엔드 개발자", job_category="개발", stage="서류", status="진행중", deadline=day(12)),
]

ANSWERS = [
    "캡스톤 프로젝트에서 백엔드를 맡았습니다. 느린 조회 API를 분석해 캐시를 도입했고, 응답 시간을 40% 줄였습니다. 이 과정에서 측정부터 하는 습관을 얻었습니다.",
    "팀원과 기술 선택에서 의견이 갈렸을 때, 각자 근거를 표로 정리해 비교했고 작은 실험으로 결정했습니다. 결과적으로 일정 안에 기능을 완성했습니다.",
    "대규모 사용자가 쓰는 서비스를 안정적으로 운영하는 개발자가 되고 싶습니다. 입사 후에는 장애 대응과 성능 개선에서 먼저 신뢰를 얻겠습니다.",
]


def clear(api: Api) -> None:
    """이 스크립트가 만든 것만 지운다: 연습 기록 → 시연 지원 건의 맞춤 질문 → 지원 건 순서."""
    for s in api("GET", "/practice/sessions") or []:
        if (s.get("title") or "").startswith(SESSION_MARK):
            api("DELETE", f"/practice/sessions/{s['id']}")
    demo = {a["id"] for a in api("GET", "/track/applications") or [] if (a.get("notes") or "").startswith(MARK)}
    for q in api("GET", "/practice/questions?source=generated") or []:
        if q.get("application_id") in demo:
            api("DELETE", f"/practice/questions/{q['id']}")
    for app_id in demo:
        api("DELETE", f"/track/applications/{app_id}")


def seed(api: Api) -> None:
    clear(api)
    apps = {}
    for spec in APPLICATIONS:
        spec = dict(spec)
        essays = spec.pop("essays", [])
        app = api("POST", "/track/applications", {**spec, "notes": f"{MARK} 시연용 지원 건"})
        apps[app["company"]] = app
        for question, content in essays:
            item = api("POST", f"/track/applications/{app['id']}/essays", {"question_text": question, "content": content})
            api("POST", f"/track/versions/{item['versions'][0]['id']}/submit")
    naver = apps["네이버"]
    made = api("POST", "/practice/questions/generate", {"application_id": naver["id"], "count": 3})
    session = api("POST", "/practice/sessions", {
        "mode": "free", "title": f"{SESSION_MARK} 네이버 1차 면접 대비", "application_id": naver["id"],
        "question_ids": [q["id"] for q in made][:3],
        "followups_enabled": False, "prep_sec": 0, "answer_sec": 90})
    for answer, text in zip(session["answers"], ANSWERS):
        api("PATCH", f"/practice/answers/{answer['id']}", {"input_mode": "text", "transcript": text, "self_rating": 4})
        api("POST", f"/practice/answers/{answer['id']}/coach")
    api("POST", f"/practice/sessions/{session['id']}/finish")
    print(f"지원 건 {len(apps)}개, 연습 1회({len(session['answers'])}문항)를 만들었습니다.")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--api", required=True, help="우리 API 주소")
    p.add_argument("--env-file", help="SUPABASE_URL·SUPABASE_PUBLISHABLE_KEY가 든 파일")
    p.add_argument("--email")
    p.add_argument("--password")
    p.add_argument("--dev-user", help="AUTH_DISABLED 개발 서버에서 쓸 사용자 UUID")
    p.add_argument("--clear", action="store_true", help="[demo] 표시가 붙은 것만 지우고 끝낸다")
    a = p.parse_args()
    if a.dev_user:
        headers = {"X-User-Id": a.dev_user}
    else:
        env = {**env_file(a.env_file), **os.environ}
        url = env.get("SUPABASE_URL") or env.get("VITE_SUPABASE_URL")
        key = env.get("SUPABASE_PUBLISHABLE_KEY") or env.get("VITE_SUPABASE_PUBLISHABLE_KEY")
        if not (url and key and a.email):
            sys.exit("--email과 SUPABASE_URL·SUPABASE_PUBLISHABLE_KEY(--env-file 또는 환경변수)가 필요합니다. 개발 서버면 --dev-user.")
        headers = {"Authorization": f"Bearer {login(url, key, a.email, a.password or getpass.getpass('비밀번호: '))}"}
    api = Api(a.api, headers)
    if a.clear:
        clear(api)
        print("[demo] 표시가 붙은 지원 건과 연습 기록을 지웠습니다.")
    else:
        seed(api)


if __name__ == "__main__":
    main()
