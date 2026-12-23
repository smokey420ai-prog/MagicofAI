"""Low-risk bulk approval sweep (Dec 20, 2026 owner direction).

Approve everything pending WITHIN hard bounds: only provably low-risk
items execute; spending/credentials/auth-billing-security-financial/
deletion/public-publishing/pricing/money items stay pending.

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_approvals_bulk.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "approvals-bulk-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
import db_models as m  # noqa: E402
from core import approvals  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
client = TestClient(main.app)
OWNER_EMAIL = "smokey420ai@gmail.com"
PASSWORD = "test-password-123"


def owner_headers() -> dict:
    r = client.post("/auth/login",
                    json={"email": OWNER_EMAIL, "password": PASSWORD})
    if r.status_code != 200:
        r = client.post("/auth/register", json={
            "email": OWNER_EMAIL, "password": PASSWORD, "name": "Test"})
        assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _item(kind, title, risk=None, detail=None, payload=None):
    db = SessionLocal()
    try:
        item = m.ApprovalItem(title=title, kind=kind, status="pending",
                              risk=risk, detail=detail,
                              payload=payload or {}, requested_by="test")
        db.add(item)
        db.commit()
        return str(item.id)
    finally:
        db.close()


def _status(item_id):
    db = SessionLocal()
    try:
        return db.get(m.ApprovalItem, uuid.UUID(item_id)).status
    finally:
        db.close()


def test_seed_queue_classification():
    """The real Dec 20 seed queue: only the Nova timeline idea is
    bulk-eligible. Cycle 4/5 signups (keys = credentials) and every
    medium/high hard-bound seed stay pending."""
    owner_headers()
    db = SessionLocal()
    try:
        owner = db.query(m.User).filter(m.User.email == OWNER_EMAIL).first()
        approvals.ensure_seed_approvals(db, owner)
        result = approvals.approve_low_risk_pending(db, owner, dry_run=True)
    finally:
        db.close()
    approved_titles = [a["title"] for a in result["approved"]
                       if a["title"] in
                       {s["title"] for s in approvals.APPROVAL_SEED_QUEUE}]
    # Combined suites share one DB: an earlier bulk sweep may already
    # have approved the Nova seed, in which case dry-run lists none.
    assert approved_titles in (
        ["Nova: GOD AI Project Timeline + Continuity Guardian + Runtime Director"],
        [])
    pending_titles = {a["title"] for a in result["still_pending"]}
    for seed in approvals.APPROVAL_SEED_QUEUE:
        if seed["title"] not in approved_titles and not (
                seed["title"].startswith("Nova: GOD AI")):
            assert seed["title"] in pending_titles, seed["title"]


def test_bulk_approves_only_low_risk_and_leaves_hard_bounds_pending():
    headers = owner_headers()
    tag = uuid.uuid4().hex[:6]
    low_idea = _item("idea", f"Galaxy wallpaper pack {tag}", risk="low",
                     detail="Cosmic wallpaper generator.",
                     payload={"action": "build_idea", "idea": {
                         "title": "Galaxy wallpaper pack",
                         "pitch": "Cosmic wallpapers", "effort": "low",
                         "impact": "medium", "risk": "low",
                         "evidence": "test"}})
    # Promo carries risk=low in the DB but publishing is a hard bound.
    promo = _item("promo_publish", f"Publish promo {tag}", risk="low",
                  payload={"asset_id": str(uuid.uuid4())})
    payout = _item("payout", f"Payout {tag}", risk="high",
                   payload={"amount_cents": 500})
    signup = _item("idea", f"Free tool signups {tag}", risk="low",
                   detail="James creates accounts, keys into Vercel env.",
                   payload={"action": "build_idea", "idea": {
                       "title": "signups", "pitch": "keys", "risk": "low"}})
    medium_idea = _item("idea", f"Medium idea {tag}", risk="medium",
                        payload={"action": "build_idea", "idea": {
                            "title": "m", "pitch": "p", "risk": "medium"}})
    generic = _item("note", f"Generic note {tag}", risk="low")
    refund = _item("refund", f"Refund {tag}", risk="low")

    r = client.post("/owner/approvals/approve-low-risk", headers=headers)
    assert r.status_code == 200, r.text
    body = r.json()
    approved_ids = {a["approval_item_id"] for a in body["approved"]}
    pending_ids = {a["approval_item_id"] for a in body["still_pending"]}
    assert low_idea in approved_ids
    for name, blocked in (("promo", promo), ("payout", payout),
                          ("signup", signup), ("medium", medium_idea),
                          ("generic", generic), ("refund", refund)):
        assert blocked in pending_ids, (name, blocked, body)
        assert _status(blocked) == "pending"
    assert _status(low_idea) == "approved"
    execution = next(a["execution"] for a in body["approved"]
                     if a["approval_item_id"] == low_idea)
    assert execution["action"] == "idea_build_queued"

    # Idempotent: a second sweep never re-decides the approved item.
    r = client.post("/owner/approvals/approve-low-risk?dry_run=true",
                    headers=headers)
    assert r.status_code == 200
    assert low_idea not in {a["approval_item_id"]
                            for a in r.json()["approved"]}


def test_generic_approval_records_without_fake_execution():
    headers = owner_headers()
    item_id = _item("note", f"Honest generic {uuid.uuid4().hex[:6]}")
    r = client.patch(f"/owner/approvals/{item_id}",
                     json={"status": "approved"}, headers=headers)
    assert r.status_code == 200, r.text
    assert r.json()["execution"]["executed"] is False
    assert r.json()["execution"]["action"] == "generic_recorded"


def test_bulk_endpoint_owner_only():
    fresh = TestClient(main.app)  # no owner cookie/header carried over
    r = fresh.post("/owner/approvals/approve-low-risk")
    assert r.status_code in (401, 403), r.text
