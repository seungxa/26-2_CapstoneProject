U1 = {"X-User-Id": "user-practice-1"}
U2 = {"X-User-Id": "user-practice-2"}


def test_question_bank_seeded(client):
    r = client.get("/practice/questions", headers=U1)
    assert r.status_code == 200
    assert len(r.json()) >= 25
    dev = client.get("/practice/questions", params={"job_category": "개발", "category": "직무"}, headers=U1).json()
    assert dev and all(q["job_category"] == "개발" for q in dev)


def test_generate_without_api_key_uses_essay(client):
    essay = "대학 시절 캡스톤 프로젝트에서 백엔드를 담당해 API 응답 속도를 40% 개선했습니다. 팀원과 협업하며 일정을 지켰습니다."
    r = client.post("/practice/questions/generate",
                    json={"company": "네이버", "position": "백엔드 개발자", "job_category": "개발",
                          "essay_text": essay, "count": 4}, headers=U1)
    assert r.status_code == 201, r.text
    qs = r.json()
    assert len(qs) == 4
    assert all(q["source"] == "generated" for q in qs)
    assert any("캡스톤" in q["text"] for q in qs)
    # 다른 사용자에게는 보이지 않는다
    other = client.get("/practice/questions", params={"source": "generated"}, headers=U2).json()
    assert other == []


def test_mock_session_flow(client, consent):
    consent(U1)
    r = client.post("/practice/sessions", json={"mode": "mock", "count": 3, "answer_sec": 60}, headers=U1)
    assert r.status_code == 201, r.text
    s = r.json()
    assert len(s["answers"]) == 3 and s["answer_sec"] == 60
    ans = s["answers"][0]

    up = client.post(f"/practice/answers/{ans['id']}/audio",
                     files={"file": ("a.webm", b"\x1aE\xdf\xa3fakewebm", "audio/webm")},
                     data={"duration_sec": "42.5"}, headers=U1)
    assert up.status_code == 200, up.text
    assert up.json()["stt_status"] == "unavailable"
    assert up.json()["duration_sec"] == 42.5
    # 전사를 못 했으니 원본은 남는다(보관 기한 뒤 자동 삭제)
    assert up.json()["audio_available"] and up.json()["recorded_at"] and up.json()["audio_expires_at"]

    audio = client.get(f"/practice/answers/{ans['id']}/audio", headers=U1)
    assert audio.status_code == 200 and audio.content.startswith(b"\x1aE")

    p = client.patch(f"/practice/answers/{ans['id']}",
                     json={"self_rating": 4, "reflection_note": "결론을 먼저 말하자", "transcript": "수동 입력"}, headers=U1)
    assert p.json()["self_rating"] == 4 and p.json()["transcript"] == "수동 입력"

    fb = client.post(f"/practice/answers/{ans['id']}/feedback", headers=U1)
    assert fb.status_code == 404  # AI 피드백 경로는 없다(외부 서비스를 쓰지 않음)

    client.post(f"/practice/sessions/{s['id']}/finish", headers=U1)
    summary = client.get("/practice/sessions", headers=U1).json()
    me = next(x for x in summary if x["id"] == s["id"])
    assert me["recorded_count"] == 1 and me["avg_rating"] == 4 and me["finished_at"]

    # 다른 사용자는 접근 불가
    assert client.get(f"/practice/sessions/{s['id']}", headers=U2).status_code == 404
    assert client.get(f"/practice/answers/{ans['id']}/audio", headers=U2).status_code == 404


def test_custom_question_and_delete(client):
    q = client.post("/practice/questions", json={"category": "인성", "text": "좌우명이 무엇인가요?"}, headers=U1).json()
    s = client.post("/practice/sessions", json={"mode": "free", "question_ids": [q["id"]]}, headers=U1).json()
    assert s["answers"][0]["question"]["text"] == "좌우명이 무엇인가요?"
    bank_id = client.get("/practice/questions", params={"source": "bank"}, headers=U1).json()[0]["id"]
    assert client.delete(f"/practice/questions/{bank_id}", headers=U1).status_code == 404


def test_generate_skips_duplicates(client):
    h = {"X-User-Id": "user-dup"}
    body = {"company": "A사", "position": "기획자", "count": 3}
    first = client.post("/practice/questions/generate", json=body, headers=h).json()
    again = client.post("/practice/questions/generate", json=body, headers=h).json()
    assert len(first) == 3 and again == []


