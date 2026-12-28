"""Agent Workforce tests (Dec 20, 2026): risk policy, approval
execution, roster/seeds, bug sweep, Nova idea flow, voice talk +
confirmation gate. Runnable standalone or under pytest:

    cd apps/api && ../../.venv-api/bin/python -m pytest tests/test_workforce.py -q
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "workforce-test.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
import db_models as m  # noqa: E402
from core import builder_team, idea_agent, risk_policy, speech, v11, workforce_talk  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
client = TestClient(main.app)
OWNER_EMAIL = "smokey420ai@gmail.com"
PASSWORD = "test-password-123"


def login(email: str) -> dict:
    r = client.post("/auth/login", json={"email": email, "password": PASSWORD})
    if r.status_code != 200:
        r = client.post("/auth/register",
                        json={"email": email, "password": PASSWORD, "name": "Test"})
        assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def owner_headers() -> dict:
    return login(OWNER_EMAIL)


def mock_model(monkeypatch_text: str):
    original = v11.real_text
    v11.real_text = lambda db, user, prompt: (monkeypatch_text, "test", "test-model")
    return original


# --------------------------------------------------------------- risk policy
def test_risk_classification_low_approval_blocked():
    assert risk_policy.classify_action("research")["risk"] == "low"
    assert risk_policy.classify_action("bug_sweep")["risk"] == "low"
    assert risk_policy.classify_action("promo_draft")["risk"] == "low"
    assert risk_policy.classify_action("finance_watch")["risk"] == "low"
    assert risk_policy.classify_action("publish")["risk"] == "approval"
    assert risk_policy.classify_action("pricing_change")["risk"] == "approval"
    assert risk_policy.classify_action("payout", {"amount_cents": 100})["risk"] == "approval"
    assert risk_policy.classify_action("idea")["risk"] == "approval"
    assert risk_policy.classify_action("unknown_thing")["risk"] == "approval"  # fail-closed
    assert risk_policy.classify_action("refund")["risk"] == "blocked"
    assert risk_policy.classify_action("credential_access")["risk"] == "blocked"
    # Path tiers reused from upgrade_proposals.
    assert risk_policy.classify_action(
        "proposal", files=[{"path": "apps/api/routers/billing.py",
                            "action": "modify", "content": "x"}])["risk"] == "approval"
    assert risk_policy.classify_action(
        "proposal", files=[{"path": ".env", "action": "modify",
                            "content": "x"}])["risk"] == "blocked"
    # Bug-fix gates: low class + tests + rollback + window, else approval.
    low = risk_policy.classify_action(
        "bug_fix", {"fix_class": "copy", "tests_passed": True,
                    "rollbackable": True, "preapproval_active": True})
    assert low["risk"] == "low" and low["auto_allowed"]
    assert risk_policy.classify_action(
        "bug_fix", {"fix_class": "copy", "tests_passed": True,
                    "rollbackable": True})["risk"] == "approval"
    assert risk_policy.classify_action(
        "bug_fix", {"fix_class": "auth", "tests_passed": True,
                    "rollbackable": True,
                    "preapproval_active": True})["risk"] == "approval"
    policy = risk_policy.policy_dict()
    assert policy["hard_bounds_never_auto"] is True
    assert "no refunds" in policy["text"]


# ------------------------------------------------------------- roster / seeds
def test_workforce_roster_policy_and_owner_gate():
    member = login(f"wf-member-{uuid.uuid4().hex[:6]}@example.com")
    assert client.get("/v1/owner/workforce", headers=member).status_code == 403
    assert client.post("/v1/owner/workforce/run-now", headers=member).status_code == 403
    assert client.post("/v1/owner/workforce/workforce-idea/talk",
                       json={"text": "status report"}, headers=member).status_code == 403

    owner = owner_headers()
    r = client.get("/v1/owner/workforce", headers=owner)
    assert r.status_code == 200, r.text
    body = r.json()
    roster = {a["role_key"]: a for a in body["workforce"]}
    assert set(roster) == set(builder_team.ROLE_KEYS), roster.keys()
    assert roster["workforce-idea"]["name"] == "Nova — Idea Agent"
    assert all(a["ongoing_duty"] and a["speaker"] for a in roster.values())
    assert body["policy"]["low_risk_auto_do"] and body["policy"]["approval_required"]
    assert body["preapproval"]["start"] == "2026-12-07"
    assert body["preapproval"]["end"] == "2027-03-07"
    # First-run seeds are current (bug sweep first for tester/ops, no stale demo items).
    tester_titles = [t["title"] for t in roster["builder-tester"]["tasks"]]
    assert not any("marketplace real-backend" in t or "demo sign-in" in t
                   for a in roster.values() for t in [x["title"] for x in a["tasks"]])
    assert "board" in body and "pending_approvals" in body
    # Builder-team endpoint still works and shows the full workforce.
    r = client.get("/v1/owner/builder-team", headers=owner)
    assert r.status_code == 200 and len(r.json()["team"]) == len(builder_team.TEAM)


# ------------------------------------------------------- approval execution
def _create_approval(kind: str, title: str, payload: dict | None = None) -> str:
    db = SessionLocal()
    try:
        item = m.ApprovalItem(title=title, kind=kind, status="pending",
                              payload=payload or {}, requested_by="test")
        db.add(item)
        db.commit()
        return str(item.id)
    finally:
        db.close()


def test_approval_approve_executes_reject_discards_idempotent():
    owner = owner_headers()
    # Generic approve records honestly (no executor = not executed);
    # second decide 409s.
    item_id = _create_approval("note", f"Generic note {uuid.uuid4().hex[:6]}")
    r = client.patch(f"/owner/approvals/{item_id}",
                     json={"status": "approved"}, headers=owner)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "approved"
    assert r.json()["execution"]["executed"] is False
    assert r.json()["execution"]["action"] == "generic_recorded"
    r = client.patch(f"/owner/approvals/{item_id}",
                     json={"status": "approved"}, headers=owner)
    assert r.status_code == 409, r.text

    # Payout approval records only — money never moves from the board.
    item_id = _create_approval("payout", "Payout test", {"amount_cents": 500})
    r = client.patch(f"/owner/approvals/{item_id}",
                     json={"status": "approved"}, headers=owner)
    assert r.status_code == 200 and r.json()["execution"]["money_moved"] is False

    # Upgrade proposal without a passing gate cannot be approved (422, stays pending).
    db = SessionLocal()
    try:
        proposal = m.UpgradeProposal(
            title="Gate-failed test", summary="x", category="test",
            section="general", status="proposed", sources=[],
            files=[{"path": "docs/x.md", "action": "create", "content": "# x"}],
            diff_summary="", test_results={"ok": False}, created_by="test")
        db.add(proposal)
        db.commit()
        pid = str(proposal.id)
    finally:
        db.close()
    item_id = _create_approval("upgrade_proposal", "Upgrade: gate-failed",
                               {"proposal_id": pid})
    r = client.patch(f"/owner/approvals/{item_id}",
                     json={"status": "approved"}, headers=owner)
    assert r.status_code == 422, r.text
    r = client.patch(f"/owner/approvals/{item_id}",
                     json={"status": "rejected"}, headers=owner)
    assert r.status_code == 200 and r.json()["status"] == "rejected"


def test_workforce_task_approval_gate_and_execution():
    owner = owner_headers()
    # Approval-required task kind queues an ApprovalItem instead of running.
    r = client.post("/v1/owner/workforce/tasks", headers=owner, json={
        "role_key": "workforce-promo", "title": f"Publish announcement {uuid.uuid4().hex[:6]}",
        "kind": "publish", "detail": "Post the launch announcement publicly."})
    assert r.status_code == 201, r.text
    task_id = r.json()["id"]
    assert r.json()["risk"]["risk"] == "approval"
    r = client.post(f"/v1/owner/builder-team/tasks/{task_id}/run", headers=owner)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "awaiting_approval"
    approval_id = r.json()["approval_item_id"]
    assert approval_id
    # Owner notification was created for the new approval item.
    db = SessionLocal()
    try:
        owner_user = db.query(m.User).filter(m.User.email == OWNER_EMAIL).first()
        notes = (db.query(m.Notification)
                 .filter(m.Notification.user_id == owner_user.id,
                         m.Notification.type == "system").count())
        assert notes >= 1
    finally:
        db.close()
    # Reject discards the task.
    r = client.patch(f"/owner/approvals/{approval_id}",
                     json={"status": "rejected"}, headers=owner)
    assert r.status_code == 200, r.text
    db = SessionLocal()
    try:
        task = db.get(m.AgentTask, uuid.UUID(task_id))
        assert task.status == "cancelled"
    finally:
        db.close()

    # Blocked task never runs.
    r = client.post("/v1/owner/workforce/tasks", headers=owner, json={
        "role_key": "workforce-finance", "title": "Refund a customer",
        "kind": "refund", "detail": "Refund money."})
    task_id = r.json()["id"]
    r = client.post(f"/v1/owner/builder-team/tasks/{task_id}/run", headers=owner)
    assert r.json()["status"] == "blocked"
    assert r.json()["result"]["risk"]["risk"] == "blocked"


def test_promo_approval_publishes_draft():
    owner = owner_headers()
    r = client.post("/v1/owner/workforce/tasks", headers=owner, json={
        "role_key": "workforce-promo", "title": "Draft promo for test",
        "kind": "promo_draft", "detail": "Magic of AI Studio tier"})
    task_id = r.json()["id"]
    r = client.post(f"/v1/owner/builder-team/tasks/{task_id}/run", headers=owner)
    assert r.status_code == 200 and r.json()["status"] == "completed", r.text
    draft = r.json()["result"]["draft"]
    assert draft["publish_blocked"] is True and draft["approval_item_id"]
    r = client.patch(f"/owner/approvals/{draft['approval_item_id']}",
                     json={"status": "approved"}, headers=owner)
    assert r.status_code == 200, r.text
    assert r.json()["execution"]["action"] == "promo_published"
    assert r.json()["execution"]["posted_externally"] is False


# ---------------------------------------------------------------- bug sweep
def test_bug_sweep_findings_and_fix_queue_dedupe():
    owner = owner_headers()
    r = client.post("/v1/owner/workforce/tasks", headers=owner, json={
        "role_key": "workforce-ops", "title": f"Bug sweep test {uuid.uuid4().hex[:6]}",
        "kind": "bug_sweep", "detail": "sweep"})
    task_id = r.json()["id"]
    r = client.post(f"/v1/owner/builder-team/tasks/{task_id}/run", headers=owner)
    assert r.status_code == 200 and r.json()["status"] == "completed", r.text
    result = r.json()["result"]
    assert "eval_suite" in result["checks"] and "key_health" in result["checks"]
    assert "routes" in result["checks"]
    assert result["findings_count"] == len(result["findings"])
    queued_titles = [t["title"] for t in result["fix_tasks_created"]]
    # Second sweep de-dupes: same fix titles are not queued twice.
    r = client.post("/v1/owner/workforce/tasks", headers=owner, json={
        "role_key": "builder-tester", "title": f"Bug sweep test 2 {uuid.uuid4().hex[:6]}",
        "kind": "bug_sweep", "detail": "sweep again"})
    r = client.post(f"/v1/owner/builder-team/tasks/{r.json()['id']}/run", headers=owner)
    second_titles = [t["title"] for t in r.json()["result"]["fix_tasks_created"]]
    assert not (set(queued_titles) & set(second_titles))


# ---------------------------------------------------------------- Nova ideas
def test_idea_generation_approval_queues_build_and_reject_learns():
    owner = owner_headers()
    original_text = mock_model(
        '[{"title": "Galaxy Wallpaper Studio", "pitch": "AI galaxy wallpapers",'
        ' "effort": "low", "impact": "high", "risk": "low", "evidence": "trend"},'
        ' {"title": "AI Movie Trailer Maker", "pitch": "Trailers from stories",'
        ' "effort": "medium", "impact": "high", "risk": "medium", "evidence": "trend"}]')
    original_chain = idea_agent.research_chain
    idea_agent.research_chain = lambda q, max_results=5: (
        [{"title": "Trend", "summary": "AI creators rising",
          "url": "https://example.com/trend", "source": "tavily"}], "tavily", [])
    try:
        r = client.post("/v1/owner/workforce/tasks", headers=owner, json={
            "role_key": "workforce-idea", "title": "Generate ideas test",
            "kind": "idea_generation", "detail": "AI creator trends",
            "payload": {"count": 2}})
        task_id = r.json()["id"]
        r = client.post(f"/v1/owner/builder-team/tasks/{task_id}/run", headers=owner)
        assert r.status_code == 200 and r.json()["status"] == "completed", r.text
        ideas = r.json()["result"]["ideas"]
        assert len(ideas) == 2
        assert ideas[0]["idea"]["rank_score"] >= ideas[1]["idea"]["rank_score"]
        low = next(i for i in ideas if i["idea"]["risk"] == "low")
        assert low["prototype_coding_task_id"]  # staged prototype
        # Approve first idea -> Builder build task queued + preference learned.
        first = ideas[0]
        r = client.patch(f"/owner/approvals/{first['approval_item_id']}",
                         json={"status": "approved"}, headers=owner)
        assert r.status_code == 200, r.text
        execution = r.json()["execution"]
        assert execution["action"] == "idea_build_queued"
        db = SessionLocal()
        try:
            build = db.get(m.AgentTask, uuid.UUID(execution["build_task_id"]))
            assert build is not None and build.status == "queued"
            assert "Build idea:" in build.title
            prefs = (db.query(m.ExperienceBankEntry)
                     .filter(m.ExperienceBankEntry.source == "idea_agent").all())
            assert any((p.outcome or {}).get("decision") == "approved" for p in prefs)
        finally:
            db.close()
        # Reject second idea -> discarded + preference recorded.
        second = ideas[1]
        r = client.patch(f"/owner/approvals/{second['approval_item_id']}",
                         json={"status": "rejected"}, headers=owner)
        assert r.status_code == 200, r.text
        db = SessionLocal()
        try:
            prefs = (db.query(m.ExperienceBankEntry)
                     .filter(m.ExperienceBankEntry.source == "idea_agent").all())
            assert any((p.outcome or {}).get("decision") == "rejected" for p in prefs)
        finally:
            db.close()
    finally:
        v11.real_text = original_text
        idea_agent.research_chain = original_chain


# ---------------------------------------------------------------- voice talk
def test_voice_command_parsing():
    assert workforce_talk.parse_command("status report")["command"] == "status"
    assert workforce_talk.parse_command("run your next task")["command"] == "run_next_task"
    assert workforce_talk.parse_command("run the workforce")["command"] == "run_workforce"
    cmd = workforce_talk.parse_command("approve item 3")
    assert cmd == {"command": "decide_approval", "decision": "approved", "item_number": 3}
    cmd = workforce_talk.parse_command("reject approval #2")
    assert cmd["decision"] == "rejected" and cmd["item_number"] == 2
    assert workforce_talk.parse_command(
        "approve the payout and send money")["command"] == "blocked_money_credentials"
    assert workforce_talk.parse_command("confirm")["command"] == "confirm"
    assert workforce_talk.parse_command("how is the galaxy theme?")["command"] == "chat"


def test_voice_talk_confirmation_gate_and_transcript():
    owner = owner_headers()
    original_synth = speech.voice.synthesize
    speech.voice.synthesize = lambda db, user, text, voice_clone=False, voice_id=None: {
        "stub": True, "provider": "elevenlabs-stub", "model": "test",
        "audio_b64": None, "audio_format": None}
    try:
        item_id = _create_approval(
            "idea", f"Voice confirm {uuid.uuid4().hex[:6]}",
            {"action": "build_idea", "idea": {
                "title": "Voice confirm idea", "pitch": "p",
                "effort": "low", "impact": "low", "risk": "low",
                "evidence": "test"}})
        r = client.get("/v1/owner/workforce", headers=owner)
        number = next(a["number"] for a in r.json()["pending_approvals"]
                      if a["id"] == item_id)
        # First ask only returns pending_confirmation; nothing executes.
        r = client.post("/v1/owner/workforce/workforce-idea/talk", headers=owner,
                        json={"text": f"approve item {number}"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["pending_confirmation"]["approval_item_id"] == item_id
        assert body["executed"] is False
        assert body["voice_preset"]["speaker"] == "nova"
        assert body["browser_speech"]["voice_name"]
        db = SessionLocal()
        try:
            assert db.get(m.ApprovalItem, uuid.UUID(item_id)).status == "pending"
            convo = db.get(m.AssistantConversation, uuid.UUID(body["conversation_id"]))
            assert convo is not None and "Nova" in convo.title
        finally:
            db.close()
        # Confirm executes.
        r = client.post("/v1/owner/workforce/workforce-idea/talk", headers=owner,
                        json={"text": "confirm", "confirm": True,
                              "pending_confirmation": body["pending_confirmation"]})
        assert r.status_code == 200, r.text
        assert r.json()["executed"] is True
        db = SessionLocal()
        try:
            assert db.get(m.ApprovalItem, uuid.UUID(item_id)).status == "approved"
        finally:
            db.close()
        # Money by voice is refused outright.
        r = client.post("/v1/owner/workforce/workforce-finance/talk", headers=owner,
                        json={"text": "approve the payout and send money"})
        assert r.json()["blocked"] == "money_credentials_by_voice"
        # Status report in role.
        r = client.post("/v1/owner/workforce/workforce-ops/talk", headers=owner,
                        json={"text": "status report"})
        assert r.status_code == 200 and "Ops / Health Agent" in r.json()["reply"]
    finally:
        speech.voice.synthesize = original_synth


def test_run_now_full_workforce_cycle():
    owner = owner_headers()
    original_text = mock_model(
        '[{"title": "Cycle Idea", "pitch": "p", "effort": "low",'
        ' "impact": "medium", "risk": "medium", "evidence": "e"}]')
    original_chain = idea_agent.research_chain
    idea_agent.research_chain = lambda q, max_results=5: ([], "none", [])
    try:
        r = client.post("/v1/owner/workforce/run-now", headers=owner)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["agents"] == len(builder_team.TEAM)
        assert len(body["ran"]) == len(builder_team.TEAM)
        statuses = {(entry.get("task") or {}).get("status") for entry in body["ran"]}
        assert "completed" in statuses
        # Every entry either ran a task or honestly reported an error/skip.
        for entry in body["ran"]:
            assert entry.get("task") or entry.get("error") or entry.get("skipped"), entry
    finally:
        v11.real_text = original_text
        idea_agent.research_chain = original_chain


def test_workforce_expansion_dec21():
    """20 owner-only agents, distinct owner voices, low-risk audits run."""
    from core.deps import SessionLocal
    assert len(builder_team.TEAM) == 20
    for spec in builder_team.TEAM:
        assert spec["speaker"] in speech.VOICE_PROFILES
        assert spec["speaker"] in speech.OWNER_ONLY_SPEAKERS
        assert builder_team.AGENT_PROFILES[spec["role_key"]]["skills"]
        assert spec["role_key"] in builder_team.ONGOING_TASKS
    for kind in ("security_audit", "data_watch", "seo_audit", "voice_health",
                 "media_health", "marketplace_watch", "community_watch",
                 "docs_audit", "growth_report"):
        assert risk_policy.classify_action(kind)["risk"] == "low"
    assert risk_policy.classify_action("spending")["risk"] == "approval"
    assert risk_policy.classify_action("refund")["risk"] == "blocked"
    db = SessionLocal()
    try:
        owner = db.query(m.User).filter(m.User.email == OWNER_EMAIL).first()
        for role, kind in (("workforce-security", "security_audit"),
                           ("workforce-growth", "growth_report")):
            task = builder_team.assign_task(db, role, f"test {kind}", kind=kind)
            out = builder_team.run_task(db, owner, task["id"])
            assert out["status"] == "completed", out
    finally:
        db.close()


def test_brain_cores_57_to_96():  # v45 expansion
    from core import blueprint
    from core.brain_cores import META, MODULES
    assert len(blueprint.CORES) == 96
    assert all(c["version"] == "3.0" and c["owner_only"] for c in blueprint.CORES)
    for cid in ("quality_assurance", "data_analytics", "seo_discovery",
                "accessibility", "localization", "game_maker", "music_maker",
                "knowledge_graph", "agent_orchestration"):
        assert cid in MODULES and META[cid]["version"] in ("2.0", "3.0")
        assert 57 <= META[cid]["number"] <= 72
