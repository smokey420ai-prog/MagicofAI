"""Everything costs credits; James is the ONLY everything-free account
(Dec 23, 2026 5:58 PM EST). Home-planet creation/customization/quest
creation charge on success, idempotent, unknown kinds never charged.
Owner cost = 0; trial is temporary Universe (charged within grant),
never owner systems. No comp/staff/promo free-everything path in code:
owner role is granted only to settings.OWNER_EMAIL at registration,
demo sign-in is impossible in prod (auth.demo_signin_enabled)."""
from __future__ import annotations
import os, sys, tempfile, uuid
os.environ.setdefault("DATABASE_URL", "sqlite:///" + os.path.join(tempfile.mkdtemp(), "credits-test.db"))
os.environ.setdefault("SEED_DEMO", "false"); os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "packages", "db"))
from types import SimpleNamespace
from fastapi.testclient import TestClient
import main
from core.deps import init_db
from core.credits import CREDIT_COSTS, TIER_CREDIT_RATE, cost_for
from core import plans

init_db(); client = TestClient(main.app); PW = "test-password-123"


def headers():
    email = f"cred-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/auth/register", json={"email": email, "password": PW, "name": "Cred"})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        tok = client.post("/auth/login", json={"email": email, "password": PW}).json().get("access_token")
    return {"Authorization": f"Bearer {tok}"}


def balance(h):
    r = client.get("/v1/credits", headers=h); assert r.status_code == 200, r.text
    return int(r.json().get("balance") or 0)


def test_home_galaxy_action_costs_exist():
    assert CREDIT_COSTS["home_planet_create"] == 25
    assert CREDIT_COSTS["home_planet_contribute"] == 25
    assert CREDIT_COSTS["quest_create"] == 10
    assert CREDIT_COSTS["planet_customize"] == 5
    assert CREDIT_COSTS["planet_enter"] == 1
    assert CREDIT_COSTS["surprise_jump"] == 1
    assert TIER_CREDIT_RATE["owner"] == 0.0
    assert TIER_CREDIT_RATE["starter"] == 1.0
    assert TIER_CREDIT_RATE["multiverse"] == 0.15


def test_making_planet_costs_credits_idempotent_unknown_free():
    h = headers(); before = balance(h)
    assert before > 0  # trial grant — temporary, still charged per action
    key = f"planet-{uuid.uuid4().hex}"
    r = client.post("/tools/action/charge", headers=h,
                    json={"kind": "home_planet_create", "ref": "Moonberry Meadows",
                          "idempotency_key": key})
    assert r.status_code == 200, r.text
    charged = r.json()["credits_charged"]
    assert 0 < charged <= 25  # trial rate 25% of 25 = 7
    assert balance(h) == before - charged
    r2 = client.post("/tools/action/charge", headers=h,
                     json={"kind": "home_planet_create", "ref": "Moonberry Meadows",
                           "idempotency_key": key})
    assert r2.status_code == 200 and balance(h) == before - charged
    bad = client.post("/tools/action/charge", headers=h,
                      json={"kind": "free_everything_please", "ref": "x",
                            "idempotency_key": f"k-{uuid.uuid4().hex}"})
    assert bad.status_code == 422 and balance(h) == before - charged
    # Forged bearer is denied (bare anon resolves to the dev-only demo
    # user under ENV=dev; demo/header auth is impossible in prod —
    # auth.demo_signin_enabled + core.security explicit-local-dev gate).
    forged = client.post("/tools/action/charge",
                         headers={"Authorization": "Bearer forged.token.value"},
                         json={"kind": "home_planet_create", "ref": "x",
                               "idempotency_key": f"k-{uuid.uuid4().hex}"})
    assert forged.status_code in (401, 403), forged.text


def test_only_owner_email_is_owner_and_costs_zero():
    owner = SimpleNamespace(role="owner", email=plans.OWNER_EMAIL)
    impostor = SimpleNamespace(role="user", email="not-james@example.com")
    assert plans.is_owner(owner)
    assert not plans.is_owner(impostor)
    # cost_for short-circuits owner to 0 before any tier lookup.
    assert cost_for(None, owner, "home_planet_create") == 0
    assert cost_for(None, owner, "ship_mythic") == 0
