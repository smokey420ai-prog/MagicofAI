"""Approval buttons upgrade (Dec 21, 2026): risk tiers, bulk
low-risk (selected + sweep), filters/search, audit log, expiry,
hard bounds never auto, and the approval-triggered build/update/
upgrade pipeline with rollback. Owner-only throughout.

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_approvals_upgrade.py -q
"""
from __future__ import annotations

import datetime as dt
import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "approvals-upgrade-test.db"))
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


def _owner(db):
    return db.query(m.User).filter(m.User.email == OWNER_EMAIL).first()


def _item(kind, title, risk=None, detail=None, payload=None, age_days=0):
    db = SessionLocal()
    try:
        item = m.ApprovalItem(title=title, kind=kind, status="pending",
                              risk=risk, detail=detail,
                              payload=payload or {}, requested_by="test")
        if age_days:
            item.created_at = (dt.datetime.now(dt.timezone.utc)
                               - dt.timedelta(days=age_days))
        db.add(item)
        db.commit()
        return str(item.id)
    finally:
        db.close()


def _get(item_id):
    db = SessionLocal()
    try:
        item = db.get(m.ApprovalItem, uuid.UUID(item_id))
        return item.status, dict(item.payload or {})
    finally:
        db.close()


def _low_idea(tag):
    return _item("idea", f"Galaxy wallpaper pack {tag}", risk="low",
                 detail="Cosmic wallpaper generator.",
                 payload={"action": "build_idea", "idea": {
                     "title": "Galaxy wallpaper pack",
                     "pitch": "Cosmic wallpapers", "effort": "low",
                     "impact": "medium", "risk": "low",
                     "evidence": "test"}})


def test_risk_tiers_and_hard_bounds():
    headers = owner_headers()
    tag = uuid.uuid4().hex[:6]
    low = _low_idea(tag)
    promo = _item("promo_publish", f"Publish promo {tag}", risk="low")
    refund = _item("refund", f"Refund {tag}", risk="low")
    medium = _item("idea", f"Medium idea {tag}", risk="medium",
                   payload={"action": "build_idea", "idea": {
                       "title": "m", "pitch": "p", "risk": "medium"}})
    rows = {r["id"]: r for r in
            client.get(f"/owner/approvals?q={tag}", headers=headers).json()}
    assert rows[low]["risk_tier"] == "low"
    assert rows[low]["bulk_eligible"] is True
    assert rows[low]["hard_bound"] is False
    # Stored risk=low cannot hide a hard bound.
    assert rows[promo]["risk_tier"] == "high"
    assert rows[promo]["hard_bound"] is True
    assert rows[promo]["bulk_eligible"] is False
    assert rows[refund]["risk_tier"] == "blocked"
    assert rows[medium]["risk_tier"] == "medium"
    assert all(r["expires_at"] for r in rows.values())


def test_filters_search_summary():
    headers = owner_headers()
    tag = uuid.uuid4().hex[:6]
    _low_idea(tag)
    _item("payout", f"Payout {tag}", risk="high",
          payload={"amount_cents": 500})
    r = client.get(f"/owner/approvals?q={tag}&tier=low", headers=headers)
    assert r.status_code == 200 and len(r.json()) == 1
    r = client.get(f"/owner/approvals?q={tag}&hard_bound=true",
                   headers=headers)
    assert [x["kind"] for x in r.json()] == ["payout"]
    r = client.get("/owner/approvals?bulk_eligible=true&status=pending",
                   headers=headers)
    assert all(x["bulk_eligible"] and x["risk_tier"] == "low"
               for x in r.json())
    r = client.get("/owner/approvals/summary", headers=headers)
    body = r.json()
    assert body["hard_bounds_never_auto"] is True
    assert body["pending_by_tier"]["low"] >= 1
    assert body["pending_hard_bound"] >= 1
    assert body["bulk_eligible"] == body["pending_by_tier"]["low"]


