"""Wire-everything contract tests (Dec 20, 2026 final pass).

Every named system must be reachable end-to-end: Gody, Promo team,
companions, crypto agents, workforce (11 incl. Nova), brain (54 cores),
motherboard, KeyForge/health, talk-to-talk, Approval Buttons,
notifications, Universe — with owner-only internals gated server-side.

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_wiring.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "wiring-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core.deps import init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "Wiring-Test-123!"


def register(email: str) -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "Wire"})
    if r.status_code != 201:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def owner() -> dict:
    return register("smokey420ai@gmail.com")


def fresh_user() -> dict:
    return register(f"wire-{uuid.uuid4().hex[:8]}@example.com")


# ------------------------------------------------------------ route map
def test_named_systems_have_routes():
    paths = set(main.app.openapi()["paths"])
    required = [
        "/v1/owner/workforce", "/v1/owner/workforce/run-now",
        "/v1/owner/workforce/{role_key}/talk",
        "/owner/approvals", "/v1/brain/overview", "/v1/brain/cores",
        "/v1/brain/motherboard", "/v1/keyforge/registry",
        "/promo/team", "/promo/team/run", "/promo/queue",
        "/v1/companions/catalog", "/v1/companions/{companion_id}/chat",
        "/v1/crypto-agents/catalog", "/v1/crypto-agents/market",
        "/v1/crypto-agents/portfolio", "/v1/universe",
        "/v1/notifications", "/assistant/chat", "/assistant/status",
        "/voice/talk", "/v1/speech/speak", "/v1/makers/catalog",
        "/v1/my-agents", "/v1/my-memory", "/subscriptions/plans",
    ]
    missing = [p for p in required if p not in paths]
    assert not missing, f"missing routes: {missing}"
    assert len(paths) >= 600


def test_owner_internals_gated_for_users_and_anon():
    user = fresh_user()
    for path in ("/v1/owner/workforce", "/owner/approvals",
                 "/v1/brain/overview", "/v1/keyforge/registry",
                 "/promo/team", "/finance/summary"):
        assert client.get(path).status_code in (401, 403), path
        assert client.get(path, headers=user).status_code in (401, 403), path


def test_workforce_roster_eleven_incl_nova():
    r = client.get("/v1/owner/workforce", headers=owner())
    assert r.status_code == 200, r.text
    body = r.json()
    agents = body.get("agents") or body.get("workforce") or []
    names = " ".join(str(a) for a in agents).lower()
    assert len(agents) == 11, body
    assert "nova" in names


def test_promo_team_five_agents():
    r = client.get("/promo/team", headers=owner())
    assert r.status_code == 200, r.text
    text = r.text.lower()
    for name in ("promo", "spark", "orbit", "echo", "lens"):
        assert name in text, name


def test_brain_54_cores_and_motherboard():
    h = owner()
    r = client.get("/v1/brain/cores", headers=h)
    assert r.status_code == 200, r.text
    cores = r.json().get("cores") or r.json()
    assert len(cores) == 50  # cores #5-54; #1 brain + #2-4 engines in overview
    assert sorted(c["number"] for c in cores) == list(range(5, 55))
    mb = client.get("/v1/brain/motherboard", headers=h)
    assert mb.status_code == 200 and mb.json().get("plugged_in") == 54
    ov = client.get("/v1/brain/overview", headers=h)
    assert ov.status_code == 200, ov.text


def test_trial_user_surfaces():
    h = fresh_user()
    for path in ("/v1/companions/catalog", "/v1/crypto-agents/catalog",
                 "/v1/makers/catalog", "/v1/universe",
                 "/v1/notifications", "/assistant/status"):
        r = client.get(path, headers=h)
        assert r.status_code == 200, (path, r.status_code, r.text[:200])


def test_pricing_tiers_and_credits():
    r = client.get("/subscriptions/plans")
    assert r.status_code == 200
    plans = {p["id"]: p for p in r.json()}
    assert [plans[k]["price_cents"] for k in
            ("starter", "creator", "pro", "studio")] == [500, 1000, 2000, 5000]
    assert [plans[k]["credits"]["monthly"] for k in
            ("starter", "creator", "pro", "studio")] == [500, 1500, 4000, 10000]
    assert plans["starter"]["credits"]["trial"] == 10000
    assert plans["starter"]["trial_days"] == 7


def test_linkedin_tools_hardwired():
    h = fresh_user()
    r = client.post("/v1/tools/finetune-recipe", headers=h,
                    json={"tool": "unsloth", "base_model": "m", "dataset": "d.jsonl"})
    assert r.status_code == 200 and "lora" in r.json()["config_yaml"]
    r = client.post("/v1/tools/finetune-recipe", headers=h, json={"tool": "axolotl"})
    assert r.status_code == 200 and "adapter: lora" in r.json()["config_yaml"]
    assert client.get("/v1/tools/openwebui-config", headers=h).status_code == 200
    # MindsDB-pattern analytics is owner-only.
    assert client.post("/v1/owner/tools/analytics-query", headers=h,
                       json={"question": "users"}).status_code in (401, 403)
    r = client.post("/v1/owner/tools/analytics-query", headers=owner(),
                    json={"question": "how many users and approvals"})
    assert r.status_code == 200 and r.json()["money_moved"] is False
    # Talkd-style YAML export/import, owner-only.
    assert client.get("/v1/owner/workforce/agents.yaml",
                      headers=h).status_code in (401, 403)
    r = client.get("/v1/owner/workforce/agents.yaml", headers=owner())
    assert r.status_code == 200 and "workforce-idea" in r.text
    r = client.post("/v1/owner/workforce/agents.yaml/import", headers=owner(),
                    json={"yaml_text": r.text})
    assert r.status_code == 200 and len(r.json()["confirmed"]) == 11
    # Marimo export of a saved lesson.
    r = client.post("/v1/learning/lessons", headers=h,
                    json={"title": "T", "level": "beginner",
                          "content": {"goals": ["g"]}, "quiz": []})
    assert r.status_code in (200, 201), r.text
    lid = r.json()["id"]
    r = client.get(f"/v1/learning/lessons/{lid}/marimo.py", headers=h)
    assert r.status_code == 200 and "marimo.App" in r.text
    # OpenCode/Cerebras adapters exist, key-pending (not configured).
    from core import providers
    assert "opencode" in providers.ADAPTERS and "cerebras" in providers.ADAPTERS
