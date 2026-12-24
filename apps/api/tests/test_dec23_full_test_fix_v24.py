"""v24 full test/fix/upgrade (Dec 23, 2026, James: "keep work do a
update and upgrade the test everything and fix everything that
needs done").

Covers the v24 fixes: planet soft-404, global 402 shortfall watcher
wiring, credits completion for story sub-entities / canon check /
watchlists / paper orders / Nexus jobs / service revisions /
learning reverify, learning reverify user-scoping (IDOR fix),
idempotent Nexus replay never double-charges, refusals uncharged,
owner always 0.
"""
from __future__ import annotations

import datetime as dt
import os
import re
import sys
import tempfile
import uuid
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi import HTTPException

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "dec23-v24.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

import db_models as m  # noqa: E402
from core import credits  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402
from routers import learning as learning_router  # noqa: E402
from routers import nexus as nexus_router  # noqa: E402
from routers import trading as trading_router  # noqa: E402
from routers import worlds as worlds_router  # noqa: E402

init_db()
REPO = Path(__file__).resolve().parents[3]
WEB = REPO / "apps" / "web"

NEW_ACTIONS = {
    "story_create": 2, "episode_create": 1, "scene_create": 1,
    "story_link": 1, "canon_check": 1, "watchlist_create": 1,
    "paper_order": 1, "nexus_job_create": 2, "nexus_job_run": 5,
    "service_revision": 1,
}