def test_generated_questions_are_the_rule_templates(client):
    """맞춤 질문은 템플릿으로만 만든다(외부 서비스 없음). 자소서의 경험 문장을 인용한 질문이 먼저 온다."""
    from app import llm
    h = {"X-User-Id": "user-template"}
    essay = "저는 동아리 회계 정리를 맡아 정산 시간을 절반으로 줄인 경험이 있습니다. 그 밖에 특별한 일은 없었습니다."
    got = client.post("/practice/questions/generate", headers=h,
                      json={"company": "회사", "position": "직무", "essay_text": essay, "count": 4})
    assert got.status_code == 201, got.text
    expected = llm.template_questions("회사", "직무", essay, 4)
    assert [(q["category"], q["text"]) for q in got.json()] == [(e["category"], e["text"]) for e in expected]
    assert len(expected) == 4 and "정산 시간을 절반으로" in expected[0]["text"]
    assert {q["tagging_source"] for q in got.json()} == {"rule"}
    # 회사·직무가 비어도 질문 문장이 깨지지 않는다
    assert llm.template_questions("", "", "", 2)[0]["text"].startswith("저희 회사에 지원한 이유")


def test_generate_from_profile_items(client):
    """프로필(경력·활동·수상·자격·전공)에서 고른 항목으로 맞춤 질문을 만든다. 프로필만 보내도 된다."""
    h = {"X-User-Id": "user-profile-gen"}
    items = [
        {"kind": "experience", "title": "카카오", "role": "서버 개발 인턴"},
        {"kind": "activity", "title": "교내 해커톤", "detail": "팀장으로 일정과 발표를 맡았다"},
        {"kind": "award", "title": "캡스톤 디자인 대상"},
    ]
    r = client.post("/practice/questions/generate", headers=h,
                    json={"position": "백엔드 개발자", "profile_items": items, "count": 5})
    assert r.status_code == 201, r.text
    texts = [q["text"] for q in r.json()]
    assert len(texts) == 5
    assert "카카오에서 서버 개발 인턴으로" in texts[0]
    assert "교내 해커톤" in texts[1] and "캡스톤 디자인 대상" in texts[2]
    # 프로필만 보내도 된다
    only = client.post("/practice/questions/generate", headers=h,
                       json={"profile_items": [{"kind": "license", "title": "정보처리기사"}], "count": 2})
    assert only.status_code == 201, only.text
    assert "정보처리기사" in only.json()[0]["text"]


def test_profile_items_are_checked(client):
    h = {"X-User-Id": "user-profile-check"}
    bad_kind = client.post("/practice/questions/generate", headers=h,
                           json={"profile_items": [{"kind": "phone", "title": "010"}]})
    assert bad_kind.status_code == 422
    too_many = client.post("/practice/questions/generate", headers=h,
                           json={"profile_items": [{"kind": "award", "title": f"상{i}"} for i in range(21)]})
    assert too_many.status_code == 422
    blank = client.post("/practice/questions/generate", headers=h,
                        json={"profile_items": [{"kind": "award", "title": "  "}]})
    assert blank.status_code == 422


def test_profile_question_particles():
    from app import llm
    q = lambda kind, **kw: llm.template_questions("", "개발자", "", 1, [{"kind": kind, **kw}])[0]["text"]
    assert "네이버에서 백엔드 개발자로" in q("experience", title="네이버", role="백엔드 개발자")
    assert "토스에서 서버 엔지니어로" in q("experience", title="토스", role="서버 엔지니어")
    assert "라인에서 기획 담당으로" in q("experience", title="라인", role="기획 담당")
    assert "컴퓨터공학을 전공하며" in q("education", title="컴퓨터공학")


POSTING = """[주요 업무]
- 대규모 트래픽 검색 API 서버 개발과 성능 최적화
- 장애 대응과 모니터링 체계 개선
[자격 요건]
- Java 또는 Kotlin으로 서버를 개발해 본 경험
[우대 사항]
- Redis 캐시 운영 경험"""
ESSAY = ("Q. 협업 경험을 말씀해 주세요.\n"
         "A. 캡스톤 프로젝트에서 백엔드를 맡아 검색 API 응답 속도를 40% 줄였습니다. "
         "캐시를 Redis로 바꾸기로 결정한 것도 제가 제안했습니다. 팀원과 매주 회의했습니다.")


def test_application_questions_link_essay_and_posting():
    """지원서 자료로 만든 질문: 자소서와 공고를 잇는 질문이 먼저, 그다음 자소서 근거·공고 줄이 번갈아 온다."""
    from app import llm
    qs = [q["text"] for q in llm.template_questions("네이버", "백엔드 개발자", ESSAY, 5, job_description=POSTING)]
    assert len(qs) == 5
    assert qs[0].startswith("자기소개서에 \"") and "공고의" in qs[0]           # 연결
    assert any("측정" in q and "40%" in q for q in qs)                          # 수치 문장은 측정 방법을 묻는다
    assert any("자격 요건" in q and "Java 또는 Kotlin" in q for q in qs)         # 자격 요건이 공고 질문의 첫째
    assert not any("협업 경험을 말씀해 주세요" in q for q in qs)               # 자소서 문항 줄은 인용하지 않는다
    assert len(set(qs)) == 5
    assert not any("…" in q or "..." in q for q in qs)                       # 인용은 말줄임 없이 온전한 절로


