"""v42 Starstream realtime (Apinator) + Lunachapter narration
(Rewind.ai) env-gated free lanes (Dec 24, 2026).

Both lanes: absent env = honest key-pending fallback, never
faked; no secret/app-id ever leaves the server; realtime never
charges; narration reuses the existing 20-base-credit audiobook
server charge (success-only, idempotent, owner 0, locked 403)
and never auto-pays past the free pool. Channel design is a
fixed 96-bucket pool (<=100 free cap), never a channel per
planet. Provider HTTP is mocked — no live Apinator/Rewind call,
no account created, no spend.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import json
import os
import re
import sys
import uuid

os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
os.environ.setdefault("STRIPE_MOCK_ENABLED", "true")
sys.path.insert(0, os.path.dirname(os.path.dirname(
    os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import db_models as m  # noqa: E402
import main  # noqa: E402
from core import realtime as rt  # noqa: E402
from core import rewind_tts as rw  # noqa: E402
from core.deps import SessionLocal, init_db  # noqa: E402

init_db()
client = TestClient(main.app)
PW = "test-password-123"
APINATOR_ENV = {"APINATOR_APP_ID": "app-123",
                "APINATOR_KEY": "key-abc",
                "APINATOR_SECRET": "secret-xyz",
                "APINATOR_CLUSTER": "us"}


def headers(name="Explorer"):
    email = f"v42-{uuid.uuid4().hex[:12]}@example.com"
    r = client.post("/auth/register",
                    json={"email": email, "password": PW, "name": name})
    assert r.status_code in (200, 201), r.text
    token = r.json().get("token") or r.json().get("access_token")
    h = {"Authorization": f"Bearer {token}"}
    me = client.get("/auth/me", headers=h)
    assert me.status_code == 200, me.text
    return h, me.json()["user"]["id"], email


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    for name in list(APINATOR_ENV) + ["REWIND_API_KEY",
                                      "REWIND_TTS_MODEL"]:
        monkeypatch.delenv(name, raising=False)
    rw.reset_state_for_tests()
    yield
    rw.reset_state_for_tests()


def configure_apinator(monkeypatch):
    for name, value in APINATOR_ENV.items():
        monkeypatch.setenv(name, value)


def make_party(host_uid, member_uid=None, activity="quest"):
    code = "PARTY-" + uuid.uuid4().hex[:6].upper()
    db = SessionLocal()
    try:
        party = m.PartySession(code=code,
                               host_id=uuid.UUID(host_uid),
                               planet_id="app-tool-123",
                               activity_kind=activity)
        db.add(party)
        db.flush()
        db.add(m.PartyMember(party_id=party.id,
                             user_id=uuid.UUID(host_uid),
                             role="host", status="ready"))
        if member_uid:
            db.add(m.PartyMember(party_id=party.id,
                                 user_id=uuid.UUID(member_uid),
                                 role="member", status="ready"))
        db.commit()
        return code
    finally:
        db.close()


def make_royale(creator_uid, player_uid=None):
    code = "ROYALE-" + uuid.uuid4().hex[:6].upper()
    db = SessionLocal()
    try:
        match = m.RoyaleMatch(code=code,
                              created_by=uuid.UUID(creator_uid))
        db.add(match)
        db.flush()
        if player_uid:
            db.add(m.RoyaleMatchPlayer(
                match_id=match.id, user_id=uuid.UUID(player_uid),
                slot=1, status="queued"))
        db.commit()
        return code
    finally:
        db.close()


# --- Starstream: config / buckets ------------------------------------

def test_config_key_pending_no_secret_leak_and_blocked_ids():
    h, uid, _ = headers("Config A")
    r = client.get("/v1/realtime/config", headers=h)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["provider"] == "Apinator"
    assert body["feature"] == "Starstream"
    assert body["state"] == "key-pending" and body["enabled"] is False
    assert body["app_key"] is None and body["cluster"] == "us"
    assert body["caps"] == {"connections": 500,
                            "messages_per_day": 500000,
                            "channels": 100,
                            "presence_per_channel": 500}
    assert body["channel_budget"] == 96
    assert body["blocked_user_ids"] == []
    assert "free" in body["credits_note"]
    assert TestClient(main.app).get(
        "/v1/realtime/config").status_code == 401


def test_config_live_exposes_only_app_key(monkeypatch):
    configure_apinator(monkeypatch)
    h, _, _ = headers("Config B")
    body = client.get("/v1/realtime/config", headers=h).json()
    assert body["state"] == "live" and body["enabled"] is True
    assert body["app_key"] == "key-abc"
    blob = json.dumps(body)
    assert "secret-xyz" not in blob and "app-123" not in blob
    # Invalid cluster -> not configured, honest key-pending.
    monkeypatch.setenv("APINATOR_CLUSTER", "moon")
    body = client.get("/v1/realtime/config", headers=h).json()
    assert body["state"] == "key-pending" and body["app_key"] is None


def test_bucket_determinism_budget_and_pattern():
    assert rt.CHANNEL_BUDGET == 96 <= 100
    assert rt.BUCKETS == {"planet": 48, "party": 16, "royale": 16,
                          "theater": 8, "starphone": 8}
    seen = set()
    for kind, count in rt.BUCKETS.items():
        for i in range(300):
            room = f"room-{i}"
            channel = rt.channel_for(kind, room)
            assert channel == rt.channel_for(kind, room)
            prefix = "private" if kind == "starphone" else "presence"
            assert re.fullmatch(
                rf"{prefix}-starstream-{kind}-\d{{2}}", channel)
            parsed = rt.parse_channel(channel)
            assert parsed[0] == kind and parsed[1] < count
            seen.add(channel)
    assert len(seen) <= 96  # never a channel per room/planet
    assert rt.parse_channel("presence-starstream-planet-48") is None
    assert rt.parse_channel("private-starstream-party-01") is None
    assert rt.parse_channel("presence-evil-planet-01") is None


# --- Starstream: rooms membership -------------------------------------

def test_rooms_membership_party_royale_planet_and_validation():
    host, host_uid, _ = headers("Host")
    member, member_uid, _ = headers("Member")
    outsider, _, _ = headers("Outsider")
    party_code = make_party(host_uid, member_uid)
    royale_code = make_royale(host_uid, member_uid)

    # Key-pending: membership validated, then honest fallback.
    r = client.post("/v1/realtime/rooms", headers=member, json={
        "kind": "party", "room_key": party_code.lower()})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["state"] == "key-pending" and body["enabled"] is False
    assert body["channel"] is None and body["room_token"] is None
    assert body["room_key"] == party_code
    assert body["planet_id"] == "app-tool-123"
    assert body["credits_charged"] == 0

    r = client.post("/v1/realtime/rooms", headers=outsider, json={
        "kind": "party", "room_key": party_code})
    assert r.status_code == 403, r.text
    r = client.post("/v1/realtime/rooms", headers=member, json={
        "kind": "party", "room_key": "PARTY-NOPE99"})
    assert r.status_code == 404, r.text

    r = client.post("/v1/realtime/rooms", headers=member, json={
        "kind": "royale", "room_key": royale_code})
    assert r.status_code == 200, r.text
    r = client.post("/v1/realtime/rooms", headers=outsider, json={
        "kind": "royale", "room_key": royale_code})
    assert r.status_code == 403, r.text
    # Host created the match but holds no seat -> denied (spec:
    # player not left is the membership proof).
    r = client.post("/v1/realtime/rooms", headers=host, json={
        "kind": "royale", "room_key": royale_code})
    assert r.status_code == 403, r.text

    # Theater = watch-party PartySession code, same membership.
    theater_code = make_party(host_uid, member_uid,
                              activity="theater")
    r = client.post("/v1/realtime/rooms", headers=member, json={
        "kind": "theater", "room_key": theater_code})
    assert r.status_code == 200, r.text
    r = client.post("/v1/realtime/rooms", headers=outsider, json={
        "kind": "theater", "room_key": theater_code})
    assert r.status_code == 403, r.text

    # Planet room: canonical id ok, invented id 404.
    r = client.post("/v1/realtime/rooms", headers=outsider, json={
        "kind": "planet", "room_key": "movie-250000"})
    assert r.status_code == 200, r.text
    assert r.json()["planet_id"] == "movie-250000"
    r = client.post("/v1/realtime/rooms", headers=outsider, json={
        "kind": "planet", "room_key": "movie-250001"})
    assert r.status_code == 404, r.text

    # Bad kind / bad room shape -> 422.
    for payload in ({"kind": "guild", "room_key": "abc-123"},
                    {"kind": "party", "room_key": "x"},
                    {"kind": "party", "room_key": "bad key!"},
                    {"kind": "starphone", "room_key": "not-a-uuid"}):
        r = client.post("/v1/realtime/rooms", headers=member,
                        json=payload)
        assert r.status_code == 422, (payload, r.text)


def test_rooms_starphone_participant_only():
    caller, caller_uid, _ = headers("Caller")
    callee, callee_uid, _ = headers("Callee")
    outsider, _, _ = headers("Call Outsider")
    db = SessionLocal()
    try:
        call = m.StarphoneCall(caller_id=uuid.UUID(caller_uid),
                               callee_id=uuid.UUID(callee_uid),
                               members=[caller_uid, callee_uid])
        db.add(call)
        db.commit()
        call_id = str(call.id)
    finally:
        db.close()
    r = client.post("/v1/realtime/rooms", headers=callee, json={
        "kind": "starphone", "room_key": call_id})
    assert r.status_code == 200, r.text
    r = client.post("/v1/realtime/rooms", headers=outsider, json={
        "kind": "starphone", "room_key": call_id})
    assert r.status_code == 403, r.text
    r = client.post("/v1/realtime/rooms", headers=caller, json={
        "kind": "starphone", "room_key": str(uuid.uuid4())})
    assert r.status_code == 404, r.text


# --- Starstream: channel auth ------------------------------------------

def test_auth_env_absent_503(monkeypatch):
    h, _, _ = headers("Auth Pending")
    r = client.post("/v1/realtime/auth", headers=h, json={
        "socket_id": "123.456",
        "channel_name": "presence-starstream-planet-01"})
    assert r.status_code == 503, r.text
    assert r.json()["state"] == "key-pending"
    assert r.json()["credits_charged"] == 0


def test_auth_presence_hmac_no_email_visible_false(monkeypatch):
    configure_apinator(monkeypatch)
    h, uid, email = headers("Visible Name")
    room = client.post("/v1/realtime/rooms", headers=h, json={
        "kind": "planet", "room_key": "app-tool-123",
        "visible": False}).json()
    assert room["state"] == "live" and room["channel"]
    assert room["app_key"] == "key-abc"
    assert "secret-xyz" not in json.dumps(room)
    r = client.post(
        "/v1/realtime/auth",
        headers={**h, "X-Starstream-Room": room["room_token"]},
        json={"socket_id": "123.456",
              "channel_name": room["channel"]})
    assert r.status_code == 200, r.text
    body = r.json()
    channel_data = body["channel_data"]
    # Documented formula verifies exactly.
    expected = "key-abc:" + hmac.new(
        b"secret-xyz",
        f"123.456:{room['channel']}:{channel_data}".encode(),
        hashlib.sha256).hexdigest()
    assert body["auth"] == expected
    parsed = json.loads(channel_data)
    assert parsed["user_id"] == uid
    info = parsed["user_info"]
    assert info["name"] == "Visible Name"
    assert info["room"] == "app-tool-123"
    assert info["planet_id"] == "app-tool-123"
    assert info["visible"] is False  # appear-offline carried
    assert email not in channel_data and "@" not in channel_data

    # Tampered token -> 403; wrong channel -> 403; other user -> 403.
    bad = room["room_token"][:-2] + "00"
    r = client.post(
        "/v1/realtime/auth",
        headers={**h, "X-Starstream-Room": bad},
        json={"socket_id": "123.456",
              "channel_name": room["channel"]})
    assert r.status_code == 403, r.text
    other_channel = rt.channel_for("planet", "movie-7")
    if other_channel == room["channel"]:
        other_channel = rt.channel_for("planet", "movie-8")
    r = client.post(
        "/v1/realtime/auth",
        headers={**h, "X-Starstream-Room": room["room_token"]},
        json={"socket_id": "123.456",
              "channel_name": other_channel})
    assert r.status_code == 403, r.text
    h2, _, _ = headers("Token Thief")
    r = client.post(
        "/v1/realtime/auth",
        headers={**h2, "X-Starstream-Room": room["room_token"]},
        json={"socket_id": "123.456",
              "channel_name": room["channel"]})
    assert r.status_code == 403, r.text
    # No token at all -> 403; off-pattern channel -> 403.
    r = client.post("/v1/realtime/auth", headers=h, json={
        "socket_id": "123.456", "channel_name": room["channel"]})
    assert r.status_code == 403, r.text
    r = client.post(
        "/v1/realtime/auth",
        headers={**h, "X-Starstream-Room": room["room_token"]},
        json={"socket_id": "123.456",
              "channel_name": "presence-secret-room"})
    assert r.status_code == 403, r.text


def test_auth_private_starphone_no_channel_data(monkeypatch):
    configure_apinator(monkeypatch)
    caller, caller_uid, _ = headers("Priv Caller")
    callee, callee_uid, _ = headers("Priv Callee")
    db = SessionLocal()
    try:
        call = m.StarphoneCall(caller_id=uuid.UUID(caller_uid),
                               callee_id=uuid.UUID(callee_uid))
        db.add(call)
        db.commit()
        call_id = str(call.id)
    finally:
        db.close()
    room = client.post("/v1/realtime/rooms", headers=caller, json={
        "kind": "starphone", "room_key": call_id}).json()
    assert room["channel"].startswith(
        "private-starstream-starphone-")
    r = client.post(
        "/v1/realtime/auth",
        headers={**caller, "X-Starstream-Room": room["room_token"]},
        json={"socket_id": "9.9", "channel_name": room["channel"]})
    assert r.status_code == 200, r.text
    assert "channel_data" not in r.json()
    expected = "key-abc:" + hmac.new(
        b"secret-xyz", f"9.9:{room['channel']}".encode(),
        hashlib.sha256).hexdigest()
    assert r.json()["auth"] == expected


def test_publish_nudge_noop_absent_and_signing(monkeypatch):
    assert rt.publish_nudge("party", "PARTY-ABC123",
                            "party.started", {"seq": 3}) is False
    configure_apinator(monkeypatch)
    captured = {}

    class FakeResp:
        status_code = 200

    def fake_post(url, content=None, headers=None, timeout=None):
        captured.update(url=url, content=content,
                        headers=headers, timeout=timeout)
        return FakeResp()

    monkeypatch.setattr(rt.httpx, "post", fake_post)
    assert rt.publish_nudge(
        "party", "PARTY-ABC123", "party.started",
        {"seq": 3, "payload": {"secret": "x"},
         "note": "y" * 500}) is True
    assert captured["url"] == (
        "https://ws-us.apinator.io/apps/app-123/events")
    assert captured["timeout"] == 2.0
    body = json.loads(captured["content"])
    assert body["channel"] == rt.channel_for("party", "PARTY-ABC123")
    assert body["name"] == "party.started"
    data = json.loads(body["data"])
    assert data["room"] == "PARTY-ABC123" and data["seq"] == 3
    assert "payload" not in data and "note" not in data
    headers_sent = captured["headers"]
    assert headers_sent["X-Realtime-Key"] == "key-abc"
    ts = headers_sent["X-Realtime-Timestamp"]
    md5_hex = hashlib.md5(captured["content"]).hexdigest()
    expected = hmac.new(
        b"secret-xyz",
        f"{ts}\nPOST\n/apps/app-123/events\n{md5_hex}".encode(),
        hashlib.sha256).hexdigest()
    assert headers_sent["X-Realtime-Signature"] == expected
    # Provider failure never raises.
    def boom(*a, **k):
        raise RuntimeError("down")
    monkeypatch.setattr(rt.httpx, "post", boom)
    assert rt.publish_nudge("party", "PARTY-ABC123",
                            "party.started") is False
    assert rt.publish_nudge("guild", "x", "party.started") is False


# --- Rewind narration ---------------------------------------------------

def test_narration_status_and_estimate_math():
    h, _, _ = headers("Narrator")
    body = client.get("/v1/narration/status", headers=h).json()
    assert body["provider"] == "Rewind.ai"
    assert body["feature"] == "Lunachapter Tales narration"
    assert body["state"] == "key-pending"
    assert body["model"] == "hexgrad/kokoro-82m"
    assert body["voice"] == "af_heart"
    assert body["daily_free_tokens"] == 5000
    assert body["self_budget"] == 4500
    assert body["estimated_used_today"] == 0
    assert body["estimated_remaining"] == 4500
    assert "unverified" in body["estimate_note"]
    assert "Apache-2.0" in body["commercial_note"]
    assert "sent to Rewind.ai" in body["privacy_note"]
    assert body["fallback"] == "browser/CPU voice"
    assert TestClient(main.app).get(
        "/v1/narration/status").status_code == 401

    text = "One small chapter. " * 10  # 190 chars normalized
    r = client.post("/v1/narration/estimate", headers=h,
                    json={"text": text})
    assert r.status_code == 200, r.text
    est = r.json()
    assert est["chars"] == len(" ".join(text.split()))
    assert est["estimated_tokens"] == est["chars"]
    assert est["chunks"] == 1 and est["fits_today"] is True
    assert est["remaining"] == 4500 and est["credits_charged"] == 0
    big = "Word " * 2000  # ~10k chars > self-budget
    est = client.post("/v1/narration/estimate", headers=h,
                      json={"text": big}).json()
    assert est["fits_today"] is False and est["chunks"] > 1
    r = client.post("/v1/narration/estimate", headers=h, json={
        "text": "hi", "voice": "PAID-VOICE!"})
    assert r.status_code == 422, r.text


def test_chunking_sentence_aware_bounds():
    text = ("The moon rose over Lunachapter. " * 40
            + "Then silence! " * 40)
    chunks = rw.chunk_text(text)
    assert len(chunks) > 1
    assert all(0 < len(c) <= 900 for c in chunks)
    # No sentence is split mid-way when it fits a chunk.
    assert all(c.endswith((".", "!")) for c in chunks)
    long_sentence = " ".join(["word"] * 500) + "."
    chunks = rw.chunk_text(long_sentence)
    assert all(len(c) <= 900 for c in chunks)
    assert rw.chunk_text("   ") == []
    assert rw.chunk_text("x" * 2000) == ["x" * 900, "x" * 900,
                                         "x" * 200]


def test_synthesize_key_pending_and_rights_required():
    h, uid, _ = headers("Pending Narrator")
    r = client.post("/v1/narration/synthesize", headers=h, json={
        "text": "A chapter.", "rights_attested": False})
    assert r.status_code == 422, r.text
    r = client.post("/v1/narration/synthesize", headers=h, json={
        "text": "A chapter."})
    assert r.status_code == 422, r.text
    r = client.post("/v1/narration/synthesize", headers=h, json={
        "text": "A chapter.", "rights_attested": True})
    assert r.status_code == 503, r.text
    assert r.json()["state"] == "key-pending"
    assert r.json()["fallback"] == "browser/CPU voice"
    assert r.json()["credits_charged"] == 0
    db = SessionLocal()
    try:
        spends = db.query(m.CreditLedgerEntry).filter(
            m.CreditLedgerEntry.user_id == uuid.UUID(uid),
            m.CreditLedgerEntry.amount < 0).count()
        assert spends == 0
    finally:
        db.close()


def test_synthesize_over_budget_queued_no_provider_call(monkeypatch):
    monkeypatch.setenv("REWIND_API_KEY", "rw-test")
    calls = []
    monkeypatch.setattr(rw, "call_provider",
                        lambda t, v: calls.append(t) or (b"x",
                                                         "audio/mpeg"))
    h, uid, _ = headers("Big Chapter")
    text = "A very long sentence here. " * 300  # ~8.4k chars
    r = client.post("/v1/narration/synthesize", headers=h, json={
        "text": text, "rights_attested": True,
        "idempotency_key": "big-1"})
    assert r.status_code == 429, r.text
    body = r.json()
    assert body["state"] == "queued-next-reset"
    assert body["estimated_tokens"] > body["remaining"] == 4500
    assert body["credits_charged"] == 0
    assert calls == []  # no partial spend of the pool
    assert rw.used_today() == 0


def test_synthesize_success_cache_idempotent_charge(monkeypatch):
    monkeypatch.setenv("REWIND_API_KEY", "rw-test")
    calls = []

    def fake_provider(text, voice):
        calls.append((text, voice))
        return b"FAKE-MP3:" + text.encode(), "audio/mpeg"

    monkeypatch.setattr(rw, "call_provider", fake_provider)
    h, uid, _ = headers("Chapter One")
    text = "The lantern lit the harbor. Gody smiled."
    payload = {"text": text, "rights_attested": True,
               "title": "Chapter One", "idempotency_key": "chap-1"}
    r = client.post("/v1/narration/synthesize", headers=h,
                    json=payload)
    assert r.status_code == 200, r.text
    assert r.content.startswith(b"FAKE-MP3:")
    assert r.headers["content-type"].startswith("audio/mpeg")
    assert r.headers["x-narration-provider"] == "Rewind.ai"
    assert r.headers["x-narration-model"] == "hexgrad/kokoro-82m"
    assert r.headers["x-narration-cache"] == "miss"
    assert int(r.headers["x-narration-estimated-tokens"]) == len(text)
    # Existing policy: audiobook 20 base, trial rate 0.25 -> 5.
    assert r.headers["x-credits-charged"] == "5"
    assert len(calls) == 1 and calls[0][1] == "af_heart"
    assert rw.used_today() == len(text)

    # Replay same key: cache hit, no provider call, usage counted
    # once, no second charge.
    r2 = client.post("/v1/narration/synthesize", headers=h,
                     json=payload)
    assert r2.status_code == 200 and r2.content == r.content
    assert r2.headers["x-narration-cache"] == "hit"
    assert r2.headers["x-credits-charged"] == "5"
    assert r2.headers["x-credits-charged-now"] == "false"
    assert len(calls) == 1
    assert rw.used_today() == len(text)
    db = SessionLocal()
    try:
        spends = db.query(m.CreditLedgerEntry).filter(
            m.CreditLedgerEntry.user_id == uuid.UUID(uid),
            m.CreditLedgerEntry.amount < 0).all()
        assert len(spends) == 1 and spends[0].amount == -5
    finally:
        db.close()
    status = client.get("/v1/narration/status", headers=h).json()
    assert status["state"] == "live"
    assert status["estimated_used_today"] == len(text)
    assert status["estimated_remaining"] == 4500 - len(text)


def test_synthesize_provider_quota_queued_uncharged(monkeypatch):
    monkeypatch.setenv("REWIND_API_KEY", "rw-test")

    def quota(text, voice):
        raise rw.RewindError("quota exceeded", status=429,
                             quota=True)

    monkeypatch.setattr(rw, "call_provider", quota)
    h, uid, _ = headers("Quota Chapter")
    r = client.post("/v1/narration/synthesize", headers=h, json={
        "text": "Short chapter.", "rights_attested": True,
        "idempotency_key": "quota-1"})
    assert r.status_code == 429, r.text
    assert r.json()["state"] == "queued-next-reset"
    assert r.json()["credits_charged"] == 0
    assert rw.used_today() == 0

    def broken(text, voice):
        raise rw.RewindError("upstream exploded", status=500)

    monkeypatch.setattr(rw, "call_provider", broken)
    r = client.post("/v1/narration/synthesize", headers=h, json={
        "text": "Short chapter.", "rights_attested": True,
        "idempotency_key": "quota-2"})
    assert r.status_code == 502, r.text
    assert r.json()["state"] == "provider-error"
    assert r.json()["credits_charged"] == 0
    db = SessionLocal()
    try:
        spends = db.query(m.CreditLedgerEntry).filter(
            m.CreditLedgerEntry.user_id == uuid.UUID(uid),
            m.CreditLedgerEntry.amount < 0).count()
        assert spends == 0
    finally:
        db.close()


def test_synthesize_midway_quota_caches_completed(monkeypatch):
    monkeypatch.setenv("REWIND_API_KEY", "rw-test")
    calls = []

    def flaky(text, voice):
        calls.append(text)
        if len(calls) == 2:
            raise rw.RewindError("quota", status=429, quota=True)
        return b"AUDIO", "audio/mpeg"

    monkeypatch.setattr(rw, "call_provider", flaky)
    h, _, _ = headers("Two Chunks")
    text = ("First part of the tale unfolds slowly here. " * 25
            + "Second part follows after. " * 25)
    assert len(rw.chunk_text(text)) == 2
    r = client.post("/v1/narration/synthesize", headers=h, json={
        "text": text, "rights_attested": True,
        "idempotency_key": "two-1"})
    assert r.status_code == 429, r.text
    assert r.json()["completed_chunks"] == 1
    assert r.json()["credits_charged"] == 0
    used_after_fail = rw.used_today()
    assert used_after_fail == len(rw.chunk_text(text)[0])

    # Resume: first chunk from cache (no re-spend), second fresh.
    calls.clear()
    monkeypatch.setattr(
        rw, "call_provider",
        lambda t, v: calls.append(t) or (b"AUDIO2", "audio/mpeg"))
    r = client.post("/v1/narration/synthesize", headers=h, json={
        "text": text, "rights_attested": True,
        "idempotency_key": "two-1"})
    assert r.status_code == 200, r.text
    assert r.headers["x-narration-cache"] == "partial"
    assert len(calls) == 1
    assert rw.used_today() == used_after_fail + len(calls[0])


def test_synthesize_locked_403_owner_zero(monkeypatch):
    monkeypatch.setenv("REWIND_API_KEY", "rw-test")
    calls = []
    monkeypatch.setattr(
        rw, "call_provider",
        lambda t, v: calls.append(t) or (b"AUDIO", "audio/mpeg"))
    locked, locked_uid, _ = headers("Locked Narrator")
    owner, owner_uid, _ = headers("Owner Narrator")
    db = SessionLocal()
    try:
        user = db.get(m.User, uuid.UUID(locked_uid))
        user.trial_ends_at = (dt.datetime.now(dt.timezone.utc)
                              - dt.timedelta(days=1))
        own = db.get(m.User, uuid.UUID(owner_uid))
        own.role = "owner"
        db.commit()
    finally:
        db.close()
    r = client.post("/v1/narration/synthesize", headers=locked,
                    json={"text": "Locked chapter.",
                          "rights_attested": True})
    assert r.status_code == 403, r.text
    assert calls == []  # blocked before provider spend
    r = client.post("/v1/narration/synthesize", headers=owner,
                    json={"text": "Owner chapter.",
                          "rights_attested": True,
                          "idempotency_key": "owner-1"})
    assert r.status_code == 200, r.text
    assert r.headers["x-credits-charged"] == "0"
    # Reads stay available while locked.
    assert client.get("/v1/narration/status",
                      headers=locked).status_code == 200


def test_rewind_call_provider_wire_shape(monkeypatch):
    monkeypatch.setenv("REWIND_API_KEY", "rw-secret")
    captured = {}

    class FakeResp:
        status_code = 200
        content = b"MP3BYTES"
        headers = {"content-type": "audio/mpeg"}

    def fake_post(url, headers=None, json=None, timeout=None):
        captured.update(url=url, headers=headers, json=json)
        return FakeResp()

    monkeypatch.setattr(rw.httpx, "post", fake_post)
    audio, content_type = rw.call_provider("Hello moon.", "af_heart")
    assert audio == b"MP3BYTES" and content_type == "audio/mpeg"
    assert captured["url"] == "https://api.rewind.ai/v1/tts/"
    assert captured["headers"]["Authorization"] == "Bearer rw-secret"
    assert captured["json"] == {"model": "hexgrad/kokoro-82m",
                                "voice": "af_heart",
                                "input": "Hello moon."}

    class JsonError:
        status_code = 429
        content = b"{}"
        headers = {"content-type": "application/json"}
        text = "{}"

        def json(self):
            return {"error": {"message": "daily quota exceeded"}}

    monkeypatch.setattr(rw.httpx, "post",
                        lambda *a, **k: JsonError())
    with pytest.raises(rw.RewindError) as excinfo:
        rw.call_provider("Hello.", "af_heart")
    assert excinfo.value.quota is True
