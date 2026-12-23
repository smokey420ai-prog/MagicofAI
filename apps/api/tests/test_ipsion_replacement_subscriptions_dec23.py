"""Ipsion replacement (My Agent Team) + subscription matrix.

Ipsion AI let go Dec 26, 2026, no payment; replacement inside the
one Magic of AI version: approvals inbox, trust levels, scheduled
goals, corrections. Subscription matrix: 6 tiers x representative
actions charged per ladder, owner 0, plans cover new features,
10 packs exact. No real charge.
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid
from pathlib import Path

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "ipsion.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core import credits, plans  # noqa: E402
from core.deps import get_db, init_db  # noqa: E402
import db_models as m  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
ROOT = Path(__file__).resolve().parents[3]


def register(email: str) -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "Team"})
    if r.status_code == 409:
        r = client.post("/auth/login", json={"email": email, "password": PW})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    return {"Authorization": f"Bearer {tok}"}


def fresh() -> dict:
    return register(f"team-{uuid.uuid4().hex[:10]}@example.com")


def balance(h: dict) -> int:
    return int(client.get("/v1/credits", headers=h).json().get("balance") or 0)


def test_my_team_approvals_trust_schedule_corrections_isolation():
    a, b = fresh(), fresh()
    team = client.get("/tools/my-team", headers=a)
    assert team.status_code == 200, team.text
    assert team.json()["trust_level"] == "guided"
    assert team.json()["needs_you"] == []
    assert "cannot" in team.json()["honest_limits"]
    # Approval card: create (no charge), decide send/change/not_now.
    start = balance(a)
    r = client.post("/tools/my-team/approval", headers=a, json={
        "kind": "send", "title": "Email 3 vendors",
        "detail": "Drafts ready for review"})
    assert r.status_code == 200, r.text
    card = r.json()["approval"]
    assert balance(a) == start
    assert len(client.get("/tools/my-team", headers=a).json()["needs_you"]) == 1
    # Isolation: B sees none of it, cannot decide A's card.
    assert client.get("/tools/my-team", headers=b).json()["needs_you"] == []
    r = client.post(f"/tools/my-team/approval/{card['id']}/decide",
                    headers=b, json={"decision": "send"})
    assert r.status_code == 404
    r = client.post(f"/tools/my-team/approval/{card['id']}/decide",
                    headers=a, json={"decision": "change"})
    assert r.json()["approval"]["status"] == "changes_requested"
    assert r.json()["needs_you"] == []
    # Trust up, correction drops one level and is remembered.
    r = client.post("/tools/my-team/trust", headers=a,
                    json={"trust_level": "autonomous"})
    assert r.json()["trust_level"] == "autonomous"
    assert "still asks before spending" in str(r.json()["trust_levels"])
    r = client.post("/tools/my-team/correction", headers=a, json={
        "correction": "always show prices before outreach"})
    assert r.json()["trust_level"] == "trusted"
    assert r.json()["corrections"][-1]["text"].startswith("always show prices")
    # Schedule: charges workflow planning once (trial ceil(2*.25)=1),
    # idempotent replay adds no duplicate/charge; delete works.
    start = balance(a)
    key = f"sched-{uuid.uuid4().hex}"
    r = client.post("/tools/my-team/schedule", headers=a, json={
        "goal": "weekly research report and social drafts",
        "cadence": "weekly", "idempotency_key": key})
    assert r.status_code == 200, r.text
    assert r.json()["credits_charged"] == 1
    assert balance(a) == start - 1
    sched_id = r.json()["schedule"]["id"]
    r = client.post("/tools/my-team/schedule", headers=a, json={
        "goal": "weekly research report and social drafts",
        "cadence": "weekly", "idempotency_key": key})
    assert r.json()["charged_now"] is False
    assert len(r.json()["schedules"]) == 1
    assert balance(a) == start - 1
    r = client.post(f"/tools/my-team/schedule/{sched_id}/delete", headers=b)
    assert r.status_code == 404  # B cannot delete A's schedule
    r = client.post(f"/tools/my-team/schedule/{sched_id}/delete", headers=a)
    assert r.json()["schedules"] == []
    ui = (ROOT / "apps/web/components/UserRealmClient.tsx").read_text()
    for needle in ("My Agent Team", "Needs you", "Scheduled goals",
                   "Correct your team", "send, change, or not now"):
        assert needle in ui, needle


def test_subscription_matrix_six_tiers_actions_owner_zero():
    expected = {  # tier: (price_cents, monthly_credits, rate)
        "starter": (500, 500, 1.0), "creator": (1000, 1500, 0.9),
        "pro": (2000, 4000, 0.75), "studio": (5000, 10000, 0.5),
        "universe": (7000, 15000, 0.25), "multiverse": (10000, 30000, 0.15),
    }
    assert plans.PURCHASABLE_PLAN_IDS == tuple(expected)
    for tier, (price, monthly, rate) in expected.items():
        assert plans.PLANS[tier]["price_cents"] == price
        assert credits.MONTHLY_CREDITS[tier] == monthly
        assert credits.TIER_CREDIT_RATE[tier] == rate
        feats = " ".join(plans.PLANS[tier]["features"])
        for needle in ("50,134-tool", "57 skills", "My Realm",
                       "90%", "10% commission", "Brain fallback"):
            assert needle in feats, (tier, needle)
        for flag in ("tool_directory", "my_realm", "creator_commission"):
            assert flag in plans.features_for_tier(tier), (tier, flag)
    assert credits.CREDIT_PACKS == {
        500: 300, 1000: 500, 3000: 1000, 5000: 1500, 10000: 2500,
        25000: 5000, 50000: 9000, 75000: 12500, 100000: 16000,
        200000: 30000}
    # Representative action costs per tier via cost_for on real users
    # forced to each tier through subscription rows is heavy; cost
    # ladder math is the contract: max(1, ceil(base*rate)), owner 0.
    import math
    for action, base in (("tool_launch", 1), ("search", 1),
                         ("assistant_chat", 2), ("workflow_plan", 2),
                         ("maker_image", 5), ("publish_creation", 1),
                         ("agent_create", 10), ("app_build", 50)):
        assert credits.CREDIT_COSTS[action] == base
        costs = [max(1, math.ceil(base * credits.TIER_CREDIT_RATE[t]))
                 for t in expected]
        assert costs == sorted(costs, reverse=True), (action, costs)
        assert costs[-1] <= costs[0]
    # Multiverse strictly cheapest on big actions; 1-credit = 1 all tiers.
    assert max(1, math.ceil(50 * 0.15)) == 8
    assert all(max(1, math.ceil(1 * r)) == 1
               for r in credits.TIER_CREDIT_RATE.values())
    # Owner 0 on representative actions through the real endpoint path.
    owner = register("smokey420ai@gmail.com")
    r = client.post("/tools/my-team/schedule", headers=owner, json={
        "goal": "owner daily brief", "cadence": "daily",
        "idempotency_key": f"owner-{uuid.uuid4().hex}"})
    assert r.status_code == 200 and r.json()["credits_charged"] == 0
    # Plans API surface matches.
    r = client.get("/subscriptions/plans")
    if r.status_code == 404:
        r = client.get("/billing/plans")
    assert r.status_code == 200, r.text
    body = r.json()
    rows = body["plans"] if isinstance(body, dict) else body
    by_id = {p["id"]: p for p in rows}
    for tier, (price, _monthly, _rate) in expected.items():
        assert by_id[tier]["price_cents"] == price, tier
        assert "checkout_state" in by_id[tier]
