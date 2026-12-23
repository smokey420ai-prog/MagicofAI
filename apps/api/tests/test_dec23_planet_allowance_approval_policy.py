"""Dec 23, 2026: planet allowance per tier + approval policy.

Planet allowance = distinct NEW planets per calendar month
(Starter 1,000 / Creator 5,000 / Pro 15,000 / Studio 30,000 /
Universe+trial 45,000 / Multiverse+owner unlimited / locked 0 new,
revisits always allowed), ledgered on AppEvent rows — no migration.

Approval policy: credit-paid user activity is auto (never an owner
inbox item); owner-money spend queues one pending owner_spend item
and does not execute; hard bounds need James explicitly.
"""
from __future__ import annotations

import datetime as dt
import os
import sys
import tempfile
import uuid

import pytest
from fastapi import HTTPException

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "dec23-planet.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

import db_models as m  # noqa: E402
from core import approval_policy, credits, planet_access, plans  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()


def make_user(db, *, plan=None, trial_days=None, role="user"):
    user = m.User(
        email=f"planet-{uuid.uuid4().hex[:12]}@example.com",
        role=role,
        trial_ends_at=(dt.datetime.now(dt.timezone.utc)
                       + dt.timedelta(days=trial_days)
                       if trial_days is not None else None),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    if plan:
        db.add(m.Subscription(user_id=user.id, plan=plan, status="active"))
        db.commit()
    return user


@pytest.fixture()
def db():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


# --- allowance table ---------------------------------------------------

def test_allowance_for_tier_exact():
    assert planet_access.allowance_for_tier("starter") == 1000
    assert planet_access.allowance_for_tier("creator") == 5000
    assert planet_access.allowance_for_tier("pro") == 15000
    assert planet_access.allowance_for_tier("studio") == 30000
    assert planet_access.allowance_for_tier("universe") == 45000
    assert planet_access.allowance_for_tier("trial") == 45000
    assert planet_access.allowance_for_tier("multiverse") is None
    assert planet_access.allowance_for_tier("owner") is None
    assert planet_access.allowance_for_tier("locked") == 0
    assert planet_access.allowance_for_tier("free") == 0


@pytest.mark.parametrize("plan,allowance", [
    ("starter", 1000), ("creator", 5000), ("pro", 15000),
    ("studio", 30000), ("universe", 45000), ("multiverse", None),
])
def test_status_allowance_per_paid_tier(db, plan, allowance):
    user = make_user(db, plan=plan)
    st = planet_access.status(db, user)
    assert st["tier"] == plan
    assert st["allowance"] == allowance
    assert st["unlimited"] is (allowance is None)
    assert st["explored_count"] == 0
    assert st["remaining"] == allowance  # None stays None (unlimited)
    assert st["period"] == dt.datetime.now(dt.timezone.utc).strftime("%Y-%m")
    assert st["reset_date"].endswith("-01")
    assert st["credits"]["monthly_allowance"] == \
        credits.MONTHLY_CREDITS[plan]
    assert st["credits"]["balance"] == credits.MONTHLY_CREDITS[plan]
    assert "roll over" in st["credits"]["rollover_note"]


def test_trial_allowance_is_universe_45000(db):
    user = make_user(db, trial_days=7)
    assert plans.get_user_tier(db, user) == "trial"
    st = planet_access.status(db, user)
    assert st["allowance"] == 45000
    assert st["credits"]["monthly_allowance"] == 15000


def test_owner_unlimited_explore_many_and_credit_cost_zero(db):
    owner = make_user(db, role="owner")
    st = planet_access.status(db, owner)
    assert st["tier"] == "owner" and st["allowance"] is None
    assert st["unlimited"] is True and st["remaining"] is None
    assert st["credits"]["balance"] is None
    assert st["credits"]["monthly_allowance"] is None
    for i in range(60):
        out = planet_access.explore(db, owner, f"owner-planet-{i}")
        assert out["counted"] is True and out["revisit"] is False
    assert planet_access.status(db, owner)["explored_count"] == 60
    for action in ("chat", "maker_image", "studio_job", "tool_launch"):
        assert credits.cost_for(db, owner, action) == 0


def test_owner_gets_all_planets_no_meter_lock_or_charge(db):
    """James Dec 23, 2026: owner gets ALL planets, current + future."""
    owner = make_user(db, role="owner")
    before_balance = credits.balance(db, owner)
    before_ledger = db.query(m.CreditLedgerEntry).filter(
        m.CreditLedgerEntry.user_id == owner.id).count()
    st = planet_access.status(db, owner)
    assert st["all_planets"] is True
    assert st["owner_all_planets"] is True
    assert st["meter_visible"] is False
    assert st["lock_applies"] is False
    assert st["credit_cost"] == 0
    assert st["allowance"] is None and st["remaining"] is None
    # Sample planets across galaxies, incl. ones a lower tier would
    # hit as locked after its monthly allowance, plus a future planet.
    samples = [
        "image-galaxy/sample-planet", "video-galaxy/sample-planet",
        "music-galaxy/sample-planet", "coding-galaxy/sample-planet",
        "companion-galaxy/sample-planet", "future-galaxy/not-yet-built",
    ]
    for planet_id in samples:
        out = planet_access.explore(db, owner, planet_id)
        assert out["owner_all_planets"] is True
        assert out["meter_visible"] is False
        assert out["lock_applies"] is False
        assert out["credit_cost"] == 0
    # Tier gates: present and not-yet-invented future features pass.
    assert plans.has_feature(db, owner, "creator_tools") is True
    assert plans.has_feature(db, owner, "future_planet_feature_xyz") is True
    assert plans.get_user_tier(db, owner) == "owner"
    # Actions charge 0 and write no credit-ledger rows.
    for action in ("tool_launch", "chat", "maker_image", "studio_job",
                   "video", "tv_movie"):
        assert credits.cost_for(db, owner, action) == 0
        assert credits.spend(db, owner, action) == 0
    assert credits.balance(db, owner) == before_balance
    assert db.query(m.CreditLedgerEntry).filter(
        m.CreditLedgerEntry.user_id == owner.id).count() == before_ledger


def test_multiverse_unlimited(db):
    user = make_user(db, plan="multiverse")
    for i in range(10):
        assert planet_access.explore(db, user, f"mv-{i}")["counted"]
    st = planet_access.status(db, user)
    assert st["unlimited"] is True and st["remaining"] is None


# --- counting / revisits / exhaustion ----------------------------------

def test_revisit_never_double_counts_even_from_prior_period(db):
    user = make_user(db, plan="starter")
    first = planet_access.explore(db, user, "kepler-442b")
    assert first["counted"] is True and first["explored_count"] == 1
    again = planet_access.explore(db, user, "kepler-442b")
    assert again["counted"] is False and again["revisit"] is True
    assert again["explored_count"] == 1 and again["remaining"] == 999
    # Explored in a prior calendar month: revisit still free, and it
    # does not consume this month's allowance.
    db.add(m.AppEvent(user_id=user.id, event_type="planet_explored",
                      feature="old-planet",
                      meta={"planet_id": "old-planet",
                            "period": "2020-01", "tier": "starter"}))
    db.commit()
    out = planet_access.explore(db, user, "old-planet")
    assert out["revisit"] is True and out["counted"] is False
    assert out["explored_count"] == 1


def test_exhausted_403_then_upgrade_raises_allowance(db):
    user = make_user(db, plan="starter")
    period = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m")
    db.add_all([
        m.AppEvent(user_id=user.id, event_type="planet_explored",
                   feature=f"seed-{i}",
                   meta={"planet_id": f"seed-{i}", "period": period,
                         "tier": "starter"})
        for i in range(1000)])
    db.commit()
    assert planet_access.status(db, user)["remaining"] == 0
    # Revisit still allowed at the cap.
    assert planet_access.explore(db, user, "seed-0")["revisit"] is True
    with pytest.raises(HTTPException) as exc:
        planet_access.explore(db, user, "one-too-many")
    assert exc.value.status_code == 403
    detail = exc.value.detail
    assert detail["code"] == "planet_allowance_exhausted"
    assert detail["explored"] == 1000 and detail["allowance"] == 1000
    assert detail["reset_date"].endswith("-01")
    assert "Upgrade" in detail["upgrade_hint"]
    # Upgrading the subscription raises the allowance immediately.
    sub = plans.latest_subscription(db, user)
    sub.plan = "creator"
    db.commit()
    st = planet_access.status(db, user)
    assert st["tier"] == "creator" and st["allowance"] == 5000
    assert st["remaining"] == 4000
    out = planet_access.explore(db, user, "one-too-many")
    assert out["counted"] is True and out["remaining"] == 3999


def test_locked_new_planet_blocked_revisit_allowed_balance_kept(db):
    user = make_user(db, trial_days=7)
    planet_access.explore(db, user, "trial-planet")
    assert credits.balance(db, user) == 15000
    user.trial_ends_at = (dt.datetime.now(dt.timezone.utc)
                          - dt.timedelta(days=1))
    db.commit()
    assert plans.get_user_tier(db, user) == "locked"
    st = planet_access.status(db, user)
    assert st["allowance"] == 0 and st["remaining"] == 0
    assert st["credits"]["balance"] == 15000  # kept while locked
    assert planet_access.explore(db, user, "trial-planet")["revisit"]
    with pytest.raises(HTTPException) as exc:
        planet_access.explore(db, user, "brand-new")
    assert exc.value.status_code == 403
    assert exc.value.detail["code"] == "trial_ended"
    assert exc.value.detail["allowance"] == 0


def test_planet_id_validation(db):
    user = make_user(db, plan="starter")
    for bad in ("", "   ", "x" * 201):
        with pytest.raises(HTTPException) as exc:
            planet_access.explore(db, user, bad)
        assert exc.value.status_code == 422
    assert planet_access.explore(db, user, "x" * 200)["counted"] is True


# --- approval policy ----------------------------------------------------

@pytest.mark.parametrize("action", [
    {"kind": "planet_explore", "credit_paid": True},
    {"kind": "studio_job", "title": "User studio render"},
    {"kind": "tool_run", "credit_paid": True},
    {"kind": "character", "title": "Create character"},
    {"kind": "workflow_plan"},
    {"kind": "publish_creation", "title": "Publish my creation"},
    "user explores a new planet with credits",
    {"kind": "credit_pack_purchase",
     "title": "User buys a credit pack"},
])
def test_credit_paid_user_actions_are_auto(action):
    out = approval_policy.classify(action)
    assert out["decision"] == "auto_credit", out


@pytest.mark.parametrize("action", [
    {"kind": "paid_provider",
     "title": "Use paid provider beyond free quota"},
    "top up the provider balance",
    {"title": "Buy a domain for the app"},
    {"title": "Launch ads with a $50 ad spend"},
    {"title": "Infra upgrade: hosting to paid pro plan"},
    {"kind": "payout", "title": "Payout transfer to business account"},
    {"kind": "withdrawal"},
    {"title": "Issue a refund / manual payment to a user"},
    {"title": "Platform subscription purchase for a SaaS service plan"},
    {"kind": "studio_job", "estimated_cost_cents": 2500},
])
def test_owner_spend_actions_need_approval(action):
    out = approval_policy.classify(action)
    assert out["decision"] == "owner_spend_approval", out


@pytest.mark.parametrize("action", [
    {"title": "Rotate the provider API key credential"},
    {"title": "Change the auth code for sign-in"},
    {"title": "Modify billing code for subscriptions"},
    {"title": "Delete user data from the database"},
    {"title": "Post publicly as James announcing the launch"},
    {"title": "Change pricing for the Creator tier"},
    {"kind": "security"},
])
def test_hard_bounds(action):
    out = approval_policy.classify(action)
    assert out["decision"] == "owner_hard_bound", out


def test_auto_action_creates_no_approval_item(db):
    user = make_user(db, plan="creator")
    before = db.query(m.ApprovalItem).count()
    decision = approval_policy.classify(
        {"kind": "planet_explore", "credit_paid": True})
    assert decision["decision"] == "auto_credit"
    planet_access.explore(db, user, "auto-planet")
    assert db.query(m.ApprovalItem).count() == before


def test_queue_owner_spend_creates_exactly_one_pending_not_executed(db):
    title = f"Paid lane {uuid.uuid4().hex[:8]}"
    before = db.query(m.ApprovalItem).filter(
        m.ApprovalItem.title == title).count()
    item_id = approval_policy.queue_owner_spend_approval(
        db, title=title, estimated_cost_cents=25000,
        purpose="Paid provider lane beyond free quota for video",
        context={"provider": "example", "free_alternative":
                 "Queue on the free lane instead."})
    rows = db.query(m.ApprovalItem).filter(
        m.ApprovalItem.title == title).all()
    assert len(rows) == before + 1 == 1
    item = rows[0]
    assert str(item.id) == item_id
    assert item.kind == "owner_spend" and item.status == "pending"
    assert item.risk == "high"  # $250
    assert item.payload["estimated_cost_cents"] == 25000
    assert item.payload["purpose"].startswith("Paid provider")
    assert item.payload["context"] == {"provider": "example"}
    assert item.payload["free_alternative"] == \
        "Queue on the free lane instead."
    assert item.payload["executed"] is False
    assert approval_policy.is_owner_inbox_item(item) is True
    # Small spend = low risk.
    small_id = approval_policy.queue_owner_spend_approval(
        db, title=f"Small {uuid.uuid4().hex[:8]}",
        estimated_cost_cents=300, purpose="Domain renewal")
    small = db.get(m.ApprovalItem, uuid.UUID(small_id))
    assert small.risk == "low" and small.status == "pending"


def test_inbox_filter_spend_and_critical_only():
    for kind in ("owner_spend", "payout", "withdrawal", "refund",
                 "security", "legal", "critical"):
        assert approval_policy.is_owner_inbox_item(
            {"kind": kind, "risk": "low"}) is True, kind
    assert approval_policy.is_owner_inbox_item(
        {"kind": "pricing_change", "risk": "high"}) is True
    assert approval_policy.is_owner_inbox_item(
        {"kind": "data_deletion", "risk": "high"}) is True
    # Routine user activity never lands in the owner inbox, even
    # flagged high risk by some other system.
    for kind in ("planet_explore", "studio_job", "tool_run",
                 "publish_creation", "character", "workflow",
                 "promo_publish", "code_change"):
        assert approval_policy.is_owner_inbox_item(
            {"kind": kind, "risk": "high"}) is False, kind
        assert approval_policy.is_owner_inbox_item(
            {"kind": kind, "risk": "low"}) is False, kind
    assert approval_policy.is_owner_inbox_item(
        {"kind": "pricing_change", "risk": "low"}) is False


# --- endpoints ----------------------------------------------------------

def test_endpoints_allowance_and_explore():
    from fastapi.testclient import TestClient
    import main
    client = TestClient(main.app)
    email = f"planet-ep-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/auth/register", json={
        "email": email, "password": "test-password-123",
        "name": "Planet"})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={
            "email": email, "password": "test-password-123"})
        tok = r.json().get("access_token") or r.json().get("token")
    headers = {"Authorization": f"Bearer {tok}"}

    r = client.get("/tools/planet-allowance", headers=headers)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["tier"] == "trial" and body["allowance"] == 45000
    assert body["explored_count"] == 0 and body["remaining"] == 45000
    assert body["credits"]["balance"] == 15000

    r = client.post("/tools/planet-explore", headers=headers,
                    json={"planet_id": "endpoint-planet"})
    assert r.status_code == 200, r.text
    assert r.json()["counted"] is True
    assert r.json()["revisit"] is False
    assert r.json()["explored_count"] == 1

    r = client.post("/tools/planet-explore", headers=headers,
                    json={"planet_id": "endpoint-planet"})
    assert r.status_code == 200, r.text
    assert r.json()["counted"] is False and r.json()["revisit"] is True
    assert r.json()["explored_count"] == 1

    for bad in ("", "x" * 201):
        r = client.post("/tools/planet-explore", headers=headers,
                        json={"planet_id": bad})
        assert r.status_code == 422, r.text
    # Fresh client: no bearer token and no register cookie.
    r = TestClient(main.app).get("/tools/planet-allowance")
    assert r.status_code in (401, 403)
