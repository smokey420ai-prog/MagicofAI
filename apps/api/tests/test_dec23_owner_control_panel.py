"""Owner Control Panel aggregate (Dec 23, 2026).

GET /owner/control-panel is owner-only, read-only, and secret-free:
anon/non-owner are blocked, the owner gets money/control/systems/
people sections with estimates and not-connected items labelled, no
secret-looking values appear anywhere in the payload, preparing a
withdrawal only creates a pending record, and approving it without
the owner passkey is rejected with the record left pending.
Temp SQLite only; the Stripe secret key is blanked via monkeypatch
so the aggregate can never make a live Stripe call from tests.
"""
from __future__ import annotations

import json
import os
import re
import sys
import tempfile
import uuid

os.environ.setdefault(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(tempfile.mkdtemp(), "control-panel.db"))
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from core.config import settings  # noqa: E402
from core.deps import get_db, init_db  # noqa: E402
from core.passkey import hash_passkey  # noqa: E402
import db_models as m  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
SECRET_SENTINEL = "sk_live_sentinel_should_never_appear"


def register(email: str) -> dict:
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": "Panel"})
    if r.status_code == 409:
        r = client.post("/auth/login", json={"email": email, "password": PW})
    assert r.status_code in (200, 201), r.text
    tok = r.json().get("access_token") or r.json().get("token")
    if not tok:
        r = client.post("/auth/login", json={"email": email, "password": PW})
        tok = r.json().get("access_token") or r.json().get("token")
    return {"Authorization": f"Bearer {tok}"}


def owner_headers() -> dict:
    return register("smokey420ai@gmail.com")


def fresh_user_headers() -> dict:
    return register(f"panel-{uuid.uuid4().hex[:10]}@example.com")


def _seed_secret_setting() -> None:
    db = next(get_db())
    try:
        for key, value in (("demo_api_key", SECRET_SENTINEL),
                           ("announcement_text", "hello owners")):
            row = (db.query(m.SystemSetting)
                   .filter(m.SystemSetting.key == key).first())
            if row is None:
                db.add(m.SystemSetting(key=key, value=value))
            else:
                row.value = value
        db.commit()
    finally:
        db.close()


def test_control_panel_anon_and_non_owner_blocked(monkeypatch):
    monkeypatch.setattr(settings, "STRIPE_SECRET_KEY", "")
    user = fresh_user_headers()
    client.cookies.clear()  # anon = no session cookie, no bearer
    r = client.get("/owner/control-panel")
    assert r.status_code in (401, 403), r.status_code
    r = client.get("/owner/control-panel", headers=user)
    assert r.status_code == 403, (r.status_code, r.text[:200])


def test_control_panel_owner_sections_and_no_secrets(monkeypatch):
    monkeypatch.setattr(settings, "STRIPE_SECRET_KEY", "")
    _seed_secret_setting()
    r = client.get("/owner/control-panel", headers=owner_headers())
    assert r.status_code == 200, r.text[:400]
    payload = r.json()
    for section in ("money", "control", "systems", "people"):
        assert section in payload, section
        assert payload[section].get("status") != "unavailable", (
            section, payload[section])
    assert payload["health"]["status"] == "ok"
    assert payload["version_label"]

    money = payload["money"]
    # Stripe key blanked -> honest not_connected, never a faked balance.
    assert money["stripe"]["status"] == "not_connected"
    assert "available" not in money["stripe"]
    # MRR is an explicitly labelled estimate with its method.
    mrr = money["subscribers"]["mrr_estimate"]
    assert mrr["label"] == "estimate" and "Estimate" in mrr["note"]
    assert money["withdrawals"]["by_status"] is not None
    assert "8365" in money["withdrawals"]["note"]

    control = payload["control"]
    settings_by_key = {s["key"]: s for s in control["settings"]["items"]}
    assert settings_by_key["demo_api_key"]["value"] == "[redacted]"
    assert settings_by_key["demo_api_key"]["redacted"] is True
    assert settings_by_key["announcement_text"]["value"] == "hello owners"
    assert "not" in control["settings"]["enforcement_note"]

    systems = payload["systems"]
    assert systems["directory"]["grand_total"] > 0
    assert systems["directory"]["skills"]["taxonomy"]
    assert systems["brain"]["core_count"] > 0
    slots = systems["provider_key_slots"]["slots"]
    assert slots, "provider key slots must be listed by name"
    for slot in slots:
        for env_var in slot["env_vars"]:
            assert isinstance(env_var["present"], bool)
            assert set(env_var) == {"name", "present"}  # never a value
    assert systems["backup"]["status"] in (
        "local_records_only", "not_connected")
    assert payload["people"]["users"]["total"] >= 1

    # Whole-payload secret scan: no secret-shaped values anywhere.
    blob = json.dumps(payload)
    assert SECRET_SENTINEL not in blob
    for pattern in (r"sk_live_[A-Za-z0-9]", r"sk_test_[A-Za-z0-9]",
                    r"whsec_[A-Za-z0-9]", r"ghp_[A-Za-z0-9]",
                    r"-----BEGIN", r"scrypt\$[0-9a-f]+\$"):
        assert not re.search(pattern, blob), pattern

    def walk(node, path=""):
        if isinstance(node, dict):
            for key, value in node.items():
                if re.search(r"(password|passkey|secret_key|api_key|"
                             r"access_token|refresh_token|private_key)",
                             key, re.IGNORECASE):
                    assert value in (None, True, False, "[redacted]") or \
                        isinstance(value, (int, float)), (path, key, value)
                walk(value, f"{path}.{key}")
        elif isinstance(node, list):
            for i, item in enumerate(node):
                walk(item, f"{path}[{i}]")

    walk(payload)