def test_bulk_selected_never_approves_hard_bound():
    headers = owner_headers()
    tag = uuid.uuid4().hex[:6]
    low, promo = _low_idea(tag), _item(
        "promo_publish", f"Publish promo {tag}", risk="low")
    payout = _item("payout", f"Payout {tag}", risk="high",
                   payload={"amount_cents": 100})
    r = client.post("/owner/approvals/bulk", headers=headers, json={
        "ids": [low, promo, payout, str(uuid.uuid4())],
        "decision": "approved"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert [d["approval_item_id"] for d in body["decided"]] == [low]
    skipped = {s["approval_item_id"] for s in body["skipped"]}
    assert {promo, payout} <= skipped
    assert _get(promo)[0] == "pending" and _get(payout)[0] == "pending"
    # Bulk reject discards pending hard-bound items safely.
    r = client.post("/owner/approvals/bulk", headers=headers, json={
        "ids": [promo, payout], "decision": "rejected"})
    assert len(r.json()["decided"]) == 2
    assert _get(promo)[0] == "rejected"


def test_expiry_never_executes():
    headers = owner_headers()
    tag = uuid.uuid4().hex[:6]
    # Promo TTL is 7 days; this one is 10 days old.
    stale = _item("promo_publish", f"Stale promo {tag}", risk="low",
                  age_days=10)
    fresh = _low_idea(tag)
    r = client.post("/owner/approvals/expire-stale?dry_run=true",
                    headers=headers)
    assert stale in {e["approval_item_id"] for e in r.json()["expired"]}
    assert _get(stale)[0] == "pending"  # dry run decides nothing
    # Deciding an expired item: 410, marked expired, nothing executes.
    r = client.patch(f"/owner/approvals/{stale}",
                     json={"status": "approved"}, headers=headers)
    assert r.status_code == 410, r.text
    status, payload = _get(stale)
    assert status == "expired"
    assert payload["execution"]["executed"] is False
    # Selected bulk skips the stale item, still approves fresh low;
    # expire-stale then marks the stale one expired. (Selected bulk,
    # not the global sweep, so this test never approves seed items
    # other test files rely on staying pending in a shared DB.)
    old_idea = _item("idea", f"Old low idea {tag}", risk="low",
                     age_days=60,
                     payload={"action": "build_idea", "idea": {
                         "title": "old", "pitch": "p", "risk": "low"}})
    r = client.post("/owner/approvals/bulk", headers=headers, json={
        "ids": [fresh, old_idea], "decision": "approved"})
    body = r.json()
    assert fresh in {d["approval_item_id"] for d in body["decided"]}
    assert old_idea in {s["approval_item_id"] for s in body["skipped"]}
    r = client.post("/owner/approvals/expire-stale", headers=headers)
    assert old_idea in {e["approval_item_id"] for e in r.json()["expired"]}
    assert _get(old_idea)[0] == "expired"


def test_create_approval_stamps_expiry_tier_and_audit():
    owner_headers()
    db = SessionLocal()
    try:
        item = approvals.create_approval(
            db, _owner(db), title=f"Scoped research {uuid.uuid4().hex[:6]}",
            kind="note", detail="Internal note.", requested_by="test")
        assert item.payload["expires_at"]
        assert item.risk in approvals.RISK_TIERS
        events = approvals.audit_log(db, approval_id=str(item.id))["events"]
        assert [e["action"] for e in events] == ["approval.created"]
    finally:
        db.close()


def test_pipeline_triggers_and_rollback():
    headers = owner_headers()
    tag = uuid.uuid4().hex[:6]
    low = _low_idea(tag)
    r = client.patch(f"/owner/approvals/{low}",
                     json={"status": "approved"}, headers=headers)
    assert r.status_code == 200, r.text
    pipeline = r.json()["execution"]["pipeline"]
    assert pipeline["status"] == "queued"
    steps = {s["step"]: s for s in pipeline["steps"]}
    assert steps["build"]["status"] == "queued"
    assert steps["eval"]["status"] == "queued"          # auto verify
    assert steps["launch_checklist"]["status"] == "queued"  # draft only
    assert "deploy" not in steps  # idea pipeline never auto-deploys
    # Audit trail shows created -> approved -> pipeline.
    r = client.get(f"/owner/approvals/audit?approval_id={low}",
                   headers=headers)
    actions = [e["action"] for e in r.json()["events"]]
    assert "approval.approved" in actions
    assert "approval.pipeline_triggered" in actions
    # Rollback cancels still-queued pipeline tasks, audited.
    r = client.post(f"/owner/approvals/{low}/rollback", headers=headers)
    assert r.status_code == 200, r.text
    assert r.json()["rolled_back"] is True
    assert any(a["action"] == "task_cancelled" for a in r.json()["actions"])
    _, payload = _get(low)
    assert payload["pipeline"]["status"] == "rolled_back"


def test_pipeline_hard_bound_gated_no_auto():
    headers = owner_headers()
    tag = uuid.uuid4().hex[:6]
    payout = _item("payout", f"Payout {tag}", risk="high",
                   payload={"amount_cents": 100})
    r = client.patch(f"/owner/approvals/{payout}",
                     json={"status": "approved"}, headers=headers)
    assert r.status_code == 200, r.text
    execution = r.json()["execution"]
    assert execution["money_moved"] is False
    assert execution["pipeline"]["status"] == "gated_no_auto"
    assert all(s.get("task_id") is None
               for s in execution["pipeline"]["steps"])
    r = client.post(f"/owner/approvals/{payout}/rollback", headers=headers)
    assert r.json()["rolled_back"] is False  # nothing moved, honest


def test_all_new_endpoints_owner_only():
    fresh = TestClient(main.app)
    for method, path, kwargs in (
            ("get", "/owner/approvals/summary", {}),
            ("get", "/owner/approvals/audit", {}),
            ("get", "/owner/approvals?tier=low", {}),
            ("post", "/owner/approvals/bulk",
             {"json": {"ids": [], "decision": "approved"}}),
            ("post", "/owner/approvals/expire-stale", {}),
            ("post", f"/owner/approvals/{uuid.uuid4()}/rollback", {})):
        r = getattr(fresh, method)(path, **kwargs)
        assert r.status_code in (401, 403), (path, r.status_code, r.text)
