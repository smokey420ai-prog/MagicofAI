"""v23 credits-everywhere + Credit Pack Store on every world
(Dec 23, 2026, James: "make sure everything's cost credits and
there are credits pack stores on every world so users can buy
credits on every world").

Covers: action-registry parity web/API, exact ten packs, store
wiring coverage (planet template = all 200,153 + James additions,
flagships, home galaxy, My Realm, world listings), return-to-world
checkout URL safety, owner 0, locked cannot spend/buy, insufficient
402 uncharged, idempotent spend, packs never raise allowance,
no-refund/tax copy, newly-charged creation actions.
"""
from __future__ import annotations

import datetime as dt
import os
import re
import sys
import tempfile
import uuid
from pathlib import Path

import pytest
from fastapi import HTTPException

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "dec23-v23.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

import db_models as m  # noqa: E402
from core import credits, planet_access, plans  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402
from routers import credits as credits_router  # noqa: E402

init_db()
REPO = Path(__file__).resolve().parents[3]
WEB = REPO / "apps" / "web"


def make_user(db, *, plan=None, trial_days=None, email=None):
    user = m.User(
        email=email or f"v23-{uuid.uuid4().hex[:12]}@example.com",
        role="user",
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


# --- packs + registry ---------------------------------------------------

def test_exact_ten_packs():
    assert credits.CREDIT_PACKS == {
        500: 300, 1000: 500, 3000: 1000, 5000: 1500, 10000: 2500,
        25000: 5000, 50000: 9000, 75000: 12500, 100000: 16000,
        200000: 30000}
    tiers = (WEB / "lib" / "tiers.ts").read_text()
    for amount, price in [(500, 3), (1000, 5), (3000, 10), (5000, 15),
                          (10000, 25), (25000, 50), (50000, 90),
                          (75000, 125), (100000, 160), (200000, 300)]:
        assert f"credits: {amount}, price: {price}" in tiers


def test_registry_parity_web_api():
    policy = (WEB / "lib" / "creditPolicy.ts").read_text()
    web = {a: int(c) for a, c in re.findall(
        r'action: "([a-z_0-9]+)", label: "[^"]+", baseCost: (\d+)', policy)}
    assert web, "web registry parsed empty"
    for action, base in web.items():
        assert credits.CREDIT_COSTS[action] == base, action
        assert action in credits.CREDIT_ACTION_SURFACES, action
    # Every server cost is registered with a surface (no orphan costs).
    assert set(credits.CREDIT_COSTS) == set(credits.CREDIT_ACTION_SURFACES)
    # Newly gated actions exist with honest base costs.
    assert credits.CREDIT_COSTS["memory_ingest"] == 1
    assert credits.CREDIT_COSTS["world"] == 10
    assert credits.CREDIT_COSTS["publish_creation"] == 1


def test_free_exceptions_are_only_essentials():
    joined = " ".join(credits.CREDIT_FREE_EXCEPTIONS).lower()
    for needle in ("sign in", "pricing", "balance", "checkout",
                   "support", "report, block", "exporting or deleting",
                   "previews before entering", "ambient citizen",
                   "presence"):
        assert needle in joined
    # No generation/creation action hides in the free list.
    for banned in ("generate", "quest", "mini-game", "publish a",
                   "create a planet", "search with sources"):
        assert banned not in joined


# --- store coverage ------------------------------------------------------

def test_store_on_every_world_template_and_flagships():
    detail = (WEB / "components" / "PlanetDetailClient.tsx").read_text()
    assert "CreditPackStore" in detail
    assert "returnTo={`/planets/${planet.id}`}" in detail
    worlds = {
        "magic-pot-world": "/magic-pot-world",
        "team-magic-avenge": "/team-magic-avenge",
        "magic-royale": "/magic-royale",
        "starwire": "/starwire",
        "search-planet": "/search-planet",
        "starquest": "/starquest",
        "scene-worlds": "/scene-worlds",
        "movie-planets": "/movie-planets",
        "tv-worlds": "/tv-worlds",
        "worlds": "/worlds",
        "my-galaxy": "/my-galaxy",
        "my-realm": "/my-realm",
        "haven": "/haven",
        "orbit-life": "/orbit-life",
        "ship-ai": "/ship-ai",
        "multiverse": "/multiverse",
        "studios": "/studios",
    }
    for slug, ret in worlds.items():
        page = (WEB / "app" / "(user)" / slug / "page.tsx").read_text()
        if slug == "magic-royale":
            # v41 payload trim: store lives in the lazy inner panel.
            page += (WEB / "components" / "RoyalePanelsInner.tsx").read_text()
        assert "CreditPackStore" in page, slug
        assert f'returnTo="{ret}"' in page, slug
    store = ((WEB / "components" / "CreditPackStore.tsx").read_text()
             + (WEB / "lib" / "creditPolicy.ts").read_text())
    for needle in ("Credit Pack Store", "all sales final",
                   "never raise your planet allowance",
                   "verified Stripe payment", "exclude tax",
                   "Renew subscription first", "unlimited, free forever",
                   "min-h-[44px]", "aria-expanded", "shortfall",
                   "duplicate-click guard", "idempotencyKeyFor"):
        assert needle.lower() in " ".join(store.lower().split()), needle


def test_newly_charged_creation_actions_wired():
    checks = {
        "worlds.py": 'credits.spend(db, user, "world")',
        "learning.py": 'credits.spend(db, user, "learning")',
        "rag.py": 'credits.spend(db, user, "memory_ingest")',
        "planning.py": 'credits.spend(db, user, "workflow_plan")',
        "feed.py": 'credits.spend(db, user, "publish_creation")',
    }
    for fname, needle in checks.items():
        src = (REPO / "apps" / "api" / "routers" / fname).read_text()
        assert needle in src, fname
        assert "credits.precheck" in src, fname


# --- return-to-world safety ----------------------------------------------

def test_safe_return_path():
    ok = credits_router._safe_return_path
    assert ok("/planets/movie-1") == "/planets/movie-1"
    assert ok("/planets/james-abc_123") == "/planets/james-abc_123"
    assert ok("/starwire") == "/starwire"
    for bad in ("https://evil.example/x", "//evil.example/x",
                "/\\evil", "javascript:alert(1)", "/planets/movie 1",
                "/planets/<script>", "", None, "planets/movie-1",
                "/planets/movie-1?x=1", "/%0a/evil"):
        assert ok(bad) is None, bad
    success, cancel = credits_router._return_urls("/planets/game-42")
    assert success.endswith("/planets/game-42?credits=bought")
    assert cancel.endswith("/planets/game-42?credits=canceled")
    assert "evil" not in credits_router._return_urls("//evil.example")[0]


# --- economy behavior ------------------------------------------------------

def test_owner_zero_everywhere(db):
    owner = make_user(db, email=plans.OWNER_EMAIL)
    for action in credits.CREDIT_COSTS:
        assert credits.cost_for(db, owner, action) == 0
        assert credits.precheck(db, owner, action) == 0
    st = credits.status_for(db, owner)
    assert st["unlimited"] is True and st["balance"] is None
    assert all(r["your_cost"] == 0 for r in st["action_registry"])
    with pytest.raises(HTTPException) as exc:
        credits_router.buy_credits(
            credits_router.BuyIn(credits=500, return_to="/starwire"),
            user=owner, db=db)
    assert exc.value.status_code == 400  # owner never buys


def test_locked_cannot_spend_or_buy(db):
    locked = make_user(db, trial_days=-1)
    assert plans.get_user_tier(db, locked) == "locked"
    with pytest.raises(HTTPException) as exc:
        credits.precheck(db, locked, "quest_play")
    assert exc.value.status_code == 403
    with pytest.raises(HTTPException) as exc:
        credits_router.buy_credits(
            credits_router.BuyIn(credits=500, return_to="/planets/tv-1"),
            user=locked, db=db)
    assert exc.value.status_code == 403
    assert credits.balance(db, locked) == 0  # nothing charged/granted


def test_insufficient_402_uncharged_and_idempotent_spend(db):
    user = make_user(db, plan="starter")  # 500 monthly credits
    credits.ensure_grants(db, user)
    before = credits.balance(db, user)
    assert before == 500
    with pytest.raises(HTTPException) as exc:
        credits.precheck(db, user, "ship_mythic")  # 250 fits; use bigger stack
        # drain below cost then re-check
        credits.spend_idempotent(db, user, "ship_mythic", "v23-drain-1")
        credits.spend_idempotent(db, user, "ship_mythic", "v23-drain-2")
        credits.precheck(db, user, "quest_play")
    assert exc.value.status_code == 402
    assert "Buy a credit pack" in str(exc.value.detail)
    # Idempotent replay never double-charges.
    user2 = make_user(db, plan="starter")
    credits.ensure_grants(db, user2)
    first = credits.spend_idempotent(db, user2, "quest_play", "v23-idem-1")
    second = credits.spend_idempotent(db, user2, "quest_play", "v23-idem-1")
    assert first["charged_now"] is True and second["charged_now"] is False
    assert credits.balance(db, user2) == 500 - first["credits_charged"]


def test_pack_grant_never_raises_allowance(db):
    user = make_user(db, plan="starter")
    before = planet_access.status(db, user)
    assert before["allowance"] == 1000
    assert credits.grant_purchased(db, user.id, 50000, "cs_test_v23") is True
    # Webhook replay is idempotent — no double grant.
    assert credits.grant_purchased(db, user.id, 50000, "cs_test_v23") is False
    after = planet_access.status(db, user)
    assert after["allowance"] == 1000  # packs refill credits only
    assert credits.balance(db, user) >= 50000


def test_status_registry_and_copy(db):
    user = make_user(db, plan="creator")
    st = credits.status_for(db, user)
    assert len(st["packs"]) == 10
    assert len(st["action_registry"]) == len(credits.CREDIT_COSTS)
    assert st["free_exceptions"] == credits.CREDIT_FREE_EXCEPTIONS
    note = st["pack_store_note"].lower()
    for needle in ("every world", "never planet allowance",
                   "verified stripe payment", "exclude tax",
                   "all sales final", "no refunds"):
        assert needle in note
    # Creator pays 90% (min 1): world 10 -> 9, quest 1 -> 1.
    costs = {r["action"]: r["your_cost"] for r in st["action_registry"]}
    assert costs["world"] == 9 and costs["quest_play"] == 1
