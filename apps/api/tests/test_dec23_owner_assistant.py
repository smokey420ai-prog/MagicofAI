"""Sovereign Steward — owner personal assistant + 5,000-agent roster
(Dec 23, 2026).

Mounts ONLY the owner_assistant router on a temp-sqlite app (parent
registers it in main.py) and exercises: roster math (exactly 5,000,
division sums, 20 preserved workforce commanders), pagination/search,
anon 401 / non-owner 403 on briefing+roster+command, briefing intent,
ambiguous command = no action, withdrawal refused with read-back,
dispatch creates NexusTask + audit, approve-specific without confirm =
no change, hard-bound approval refused, low-risk batch only on confirm.
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "owner-assistant.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "test")
os.environ.setdefault("SECRET_KEY", "test-secret-key-owner-assistant-0123456789")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

import db_models as m  # noqa: E402
from core.deps import get_db  # noqa: E402
from core.security import create_session_token  # noqa: E402
from routers import owner_assistant as oa  # noqa: E402

_engine = create_engine(os.environ["DATABASE_URL"],
                        connect_args={"check_same_thread": False})
_Session = sessionmaker(bind=_engine, autoflush=False, autocommit=False)
for _model in (m.User, m.Session, m.ApprovalItem, m.AuditLog, m.NexusTask,
               m.Notification):
    _model.__table__.create(bind=_engine, checkfirst=True)

app = FastAPI()
app.include_router(oa.router)


def _override_db():
    db = _Session()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = _override_db
client = TestClient(app)

_db = _Session()
OWNER = m.User(email="owner-assistant-owner@example.com", username="oa-owner",
               name="Owner", role="owner", is_active=True)
MEMBER = m.User(email="owner-assistant-member@example.com", username="oa-member",
                name="Member", role="user", is_active=True)
_db.add_all([OWNER, MEMBER])
_db.commit()
_db.refresh(OWNER)
_db.refresh(MEMBER)
OWNER_H = {"Authorization": f"Bearer {create_session_token(OWNER)}"}
MEMBER_H = {"Authorization": f"Bearer {create_session_token(MEMBER)}"}
OWNER_ID = OWNER.id
_db.close()


def _fresh_db():
    return _Session()


# ------------------------------------------------------------------- roster
def test_roster_exactly_5000_division_sums_and_commanders():
    roster = oa.build_roster()
    assert len(roster) == 5000
    assert sum(d["count"] for d in oa.DIVISIONS) == 5000
    assert len(oa.DIVISIONS) == 17
    from collections import Counter
    counts = Counter(a["division_code"] for a in roster)
    for d in oa.DIVISIONS:
        assert counts[d["code"]] == d["count"], d
    commanders = [a for a in roster if a["commander"]]
    assert len(commanders) == 20
    assert roster[:20] == commanders  # first 20 entries
    names = {a["name"] for a in commanders}
    assert "Builder Agent" in names and "Nova — Idea Agent" in names
    assert all(a["status"] == "standby" for a in roster)
    assert len({a["id"] for a in roster}) == 5000
    # Non-commander generated names are unique too.
    generated = [a["name"] for a in roster if not a["commander"]]
    assert len(set(generated)) == len(generated)
    for a in roster[::499]:
        assert a["skills"] and a["world"] and a["voice_profile"]["tone"]
        assert 0.7 <= a["voice_profile"]["pitch"] <= 1.3


def test_roster_pagination_search_and_agent_detail():
    r = client.get("/owner-assistant/roster", headers=OWNER_H,
                   params={"page": 2, "page_size": 60})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["total"] == 5000 and body["division_total"] == 5000
    assert len(body["agents"]) == 60 and body["pages"] == 84
    assert sum(d["count"] for d in body["division_sums"]) == 5000

    r = client.get("/owner-assistant/roster", headers=OWNER_H,
                   params={"division": "RSH", "page_size": 5})
    assert r.json()["total"] == 600
    assert all(a["division_code"] == "RSH" for a in r.json()["agents"])

    r = client.get("/owner-assistant/roster", headers=OWNER_H,
                   params={"q": "Nova"})
    assert any(a["name"] == "Nova — Idea Agent" for a in r.json()["agents"])

    r = client.get("/owner-assistant/roster", headers=OWNER_H,
                   params={"page_size": 61})
    assert r.status_code == 422  # page_size capped at 60

    r = client.get("/owner-assistant/agent/CMD-0001", headers=OWNER_H)
    assert r.status_code == 200
    assert r.json()["agent"]["commander"] is True
    r = client.get("/owner-assistant/agent/ZZZ-9999", headers=OWNER_H)
    assert r.status_code == 404

    r = client.get("/owner-assistant/divisions", headers=OWNER_H)
    assert r.json()["total_agents"] == 5000
    assert "not" in r.json()["concurrency_note"]  # honest concurrency


def test_anon_401_and_non_owner_403_everywhere():
    for method, path, kwargs in (
            ("get", "/owner-assistant/briefing", {}),
            ("get", "/owner-assistant/roster", {}),
            ("get", "/owner-assistant/divisions", {}),
            ("get", "/owner-assistant/agent/CMD-0001", {}),
            ("post", "/owner-assistant/command", {"json": {"text": "briefing"}}),
            ("post", "/owner-assistant/dispatch",
             {"json": {"division": "RSH", "task": "harvest more tools",
                       "confirm": True}})):
        anon = getattr(client, method)(path, **kwargs)
        assert anon.status_code == 401, (path, anon.text)
        member = getattr(client, method)(path, headers=MEMBER_H, **kwargs)
        assert member.status_code == 403, (path, member.text)


# ----------------------------------------------------------------- briefing
def test_briefing_sections_labelled_never_faked():
    r = client.get("/owner-assistant/briefing", headers=OWNER_H)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["assistant"]["call_name"] == "Sovereign"
    for key in ("needs_done", "doesnt_need", "approvals_waiting", "money",
                "systems", "harvest", "blockers", "recommendations"):
        assert key in body, key
    # Systems/harvest read the real directory; money may be unavailable in
    # this minimal schema but must be labelled, never invented.
    if body["systems"].get("status") != "unavailable":
        assert body["systems"]["skills_taxonomy_count"] == 57
        assert body["systems"]["roster_agents"] == 5000
    if body["harvest"].get("status") != "unavailable":
        assert body["harvest"]["goal"] == 50000
        assert body["harvest"]["remaining"] == max(
            0, 50000 - body["harvest"]["grand_total"])
    assert all("risk" in rec and "cost" in rec
               for rec in body["recommendations"])


def test_command_briefing_intent():
    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": "What needs done?"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["intent"] == "briefing" and body["action_taken"] is False
    assert "briefing" in body["data"]


def test_command_ambiguous_no_action():
    db = _fresh_db()
    tasks_before = db.query(m.NexusTask).count()
    approvals_before = db.query(m.ApprovalItem).filter(
        m.ApprovalItem.status == "pending").count()
    db.close()
    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": "do the thing with the stuff maybe"})
    body = r.json()
    assert body["intent"] == "clarify" and body["action_taken"] is False
    assert body["needs_confirmation"] is False
    db = _fresh_db()
    assert db.query(m.NexusTask).count() == tasks_before
    assert db.query(m.ApprovalItem).filter(
        m.ApprovalItem.status == "pending").count() == approvals_before
    # The command itself is audit-logged.
    assert db.query(m.AuditLog).filter(
        m.AuditLog.action == "owner_assistant.command").count() >= 1
    db.close()


def test_withdrawal_command_refused_readback_even_confirmed():
    for confirm in (False, True):
        r = client.post("/owner-assistant/command", headers=OWNER_H,
                        json={"text": "Withdraw $500 to my card",
                              "confirm": confirm})
        body = r.json()
        assert body["intent"] == "withdrawal_refused"
        assert body["action_taken"] is False
        assert body["data"]["executed"] is False
        assert body["data"]["panel"] == "/owner/withdrawals"
        assert "passkey" in body["readback"]


# ----------------------------------------------------------------- dispatch
def test_dispatch_requires_confirm_then_creates_record_and_audit():
    payload = {"division": "Research & Harvest-to-50k",
               "task": "Keep harvesting verified free tools toward 50,000",
               "squad_size": 5}
    r = client.post("/owner-assistant/dispatch", headers=OWNER_H,
                    json={**payload, "confirm": False})
    assert r.json()["needs_confirmation"] is True
    assert r.json()["action_taken"] is False

    r = client.post("/owner-assistant/dispatch", headers=OWNER_H,
                    json={**payload, "confirm": True})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["action_taken"] is True
    data = body["data"]
    assert data["division_code"] == "RSH" and len(data["squad"]) == 5
    assert all(a["status"] == "queued" for a in data["squad"])

    db = _fresh_db()
    record = db.get(m.NexusTask, uuid.UUID(data["task_id"]))
    assert record is not None and record.status == "queued"
    assert record.kind == "owner_dispatch" and record.user_id == OWNER_ID
    assert record.evidence["squad_agent_ids"] == [a["id"] for a in data["squad"]]
    audit = db.query(m.AuditLog).filter(
        m.AuditLog.action == "owner_assistant.dispatch",
        m.AuditLog.resource_id == data["task_id"]).first()
    assert audit is not None
    db.close()

    # Squad size is capped at 25 by validation.
    r = client.post("/owner-assistant/dispatch", headers=OWNER_H,
                    json={**payload, "squad_size": 26, "confirm": True})
    assert r.status_code == 422


def test_dispatch_by_command_readback_then_confirm():
    text = "Tell the harvest squad to keep going to 50,000"
    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": text})
    assert r.json()["intent"] == "dispatch"
    assert r.json()["needs_confirmation"] is True
    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": text, "confirm": True})
    assert r.json()["action_taken"] is True
    assert r.json()["data"]["division_code"] == "RSH"


# ---------------------------------------------------------------- approvals
def _make_approval(title, kind, risk, detail=""):
    db = _fresh_db()
    item = m.ApprovalItem(title=title, kind=kind, status="pending",
                          risk=risk, detail=detail, payload={},
                          requested_by="test")
    db.add(item)
    db.commit()
    db.refresh(item)
    item_id = str(item.id)
    db.close()
    return item_id


def test_approve_specific_without_confirm_no_change_then_confirmed():
    item_id = _make_approval("Tidy internal checklist labels",
                             "internal_note", "low")
    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": f"Approve approval {item_id}"})
    body = r.json()
    assert body["needs_confirmation"] is True and body["action_taken"] is False
    db = _fresh_db()
    assert db.get(m.ApprovalItem, uuid.UUID(item_id)).status == "pending"
    db.close()

    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": f"Approve approval {item_id}",
                          "confirm": True})
    body = r.json()
    assert body["action_taken"] is True, body
    db = _fresh_db()
    item = db.get(m.ApprovalItem, uuid.UUID(item_id))
    assert item.status == "approved"
    assert db.query(m.AuditLog).filter(
        m.AuditLog.action == "owner_assistant.approval_approved",
        m.AuditLog.resource_id == item_id).first() is not None
    db.close()


def test_hard_bound_approval_refused_even_confirmed():
    item_id = _make_approval("Change subscription pricing tiers",
                             "pricing_change", "high",
                             detail="pricing change for all tiers")
    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": f"Approve approval {item_id}",
                          "confirm": True})
    body = r.json()
    assert body["intent"] == "hard_bound_refused"
    assert body["action_taken"] is False
    assert body["data"]["requires_james_explicit"] is True
    db = _fresh_db()
    assert db.get(m.ApprovalItem, uuid.UUID(item_id)).status == "pending"
    db.close()


def test_low_risk_batch_readback_then_confirm_only_low():
    low_id = _make_approval("Rename an internal draft folder label",
                            "internal_note", "low")
    hard_id = _make_approval("Publish promo post publicly",
                             "promo_publish", "high",
                             detail="publishing to social")
    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": "Approve the low-risk batch"})
    assert r.json()["needs_confirmation"] is True
    db = _fresh_db()
    assert db.get(m.ApprovalItem, uuid.UUID(low_id)).status == "pending"
    db.close()

    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": "Approve the low-risk batch",
                          "confirm": True})
    assert r.json()["action_taken"] is True, r.text
    db = _fresh_db()
    # Hard-bound item must never be bulk-approved.
    assert db.get(m.ApprovalItem, uuid.UUID(hard_id)).status == "pending"
    db.close()


def test_revenue_and_harvest_questions_are_read_only():
    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": "What's my revenue and what's pending?"})
    assert r.json()["intent"] == "revenue"
    assert r.json()["action_taken"] is False
    r = client.post("/owner-assistant/command", headers=OWNER_H,
                    json={"text": "How is the harvest to 50,000 going?"})
    assert r.json()["intent"] in ("harvest_status", "dispatch")
    assert r.json()["action_taken"] is False
