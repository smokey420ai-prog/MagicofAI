"""Universe $70 + Multiverse $100 tiers (Dec 21/23, 2026).

Subscriptions are $5 Starter / $10 Creator / $20 Pro / $50 Studio /
$70 Universe (all features) / $100 Multiverse (all features + most
credits/lowest costs/highest caps), 7-day trial = Universe kept,
owner free forever with everything. Owner-only internals stay
owner-only on every paid plan, Universe included.

Checkout uses the STRIPE_PRICE_UNIVERSE env slot: with no price ID
configured, price lookup refuses honestly (no fake session/charge);
with one set, it resolves to exactly that ID. No real Stripe call
and no charge is made by these tests (mock checkout only).

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_universe_tier.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "universe-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core import credits, plans, stripe_client  # noqa: E402
from core.config import settings  # noqa: E402
from core.deps import init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
OWNER_EMAIL = "smokey420ai@gmail.com"


def register(email: str) -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "Uni"})
    if r.status_code == 409:  # owner already registered by another test file
        r = client.post("/auth/login", json={"email": email, "password": PW})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    return {"Authorization": f"Bearer {tok}"}


def fresh_user() -> dict:
    return register(f"universe-{uuid.uuid4().hex[:10]}@example.com")


def activate(headers: dict, plan: str) -> None:
    r = client.post("/subscriptions/checkout", json={"plan": plan},
                    headers=headers)
    assert r.status_code == 200, r.text
    session_id = r.json()["session_id"]
    assert session_id.startswith("cs_mock_"), r.json()  # never a real charge
    r = client.post("/subscriptions/webhook", json={
        "type": "checkout.session.completed",
        "data": {"session_id": session_id, "plan": plan}})
    assert r.status_code == 200 and r.json()["handled"] is True, r.text


def test_universe_plan_definition_and_pricing_ladder():
    assert plans.PURCHASABLE_PLAN_IDS == (
        "starter", "creator", "pro", "studio", "universe", "multiverse")
    prices = {pid: plans.PLANS[pid]["price_cents"]
              for pid in plans.PURCHASABLE_PLAN_IDS}
    assert prices == {"starter": 500, "creator": 1000, "pro": 2000,
                      "studio": 5000, "universe": 7000, "multiverse": 10000}
    assert plans.PLANS["universe"]["name"] == "Universe"
    assert plans.PLANS["universe"]["trial_days"] == 7  # trial kept
    assert plans.TRIAL_DAYS == 7
    out = plans.plan_out("universe")
    assert out["price_cents"] == 7000 and out["purchasable"] is True
    assert out["credits"]["monthly"] == 15000
    assert out["credits"]["trial"] == 15000  # trial credits unchanged
    ids = [t["id"] for t in plans.TIER_DEFINITIONS]
    assert ids == ["free", "trial", "locked", "starter", "creator", "pro",
                   "studio", "universe", "multiverse", "owner"], ids


def test_universe_credits_and_caps_above_studio():
    assert credits.MONTHLY_CREDITS == {
        "free": 0, "starter": 500, "creator": 1500, "pro": 4000,
        "studio": 10000, "universe": 15000, "multiverse": 30000,
        "trial": 15000}
    for key, studio_cap in plans.LIMITS["studio"].items():
        if key == "agent_runs_per_day":
            # Owner-only workforce: 0 on every non-owner tier (Dec 21, 2026).
            assert studio_cap == 0 and plans.LIMITS["universe"][key] == 0
            continue
        universe_cap = plans.LIMITS["universe"][key]
        if studio_cap is None:
            assert universe_cap is None, key
        else:
            assert universe_cap > studio_cap, (key, studio_cap, universe_cap)


def test_universe_is_everything_except_owner_only():
    # Every non-owner, non-Multiverse-only feature flag is included...
    assert plans.UNIVERSE_FEATURES >= plans.STUDIO_FEATURES
    assert plans.UNIVERSE_FEATURES >= plans.CREATOR_FEATURES
    assert plans.UNIVERSE_FEATURES >= plans.STARTER_FEATURES
    assert plans.UNIVERSE_FEATURES >= plans.FREE_FEATURES
    assert set(plans.ALL_FEATURES) - plans.OWNER_ONLY_FEATURES \
        - plans.MULTIVERSE_ONLY_FEATURES <= plans.UNIVERSE_FEATURES
    assert plans.MULTIVERSE_FEATURES > plans.UNIVERSE_FEATURES
    assert not (plans.MULTIVERSE_FEATURES & plans.OWNER_ONLY_FEATURES)
    # ...and owner-only internals are NOT sold at any price.
    assert not (plans.UNIVERSE_FEATURES & plans.OWNER_ONLY_FEATURES)
    assert plans.OWNER_FEATURES == \
        plans.MULTIVERSE_FEATURES | plans.OWNER_ONLY_FEATURES


def test_universe_checkout_entitlements_and_credit_grant():
    h = fresh_user()
    activate(h, "universe")
    me = client.get("/subscriptions/me", headers=h).json()
    assert me["tier"] == "universe" and me["plan"] == "universe", me
    ent = client.get("/subscriptions/entitlements", headers=h).json()
    assert ent["tier"] == "universe" and ent["tier_name"] == "Universe", ent
    assert ent["purchasable_tiers"] == [
        "starter", "creator", "pro", "studio", "universe", "multiverse"]
    assert ent["limits"] == {k: v for k, v in plans.limits_for_tier("universe").items() if k != "agent_runs_per_day"}
    # Feature map: Universe = all features except owner-only internals
    # and Multiverse-only priority markers.
    for name, allowed in ent["features"].items():
        assert allowed is (name in plans.UNIVERSE_FEATURES), name
    # 15,000 monthly credits granted (trial grant may also be present).
    assert ent["credits"]["monthly_allowance"] == 15000, ent["credits"]
    assert ent["credits"]["unlimited"] is False
    status = client.get("/v1/credits", headers=h).json()
    grants = [row for row in status["history"]
              if row["kind"] == "subscription_grant"]
    assert any(row["amount"] == 15000 for row in grants), status


def test_universe_plans_endpoint_and_billing():
    for path in ("/subscriptions/plans", "/billing/plans"):
        r = client.get(path)
        assert r.status_code == 200, r.text
        by_id = {p["id"]: p for p in r.json()}
        assert set(by_id) == {"starter", "creator", "pro", "studio",
                              "universe", "multiverse"}, by_id
        assert by_id["multiverse"]["price_cents"] == 10000
        assert by_id["multiverse"]["credits"]["monthly"] == 30000
        assert by_id["universe"]["price_cents"] == 7000
        assert by_id["universe"]["credits"]["monthly"] == 15000
        assert by_id["universe"]["trial_days"] == 7


def test_stripe_price_universe_env_slot():
    old = settings.STRIPE_PRICE_UNIVERSE
    try:
        # Unset: honest refusal naming the env slot, never a fake price.
        settings.STRIPE_PRICE_UNIVERSE = ""
        try:
            stripe_client.price_id_for("universe")
            raise AssertionError("expected StripeNotConfigured")
        except stripe_client.StripeNotConfigured as exc:
            assert "STRIPE_PRICE_UNIVERSE" in str(exc), exc
            assert "$70" in str(exc), exc
        # Set: resolves to exactly the configured ID (no network call).
        settings.STRIPE_PRICE_UNIVERSE = "price_test_universe_slot"
        assert stripe_client.price_id_for("universe") == \
            "price_test_universe_slot"
    finally:
        settings.STRIPE_PRICE_UNIVERSE = old


def test_owner_free_forever_never_checks_out_for_universe():
    h = register(OWNER_EMAIL)
    r = client.post("/subscriptions/checkout", json={"plan": "universe"},
                    headers=h)
    assert r.status_code == 400, r.text
    ent = client.get("/subscriptions/entitlements", headers=h).json()
    assert ent["tier"] == "owner", ent
    assert all(ent["features"].values()), ent["features"]
    assert ent["credits"]["unlimited"] is True


def test_trial_unchanged_full_creator_seven_days():
    h = fresh_user()
    ent = client.get("/subscriptions/entitlements", headers=h).json()
    assert ent["tier"] == "trial" and ent["trial_days"] == 7, ent
    assert ent["credits"]["monthly_allowance"] == 15000, ent["credits"]


def test_tier_ladder_more_money_more_you_get():
    """Dec 21, 2026: designs/features/skills split by tier; each tier
    keeps everything below it; $70 = all features, $100 Multiverse = all features + most credits/lowest costs/highest caps."""
    ladder = plans.TIER_LADDER
    order = ["starter", "creator", "pro", "studio", "universe", "multiverse"]
    assert [ladder[t]["rank"] for t in order] == [1, 2, 3, 4, 5, 6]
    for tier in order:
        assert ladder[tier]["designs"] and ladder[tier]["features"] \
            and ladder[tier]["skills"], tier
    assert "EVERY" in ladder["universe"]["designs"]
    assert "ALL features" in ladder["universe"]["features"]
    assert "30,000" in ladder["multiverse"]["features"] or "most credits" in ladder["multiverse"]["features"].lower()
    assert "EVERY" in ladder["universe"]["skills"]
    # Feature sets strictly grow with price (more money, more you get).
    sets = [plans.features_for_tier(t) for t in order]
    for lower, higher in zip(sets, sets[1:]):
        assert lower < higher
    # Design/skill pack flags unlock exactly at their tier and above.
    packs = [("designs_core", "skills_core", "starter"),
             ("designs_creator", "skills_creator", "creator"),
             ("designs_pro", "skills_pro", "pro"),
             ("designs_studio", "skills_studio", "studio"),
             ("designs_universe", "skills_universe", "universe"),
             ("designs_multiverse", "skills_multiverse", "multiverse")]
    for designs_flag, skills_flag, unlock_tier in packs:
        for tier in order:
            unlocked = order.index(tier) >= order.index(unlock_tier)
            assert (designs_flag in plans.features_for_tier(tier)) is unlocked, \
                (designs_flag, tier)
            assert (skills_flag in plans.features_for_tier(tier)) is unlocked, \
                (skills_flag, tier)
    # Caps + credits also strictly grow up the ladder.
    credit_ladder = [credits.MONTHLY_CREDITS[t] for t in order]
    assert credit_ladder == sorted(credit_ladder) \
        and len(set(credit_ladder)) == len(order)
    # Ladder is exposed on the plans API for the pricing UI.
    r = client.get("/subscriptions/plans")
    by_id = {p["id"]: p for p in r.json()}
    for tier in order:
        assert by_id[tier]["ladder"]["rank"] == ladder[tier]["rank"]
        assert by_id[tier]["ladder"]["designs"] == ladder[tier]["designs"]


def test_public_plans_never_advertise_owner_workforce():
    # Dec 21, 2026 pricing catch: workforce is owner-only/invisible;
    # user Agent Maker + Assistant Maker caps show on every tier.
    import json as _json
    caps = {"starter": 3, "creator": 20, "pro": 50, "studio": 200, "universe": 500}
    for pid, cap in caps.items():
        out = plans.plan_out(pid)
        txt = _json.dumps(out).lower()
        assert "workforce" not in txt, pid
        assert "agent maker" in txt and "assistant maker" in txt, pid
        assert plans.LIMITS[pid]["member_agents_limit"] == cap
        assert plans.LIMITS[pid]["member_assistants_limit"] == cap
        assert plans.LIMITS[pid]["agent_runs_per_day"] == 0
    assert "agent_workforce" in plans.OWNER_ONLY_FEATURES
    assert "agent_runs_basic" in plans.OWNER_ONLY_FEATURES