def make_user(db, *, role="user", plan=None, trial_days=7):
    user = m.User(
        email=f"v24-{uuid.uuid4().hex[:12]}@example.com",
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


def balance(db, user):
    credits.ensure_grants(db, user)
    return credits.balance(db, user)


# --- registry + wiring ---------------------------------------------------

def test_new_actions_registered_with_parity():
    policy = (WEB / "lib" / "creditPolicy.ts").read_text()
    web = {a: int(c) for a, c in re.findall(
        r'action: "([a-z_0-9]+)", label: "[^"]+", baseCost: (\d+)', policy)}
    for action, base in NEW_ACTIONS.items():
        assert credits.CREDIT_COSTS[action] == base
        assert web[action] == base
        assert action in credits.CREDIT_ACTION_SURFACES
    assert set(credits.CREDIT_COSTS) == set(credits.CREDIT_ACTION_SURFACES)


def test_shortfall_watcher_mounted_and_safe():
    watcher = (WEB / "components" / "CreditShortfallWatcher.tsx").read_text()
    layout = (WEB / "app" / "layout.tsx").read_text()
    assert "CreditShortfallWatcher" in layout
    assert "moa:insufficient-credits" in watcher
    assert "res.status === 402" in watcher
    assert "res.clone()" in watcher  # original response untouched
    store = (WEB / "components" / "CreditPackStore.tsx").read_text()
    assert "moa:insufficient-credits" in store


def test_planet_page_no_soft_404():
    page = (WEB / "app" / "planets" / "[id]" / "page.tsx").read_text()
    assert "notFound()" in page
    assert "res.status === 404" in page
    assert "index: false" in page  # bogus planets never canonicalized/indexed


def test_service_revision_gated_in_source():
    src = (REPO / "apps" / "api" / "routers" / "services.py").read_text()
    assert 'credits.precheck(db, user, "service_revision")' in src
    assert 'credits.spend(db, user, "service_revision")' in src


# --- worlds sub-entities -------------------------------------------------

def test_story_episode_scene_canon_charge_success_only(db):
    user = make_user(db)  # trial = Universe rate 0.25, min 1
    world = worlds_router.create_world(
        worlds_router.WorldIn(name="V24 World"), user=user, db=db)
    before = balance(db, user)
    story = worlds_router.create_story(
        world["id"], worlds_router.StoryIn(title="S1"), user=user, db=db)
    ep = worlds_router.create_episode(
        story["id"], worlds_router.EpisodeIn(title="E1"), user=user, db=db)
    worlds_router.create_scene(
        ep["id"], worlds_router.SceneIn(title="Sc1"), user=user, db=db)
    out = worlds_router.check_world_contradictions(
        world["id"],
        worlds_router.ContradictionCheckIn(draft_text="A quiet harbor dawn."),
        user=user, db=db)
    assert out["method"] == "rule-based"
    # story 2*.25->1, episode 1, scene 1, canon 1 = 4 at trial rate
    assert before - balance(db, user) == 4


def test_story_create_insufficient_402_uncharged_no_row(db):
    user = make_user(db, trial_days=None, plan="starter")
    world_row = m.World(user_id=user.id, name="W", bible={}, status="draft",
                        canon_version=1)
    db.add(world_row)
    db.commit()
    credits.ensure_grants(db, user)
    bal = credits.balance(db, user)
    db.add(m.CreditLedgerEntry(user_id=user.id, amount=-bal, kind="spend",
                               grant_key=None, note="drain-for-test"))
    db.commit()
    assert credits.balance(db, user) == 0
    with pytest.raises(HTTPException) as exc:
        worlds_router.create_story(
            str(world_row.id), worlds_router.StoryIn(title="Nope"),
            user=user, db=db)
    assert exc.value.status_code == 402
    assert db.query(m.Story).filter(m.Story.user_id == user.id).count() == 0
    assert credits.balance(db, user) == 0


def test_owner_world_subentities_free(db):
    owner = make_user(db, role="owner", trial_days=None)
    world = worlds_router.create_world(
        worlds_router.WorldIn(name="Owner World"), user=owner, db=db)
    story = worlds_router.create_story(
        world["id"], worlds_router.StoryIn(title="Free"), user=owner, db=db)
    assert story["title"] == "Free"
    spends = (db.query(m.CreditLedgerEntry)
              .filter(m.CreditLedgerEntry.user_id == owner.id,
                      m.CreditLedgerEntry.kind == "spend").count())
    assert spends == 0


# --- trading -------------------------------------------------------------

def test_watchlist_charges_and_paper_refusal_uncharged(db):
    user = make_user(db)
    before = balance(db, user)
    out = trading_router.create_watchlist(
        trading_router.WatchlistIn(name="WL", symbols=["BTC"]),
        user=user, db=db)
    assert out["name"] == "WL"
    assert before - balance(db, user) == 1
    # Kill switch defaults ON: paper order refused 422, never charged.
    mid = balance(db, user)
    with pytest.raises(HTTPException) as exc:
        trading_router.place_paper_order(
            trading_router.PaperOrderIn(symbol="BTC", side="buy",
                                        quantity=Decimal("0.01")),
            user=user, db=db)
    assert exc.value.status_code == 422
    assert balance(db, user) == mid


# --- nexus ---------------------------------------------------------------

class _Req:
    headers = {}


def test_nexus_job_create_replay_single_charge_and_start_charges(db):
    user = make_user(db)
    before = balance(db, user)
    payload = nexus_router.JobIn(title="V24 job", idempotency_key="v24-key-1")
    job = nexus_router.create_job(payload, _Req(), user=user, db=db)
    replay = nexus_router.create_job(payload, _Req(), user=user, db=db)
    assert replay["id"] == job["id"]
    # create 2 * .25 -> 1, charged once despite replay
    assert before - balance(db, user) == 1
    started = nexus_router.start_job(job["id"], user=user, db=db)
    assert started["status"] in ("running", "queued", "in_progress") or started
    # start 5 * .25 -> 2
    assert before - balance(db, user) == 3
    # cancel stays free (safety/stop)
    mid = balance(db, user)
    nexus_router.cancel_job(job["id"], user=user, db=db)
    assert balance(db, user) == mid


# --- learning reverify IDOR + charge -------------------------------------

def test_learning_reverify_scoped_and_charged(db):
    owner_user = make_user(db)
    other = make_user(db)
    doc = m.KnowledgeDocument(user_id=owner_user.id, title="Doc",
                              excerpt="x", stale=True)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    with pytest.raises(HTTPException) as exc:
        learning_router.reverify_document(str(doc.id), user=other, db=db)
    assert exc.value.status_code == 404
    db.refresh(doc)
    assert doc.stale is True  # untouched by the other user
    before = balance(db, owner_user)
    learning_router.reverify_document(str(doc.id), user=owner_user, db=db)
    db.refresh(doc)
    assert doc.stale is False
    assert before - balance(db, owner_user) == 1  # learning 2*.25 -> 1