def test_generate_uses_the_application_job_description(client):
    h = {"X-User-Id": "user-posting"}
    app = client.post("/track/applications", headers=h,
                      json={"company": "네이버", "position": "백엔드 개발자", "job_description": POSTING}).json()
    assert client.get(f"/track/applications/{app['id']}", headers=h).json()["job_description"] == POSTING
    got = client.post("/practice/questions/generate", headers=h, json={"application_id": app["id"], "count": 3})
    assert got.status_code == 201, got.text
    assert any("자격 요건" in q["text"] for q in got.json())
    # 세션도 같은 공고를 본다(꼬리질문·코칭의 근거)
    s = client.post("/practice/sessions", headers=h, json={"mode": "mock", "count": 3, "application_id": app["id"]}).json()
    from app.db import SessionLocal
    from app.models import PracticeContext
    with SessionLocal() as db:
        ctx = db.query(PracticeContext).filter_by(session_id=s["id"]).one()
        assert ctx.snapshot["job_description"] == POSTING
    # 비울 수 있다
    cleared = client.patch(f"/track/applications/{app['id']}", headers=h, json={"job_description": None}).json()
    assert cleared["job_description"] is None


def test_a_session_without_an_application_leaves_out_application_questions(client):
    h = {"X-User-Id": "user-general"}
    app = client.post("/track/applications", headers=h, json={"company": "네이버", "position": "백엔드 개발자"}).json()
    client.post("/practice/questions/generate", headers=h, json={"application_id": app["id"], "count": 3})
    s = client.post("/practice/sessions", headers=h, json={"mode": "mock", "count": 5}).json()
    assert not any("네이버" in a["question"]["text"] for a in s["answers"])


def test_a_session_can_be_renamed_and_the_name_cleared(client):
    h = {"X-User-Id": "user-rename"}
    s = client.post("/practice/sessions", headers=h, json={"mode": "mock", "count": 1}).json()
    assert s["name"] is None
    r = client.patch(f"/practice/sessions/{s['id']}", headers=h, json={"name": "  네이버 대비  "})
    assert r.status_code == 200 and r.json()["name"] == "네이버 대비"
    assert r.json()["title"] == s["title"]  # the kind still comes from the stored title
    assert client.get("/practice/sessions", headers=h).json()[0]["name"] == "네이버 대비"
    assert client.patch(f"/practice/sessions/{s['id']}", headers=h, json={"name": "   "}).json()["name"] is None
    assert client.patch(f"/practice/sessions/{s['id']}", headers={"X-User-Id": "someone-else"}, json={"name": "x"}).status_code == 404
    assert client.patch(f"/practice/sessions/{s['id']}", headers=h, json={"name": "x" * 121}).status_code == 422


def test_a_session_without_a_name_is_named_after_its_application(client):
    h = {"X-User-Id": "user-appname"}
    app = client.post("/track/applications", headers=h, json={"company": "카카오", "position": "백엔드"}).json()
    s = client.post("/practice/sessions", headers=h, json={"mode": "free", "count": 1, "application_id": app["id"]}).json()
    assert s["application_name"] == "카카오 · 백엔드"
    assert client.get("/practice/sessions", headers=h).json()[0]["application_name"] == "카카오 · 백엔드"
    general = client.post("/practice/sessions", headers=h, json={"mode": "free", "count": 1}).json()
    assert general["application_name"] is None


def test_timestamps_carry_utc(client):
    """SQLite returns naive times. The API must say they are UTC, or browsers read them as local time
    (a practice at 08:00 in Seoul showed on the day before in History and the practice-days grid)."""
    q = client.get("/practice/questions", headers=U1).json()[0]
    s = client.post("/practice/sessions", json={"mode": "free", "question_ids": [q["id"]]}, headers=U1).json()
    client.post(f"/practice/sessions/{s['id']}/finish", headers=U1)
    row = next(r for r in client.get("/practice/sessions", headers=U1).json() if r["id"] == s["id"])
    detail = client.get(f"/practice/sessions/{s['id']}", headers=U1).json()
    app = client.post("/track/applications", json={"company": "UTC Co", "position": "Dev"}, headers=U1).json()
    for value in (row["created_at"], row["finished_at"], detail["created_at"], detail["finished_at"], app["created_at"], app["updated_at"]):
        assert value.endswith(("Z", "+00:00")), value