def test_withdrawal_prepare_pending_and_approve_needs_passkey(monkeypatch):
    monkeypatch.setattr(settings, "STRIPE_SECRET_KEY", "")
    monkeypatch.setattr(
        settings, "WITHDRAWAL_PASSKEY_HASH",
        hash_passkey("1234", "00112233445566778899aabbccddeeff"))
    owner_direct = owner_headers()
    # Withdrawals are Sovereign-only: direct owner route denied,
    # scoped owner (step-up confirmed) may prepare.
    r = client.post("/owner-assistant/scope", headers=owner_direct, json={
        "confirm": True, "scopes": ["finance", "withdrawals"]})
    assert r.status_code == 200, r.text
    owner = {**owner_direct,
             "X-Owner-Assistant-Scope": r.json()["scope_token"]}
    user = fresh_user_headers()

    # Non-owner cannot even prepare one.
    r = client.post("/owner/withdrawals", headers=user, json={
        "amount_cents": 500, "destination": "Stripe business account",
        "destination_type": "stripe_business"})
    assert r.status_code == 403, (r.status_code, r.text[:200])

    # Direct owner without Sovereign scope: denied step-up.
    r = client.post("/owner/withdrawals", headers=owner_direct, json={
        "amount_cents": 12345, "destination": "Stripe business account",
        "destination_type": "stripe_business"})
    assert r.status_code == 403, (r.status_code, r.text[:200])
    # Owner through Sovereign prepares: pending only, no money moves.
    r = client.post("/owner/withdrawals", headers=owner, json={
        "amount_cents": 12345, "destination": "Stripe business account",
        "destination_type": "stripe_business"})
    assert r.status_code == 200, r.text[:300]
    withdrawal = r.json()
    assert withdrawal["status"] == "pending"
    wid = withdrawal["id"]

    # It shows up in the aggregate as pending.
    panel = client.get("/owner/control-panel", headers=owner).json()
    recent = panel["money"]["withdrawals"]["recent"]
    assert any(w["id"] == wid and w["status"] == "pending"
               for w in recent)

    # Approve without passkey: rejected, still pending.
    r = client.patch(f"/owner/withdrawals/{wid}", headers=owner,
                     json={"status": "approved"})
    assert r.status_code == 403, (r.status_code, r.text[:200])
    # Approve with the wrong passkey: rejected, still pending.
    r = client.patch(f"/owner/withdrawals/{wid}", headers=owner,
                     json={"status": "approved", "passkey": "9999"})
    assert r.status_code == 403, (r.status_code, r.text[:200])

    rows = client.get("/owner/withdrawals", headers=owner).json()
    mine = [w for w in rows if w["id"] == wid]
    assert mine and mine[0]["status"] == "pending"
    # Deliberately NOT approved here: approval + Stripe payout execution
    # is James's live action, never a test's.
