"""User realm vs owner realm separation (Dec 23, 2026).

User assistant multi-step plan/execute with credit accounting and
approval threshold; avatar customization persists per user; IDOR:
user A cannot read user B character/library/ledger/realm; owner
endpoint matrix 401/403 non-owner; kill switch disables tool +
brain fallback reroutes; learning pause; audit log entries; owner
free. No real charge.
"""
from __future__ import annotations

import os
import sys
import tempfile
import uuid
from pathlib import Path

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "realm.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core import free_directory  # noqa: E402
from core.deps import init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
OWNER_EMAIL = "smokey420ai@gmail.com"
ROOT = Path(__file__).resolve().parents[3]
GOAL = "remove a background and make a logo and promo video"


def register(email: str) -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "Realm"})
    if r.status_code == 409:
        r = client.post("/auth/login", json={"email": email, "password": PW})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    return {"Authorization": f"Bearer {tok}"}


def fresh(email: str | None = None) -> dict:
    return register(email or f"realm-{uuid.uuid4().hex[:10]}@example.com")


def balance(h: dict) -> int:
    return int(client.get("/v1/credits", headers=h).json().get("balance") or 0)


def test_user_assistant_plan_preview_approval_and_execute_accounting():
    h = fresh()
    start = balance(h)
    r = client.post("/tools/my-assistant/plan", headers=h, json={
        "goal": GOAL, "credit_threshold": 1, "confirm_external": True})
    assert r.status_code == 200, r.text
    preview = r.json()
    assert preview["estimated_credits"] > 1
    assert preview["approval_required"] is True
    assert "search" in preview["step_kinds"]
    assert balance(h) == start  # preview free
    # Execute without approval above threshold: 409, no charge.
    r = client.post("/tools/my-assistant/execute", headers=h, json={
        "goal": GOAL, "credit_threshold": 1, "confirm_external": True,
        "approved": False, "idempotency_key": f"a-{uuid.uuid4().hex}"})
    assert r.status_code == 409, r.text
    assert balance(h) == start
    # Approved execute: planning charged once (trial rate: ceil(2*.25)=1),
    # steps search -> in-app/tool -> verify, saved to own library.
    key = f"a-{uuid.uuid4().hex}"
    r = client.post("/tools/my-assistant/execute", headers=h, json={
        "goal": GOAL, "credit_threshold": 1, "confirm_external": True,
        "approved": True, "idempotency_key": key})
    assert r.status_code == 200, r.text
    body = r.json()
    kinds = [s["kind"] for s in body["steps"]]
    assert kinds[0] == "search" and kinds[-1] == "verify"
    assert any(k in kinds for k in ("in_app", "embedded_free", "external_free"))
    assert body["credits_charged"] == 1
    assert balance(h) == start - 1
    assert "never auto-run" in body["execution_rule"]
    # Idempotent replay: no double charge.
    r = client.post("/tools/my-assistant/execute", headers=h, json={
        "goal": GOAL, "credit_threshold": 1, "confirm_external": True,
        "approved": True, "idempotency_key": key})
    assert r.status_code == 200 and r.json()["charged_now"] is False
    assert balance(h) == start - 1
    realm = client.get("/tools/my-realm", headers=h)
    assert realm.status_code == 200, realm.text
    assert realm.json()["doors"]["my_assistant"] == "/assistant-maker"
    assert "workforce" not in str(realm.json()).lower() or \
        "cannot be commanded" in realm.json()["separation"]


def test_avatar_customization_persists_and_idor_blocked():
    a, b = fresh(), fresh()
    r = client.post("/characters", headers=a, json={
        "name": "Nova Avatar", "role": "assistant",
        "appearance": {"outfit": {"top": "galaxy robe", "outerwear": "nebula cloak"},
                       "effect": {"id": "cosmic", "intensity": 0.8},
                       "voice": {"preset": "warm-narrator"}}})
    assert r.status_code in (200, 201), r.text
    char = r.json()
    cid = char["id"]
    # Persists for owner of the avatar; customization round-trips.
    r = client.get(f"/characters/{cid}", headers=a)
    assert r.status_code == 200, r.text
    assert r.json()["name"] == "Nova Avatar"
    r = client.patch(f"/characters/{cid}", headers=a, json={
        "appearance": {"outfit": {"top": "eclipse gold robe"},
                       "effect": {"id": "gold", "intensity": 0.9},
                       "voice": {"preset": "warm-narrator"}}})
    assert r.status_code == 200, r.text
    assert r.json()["appearance"]["outfit"]["top"] == "eclipse gold robe"
    # IDOR: user B cannot read/patch/delete user A's avatar.
    for method, kwargs in (("get", {}),
                           ("patch", {"json": {"name": "Hijacked"}}),
                           ("delete", {})):
        r = getattr(client, method)(f"/characters/{cid}", headers=b, **kwargs)
        assert r.status_code in (403, 404), (method, r.status_code, r.text)
    # B's realm/library/ledger show none of A's data.
    realm_b = client.get("/tools/my-realm", headers=b).json()
    assert realm_b["my_avatars_characters"] == 0
    lib_b = client.get("/tools/library", headers=b).json()
    assert lib_b["favorites"] == [] and not lib_b.get("collections")
    dash_b = client.get("/creator-commission/dashboard", headers=b).json()
    assert dash_b["creations"] == [] and dash_b["ledger"] == []
    assert "owner" not in dash_b


