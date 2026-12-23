"""Research & Upgrades page wiring (Dec 22, 2026 owner direction).

Wire everything on the research side, test everything, approve
everything low-risk on that page — hard bounds never bulk-approved.

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_research_page_wiring.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "research-page-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
import db_models as m  # noqa: E402
from core import upgrade_proposals as up  # noqa: E402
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


def _proposal(title, files, test_results=None):
    db = SessionLocal()
    try:
        p = m.UpgradeProposal(
            title=title, summary="s", category="general", section="general",
            status="proposed", sources=[], files=files,
            test_results=test_results if test_results is not None else {"ok": True},
            created_by="test")
        db.add(p)
        db.commit()
        return str(p.id)
    finally:
        db.close()


def _status(pid):
    db = SessionLocal()
    try:
        return db.get(m.UpgradeProposal, uuid.UUID(pid)).status
    finally:
        db.close()


LOW = [{"path": "docs/RESEARCH-NOTE.md", "action": "create",
        "content": "# note\n"}]
HARD = [{"path": "apps/api/core/security.py", "action": "modify",
         "content": "# tweak\n"}]
DELETE = [{"path": "docs/OLD.md", "action": "delete"}]


def test_proposal_risk_tiers():
    low = m.UpgradeProposal(title="low", status="proposed", files=LOW,
                            test_results={"ok": True})
    assert up.proposal_risk(low)["risk_tier"] == "low"
    assert up.proposal_risk(low)["bulk_eligible"] is True
    hard = m.UpgradeProposal(title="hard", status="proposed", files=HARD,
                             test_results={"ok": True})
    risk = up.proposal_risk(hard)
    assert risk["risk_tier"] == "high" and risk["hard_bound"] is True
    assert risk["bulk_eligible"] is False
    dele = m.UpgradeProposal(title="del", status="proposed", files=DELETE,
                             test_results={"ok": True})
    assert up.proposal_risk(dele)["hard_bound"] is True
    gate = m.UpgradeProposal(title="gate", status="proposed", files=LOW,
                             test_results={"ok": False})
    assert up.proposal_risk(gate)["risk_tier"] == "medium"
    assert up.proposal_risk(gate)["bulk_eligible"] is False


def test_research_page_endpoints_wired_owner_only():
    h = owner_headers()
    for path in ("/rd/status", "/rd/preapproval", "/rd/topics",
                 "/rd/research/runs", "/rd/proposals", "/rd/approvals",
                 "/rd/changelog", "/rd/versions"):
        r = client.get(path, headers=h)
        assert r.status_code == 200, (path, r.text)
    # Non-owner is refused (dev header fallback makes bare calls owner).
    r = client.post("/auth/register", json={
        "email": "research-user@example.com", "password": PASSWORD,
        "name": "User"})
    if r.status_code != 201:
        r = client.post("/auth/login", json={
            "email": "research-user@example.com", "password": PASSWORD})
    uh = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.post("/rd/approvals/approve-low-risk",
                       headers=uh).status_code == 403


def test_approve_low_risk_sweep_approves_only_low():
    h = owner_headers()
    low_id = _proposal("research low note", LOW)
    hard_id = _proposal("research hard security", HARD)
    gate_id = _proposal("research gate failed", LOW, {"ok": False})

    # Queue shows intrinsic risk truth, not a hardcoded medium.
    r = client.get("/rd/approvals?limit=100", headers=h)
    assert r.status_code == 200, r.text
    by_id = {i["id"]: i for i in r.json()}
    assert by_id[low_id]["risk_tier"] == "low"
    assert by_id[low_id]["bulk_eligible"] is True
    assert by_id[hard_id]["hard_bound"] is True
    assert by_id[hard_id]["bulk_eligible"] is False

    r = client.post("/rd/approvals/approve-low-risk", headers=h)
    assert r.status_code == 200, r.text
    data = r.json()
    assert low_id in {p["proposal_id"] for p in data["approved_proposals"]}
    pending = {p["proposal_id"] for p in data["still_pending_proposals"]}
    assert hard_id in pending and gate_id in pending
    # Approved only — apply remains the separate explicit step.
    assert _status(low_id) == "approved"
    assert _status(hard_id) == "proposed"
    assert _status(gate_id) == "proposed"

    # Idempotent: a second sweep approves nothing new among these.
    r = client.post("/rd/approvals/approve-low-risk", headers=h)
    assert r.status_code == 200, r.text
    assert low_id not in {p["proposal_id"]
                          for p in r.json()["approved_proposals"]}
