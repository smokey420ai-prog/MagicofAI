"""Agent Maker + Assistant Maker for users + AI tool tier-gating
(Dec 21, 2026): credits cost, owner free, more money = more tools."""
from tests.test_smoke import OWNER_EMAIL, _mock_v11_text, activate_plan, client, login


def _balance(h):
    r = client.get("/v1/credits", headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def test_assistant_maker_lifecycle_credits_and_separation():
    restore = _mock_v11_text("Here to help, boss.")
    try:
        h = login("assistant-maker@example.com")  # trial = everything
        r = client.get("/v1/my-assistants/templates", headers=h)
        assert r.status_code == 200 and len(r.json()["templates"]) == 12, r.text
        before = _balance(h)["balance"]
        r = client.post("/v1/my-assistants",
                        json={"name": "Nova Helper", "template": "daily_helper",
                              "instructions": "Plan my day kindly.",
                              "personality": "warm", "skills": ["planning"]},
                        headers=h)
        assert r.status_code == 201, r.text
        assert r.json()["kind"] == "assistant"
        assert r.json()["template"] == "daily_helper"
        # Trial pays Universe rate: ceil(10 * 0.25) = 3 credits.
        assert r.json()["credits_charged"] == 3, r.text
        aid = r.json()["id"]
        # Separate lists: assistant not in Agent Maker list.
        assert client.get("/v1/my-agents", headers=h).json()["agents"] == []
        assert len(client.get("/v1/my-assistants", headers=h).json()["assistants"]) == 1
        # Cross-kind + cross-user access 404s.
        assert client.post(f"/v1/my-agents/{aid}/chat",
                           json={"message": "hi"}, headers=h).status_code == 404
        other = login("assistant-maker-other@example.com")
        assert client.post(f"/v1/my-assistants/{aid}/chat",
                           json={"message": "hi"}, headers=other).status_code == 404
        r = client.post(f"/v1/my-assistants/{aid}/chat",
                        json={"message": "Plan today"}, headers=h)
        assert r.status_code == 200 and "help" in r.json()["reply"], r.text
        assert r.json()["credits_charged"] == 1  # ceil(2 * 0.25)
        assert _balance(h)["balance"] == before - 4
        r = client.get(f"/v1/my-assistants/{aid}/history", headers=h)
        assert [m["role"] for m in r.json()["messages"]] == ["user", "agent"]
        assert client.delete(f"/v1/my-assistants/{aid}", headers=h).json()["deleted"] is True
    finally:
        restore()


def test_agent_maker_create_charges_credits_owner_free():
    restore = _mock_v11_text("Done.")
    try:
        h = login("agent-maker-credits@example.com")
        activate_plan(h, "starter")  # Starter pays full rate
        before = _balance(h)["balance"]
        r = client.post("/v1/my-agents",
                        json={"name": "Scout", "template": "researcher",
                              "instructions": "Research."}, headers=h)
        assert r.status_code == 201 and r.json()["credits_charged"] == 10, r.text
        r = client.post(f"/v1/my-agents/{r.json()['id']}/chat",
                        json={"message": "hi"}, headers=h)
        assert r.status_code == 200 and r.json()["credits_charged"] == 5, r.text
        assert _balance(h)["balance"] == before - 15
        # Assistant cap is separate from agent cap (Starter: 3 each).
        for i in range(3):
            assert client.post("/v1/my-assistants",
                               json={"name": f"H{i}", "template": "study_buddy",
                                     "instructions": "Teach."},
                               headers=h).status_code == 201
        assert client.post("/v1/my-assistants",
                           json={"name": "H4", "template": "study_buddy",
                                 "instructions": "Teach."},
                           headers=h).status_code == 429
        # Owner: free forever, unlimited.
        owner = login(OWNER_EMAIL)
        r = client.post("/v1/my-assistants",
                        json={"name": "Owner Helper", "template": "idea_partner",
                              "instructions": "Brainstorm."}, headers=owner)
        assert r.status_code == 201 and r.json()["credits_charged"] == 0, r.text
        r = client.post(f"/v1/my-assistants/{r.json()['id']}/chat",
                        json={"message": "hi"}, headers=owner)
        assert r.status_code == 200 and r.json()["credits_charged"] == 0, r.text
        assert _balance(owner)["unlimited"] is True
    finally:
        restore()


def test_ai_tools_tier_gated_by_subscription():
    h = login("tier-tools@example.com")
    activate_plan(h, "starter")
    r = client.get("/tools/free-tools/catalog", headers=h)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["your_tier"] == "starter"
    by_id = {t["id"]: t for t in body["tools"]}
    assert by_id["wikipedia"]["min_tier"] == "starter"
    assert by_id["wikipedia"]["unlocked"] is True
    pro = [t for t in body["tools"] if t["min_tier"] == "pro" and t["routed"]]
    assert pro and all(t["unlocked"] is False for t in pro)
    # Starter invoking a Pro tool: 403 naming the upgrade, no charge.
    before = _balance(h)["balance"]
    r = client.post("/tools/free-tools/invoke",
                    json={"tool": pro[0]["id"], "params": {"query": "x"}}, headers=h)
    assert r.status_code == 403 and "Pro" in r.text, r.text
    assert _balance(h)["balance"] == before
    # Starter tool runs and charges 1 credit on success (local, no network).
    local = [t for t in body["tools"]
             if t["id"] == "local_text_nlp"]
    if local and local[0]["unlocked"]:
        r = client.post("/tools/free-tools/invoke",
                        json={"tool": "local_text_nlp",
                              "params": {"text": "I love this great galaxy"}},
                        headers=h)
        assert r.status_code == 200, r.text
    # Trial/Universe unlocks everything routed; owner too.
    trial = login("tier-tools-trial@example.com")
    body = client.get("/tools/free-tools/catalog", headers=trial).json()
    assert body["your_tier"] == "trial"
    assert all(t["unlocked"] for t in body["tools"] if t["routed"])
    owner = login(OWNER_EMAIL)
    body = client.get("/tools/free-tools/catalog", headers=owner).json()
    assert body["your_tier"] == "owner"
    assert all(t["unlocked"] for t in body["tools"] if t["routed"])