def test_owner_endpoint_matrix_non_owner_blocked():
    h = fresh()
    owner_paths = [
        ("get", "/tools/owner/control"),
        ("patch", "/tools/owner/control"),
        ("get", "/tools/brain-learning"),
        ("get", "/tools/skills/gaps"),
        ("get", "/creator-commission/owner"),
        ("get", "/owner/overview"),
        ("get", "/owner/flags"),
        ("get", "/owner/moderation"),
        ("get", "/owner/users"),
        ("get", "/owner/approvals"),
    ]
    for method, path in owner_paths:
        kwargs = {"json": {}} if method == "patch" else {}
        r = getattr(client, method)(path, headers=h, **kwargs)
        assert r.status_code in (401, 403), (method, path, r.status_code)
        r = getattr(client, method)(path, **kwargs)
        assert r.status_code in (401, 403), (method, path, r.status_code)


def test_kill_switch_disables_tool_fallback_reroutes_and_audit():
    owner = fresh(OWNER_EMAIL)
    user = fresh()
    inside = free_directory.search(tier="inside", page_size=1)["tools"][0]
    try:
        r = client.patch("/tools/owner/control", headers=owner, json={
            "tools": [inside["name"]], "providers": ["openrouter"],
            "features": [], "learning_paused": False})
        assert r.status_code == 200, r.text
        assert inside["name"].lower() in r.json()["kill_switches"]["tools"]
        # Disabled tool: launch refused, no charge, fallback offered.
        start = balance(user)
        r = client.post("/tools/launch", headers=user, json={
            "url": inside["url"], "action": "open_inside",
            "idempotency_key": f"kill-{uuid.uuid4().hex}"})
        assert r.status_code == 503, r.text
        assert "kill switch" in r.text and "fallback" in r.text.lower()
        assert balance(user) == start
        # Brain fallback reroutes: alternatives + lanes exclude disabled.
        r = client.post("/tools/fallback-plan", headers=user, json={
            "tool_url": inside["url"], "failure_kind": "tool_disabled"})
        assert r.status_code == 200, r.text
        steps = r.json()["steps"]
        assert any(s["kind"] == "alternative_tool" for s in steps)
        lanes = next(s for s in steps if s["kind"] == "provider_lanes")
        assert "openrouter" not in lanes["configured"]
        assert lanes["disabled_by_owner"] == ["openrouter"]
        # Owner control inventory + audit log entry created.
        r = client.get("/tools/owner/control", headers=owner)
        assert r.status_code == 200, r.text
        inv = r.json()
        assert inv["pricing_display"]["plans"][-1]["id"] == "multiverse"
        assert len(inv["pricing_display"]["packs"]) == 10
        assert any(e["action"] == "owner.kill_switches_updated"
                   for e in inv["recent_audit"])
        assert "Workforce" in inv["separation"] or "workforce" in inv["separation"]
        # Learning pause toggle is owner-controlled + audited.
        r = client.patch("/tools/owner/control", headers=owner, json={
            "learning_paused": True})
        assert r.json()["kill_switches"]["learning_paused"] is True
    finally:
        client.patch("/tools/owner/control", headers=owner, json={
            "tools": [], "providers": [], "features": [],
            "learning_paused": False})
    # Switch cleared: launch works again (1 credit).
    start = balance(user)
    r = client.post("/tools/launch", headers=user, json={
        "url": inside["url"], "action": "open_inside",
        "idempotency_key": f"kill-clear-{uuid.uuid4().hex}"})
    assert r.status_code == 200 and r.json()["credits_charged"] == 1
    assert balance(user) == start - 1


def test_owner_free_assistant_and_realm_copy():
    owner = fresh(OWNER_EMAIL)
    r = client.post("/tools/my-assistant/execute", headers=owner, json={
        "goal": GOAL, "credit_threshold": 0, "approved": False,
        "idempotency_key": f"owner-{uuid.uuid4().hex}"})
    assert r.status_code == 200, r.text
    assert r.json()["credits_charged"] == 0
    realm = client.get("/tools/my-realm", headers=owner).json()
    assert realm["owner"] is True
    ui = (ROOT / "apps/web/components/UserRealmClient.tsx").read_text()
    assert "door, not a gate" in ui
    assert "never" in ui and "fake" in ui
    public = (ROOT / "apps/web/app/features/page.tsx").read_text()
    assert "workforce" not in public.lower()
