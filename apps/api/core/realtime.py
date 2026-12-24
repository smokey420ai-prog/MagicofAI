"""Starstream realtime presence/nudges via Apinator (v42).

Provider named honestly: Apinator (free tier verified Dec 24, 2026:
500 connections, 500K messages/day, 100 channels, 500 presence
members per channel). Env-gated: APINATOR_APP_ID / APINATOR_KEY /
APINATOR_SECRET (+ APINATOR_CLUSTER us|eu, default us). Absent env
= state "key-pending" and honest polling fallback; nothing here
ever fakes a live connection, and realtime never charges or grants
credits (presence is a free social-safety exception).

CHANNEL CAP DESIGN (hard bound, never a channel per planet):
rooms hash deterministically into a fixed bucket pool totalling
96 channels ever (under the 100 free-tier cap, 4 spare):
  planet 48 · party 16 · royale 16 · theater 8 · starphone 8
Names: presence-starstream-{kind}-{bucket:02d} (starphone is
private-starstream-starphone-{bucket:02d}); bucket =
sha256("{kind}:{room_key}") % buckets[kind]. Many rooms share one
bucket channel, so every payload carries its room key and clients
MUST filter events/presence by room (and by blocked_user_ids from
GET /v1/realtime/config). Presence user_info carries only display
name, room, kind, planet_id (planet-level, never exact location)
and visible — never email or real name beyond the display name.

Appear-offline (visible=false): the member is still signed into
the presence channel (so they can receive) with
user_info.visible=false; the frontend filters them from every
roster and never renders them. HONEST LIMIT: Apinator's raw
roster technically contains them — a modified client could see
the display name/room of an appear-offline member sharing the
bucket. Client filtering is the enforcement; do not claim more.

Apinator wire formats (verified docs Dec 24, 2026):
- Channel auth: auth = "{KEY}:{HMAC_SHA256(secret,
  socket_id:channel_name[:channel_data])}" hex; presence
  channel_data is JSON {"user_id": ..., "user_info": {...}} and
  the exact string returned must be forwarded by the client.
- Server publish: POST https://ws-{cluster}.apinator.io/apps/
  {app_id}/events, headers X-Realtime-Key / X-Realtime-Timestamp
  / X-Realtime-Signature where signature = HMAC_SHA256(secret,
  "{ts}\\nPOST\\n/apps/{app_id}/events\\n{md5hex(body) or empty}"),
  body {"channel", "name", "data": JSON-string}.

Room tokens: POST /v1/realtime/rooms proves membership server-
side and mints base64url(json{uid,kind,room,channel,visible,
planet_id,exp}) + "." + HMAC_SHA256(derived key, payload), where
the derived key is HMAC_SHA256(APINATOR_SECRET,
"starstream-room-token-v1") so the raw provider secret is never
the token key. The client SDK's auth request body carries only
socket_id/channel_name, so the frontend sends the token via
authHeaders as X-Starstream-Room (the web proxy forwards it;
coordinator wiring) and POST /v1/realtime/auth verifies it.

publish_nudge is a transport hint only ("room changed, refetch"):
the DB append-only boards/signals stay the truth and polling
remains the fallback. It is best-effort, never raises, no-ops
False when env is absent, and carries no private content (room
key, event kind, seq/status scalars only — never message text,
signal payloads, or names). Wire points pass background=True so
a slow provider never blocks a board/match/call lock; HONEST
LIMIT: on serverless a background thread may be frozen after the
response, so a nudge can be lost — polling catches up, which is
why nudges must never carry state clients cannot refetch.
"""
from __future__ import annotations

import base64
import datetime as dt
import hashlib
import hmac
import json
import os
import re
import threading
import time

import httpx

PROVIDER = "Apinator"
FEATURE = "Starstream"
CAPS = {"connections": 500, "messages_per_day": 500_000,
        "channels": 100, "presence_per_channel": 500}
BUCKETS = {"planet": 48, "party": 16, "royale": 16,
           "theater": 8, "starphone": 8}
CHANNEL_BUDGET = sum(BUCKETS.values())  # 96 <= 100 free-tier cap
KINDS = tuple(BUCKETS)
ROOM_TOKEN_TTL_SECONDS = 2 * 60 * 60
_CHANNEL_RE = re.compile(
    r"^(presence|private)-starstream-"
    r"(planet|party|royale|theater|starphone)-(\d{2})$")
_EVENT_RE = re.compile(r"^[a-z][a-z0-9_.-]{0,63}$")


def _env(name: str) -> str:
    return (os.environ.get(name) or "").strip()


def cluster() -> str:
    raw = _env("APINATOR_CLUSTER").lower()
    return raw if raw in ("us", "eu") else "us"


def configured() -> bool:
    """All three credentials present and cluster valid (us|eu)."""
    raw_cluster = _env("APINATOR_CLUSTER").lower()
    if raw_cluster and raw_cluster not in ("us", "eu"):
        return False
    return bool(_env("APINATOR_APP_ID") and _env("APINATOR_KEY")
                and _env("APINATOR_SECRET"))


def state() -> str:
    return "live" if configured() else "key-pending"


def app_key() -> str | None:
    """Public client key, only when fully configured. The app id
    and secret never leave the server."""
    return _env("APINATOR_KEY") if configured() else None


def bucket_for(kind: str, room_key: str) -> int:
    digest = hashlib.sha256(
        f"{kind}:{room_key}".encode()).hexdigest()
    return int(digest, 16) % BUCKETS[kind]


def channel_for(kind: str, room_key: str) -> str:
    prefix = "private" if kind == "starphone" else "presence"
    return (f"{prefix}-starstream-{kind}-"
            f"{bucket_for(kind, room_key):02d}")


def parse_channel(channel_name: str) -> tuple[str, int] | None:
    """(kind, bucket) if the name is one of our 96 channels."""
    match = _CHANNEL_RE.match(channel_name or "")
    if not match:
        return None
    prefix, kind, bucket = match.group(1), match.group(2), \
        int(match.group(3))
    if (kind == "starphone") != (prefix == "private"):
        return None
    if bucket >= BUCKETS[kind]:
        return None
    return kind, bucket


# --- room tokens ----------------------------------------------------

def _token_key() -> bytes:
    return hmac.new(_env("APINATOR_SECRET").encode(),
                    b"starstream-room-token-v1",
                    hashlib.sha256).digest()


def mint_room_token(*, uid: str, kind: str, room: str, channel: str,
                    visible: bool, planet_id: str | None) -> str:
    payload = {
        "uid": str(uid), "kind": kind, "room": room,
        "channel": channel, "visible": bool(visible),
        "planet_id": planet_id or None,
        "exp": int(time.time()) + ROOM_TOKEN_TTL_SECONDS,
    }
    raw = base64.urlsafe_b64encode(json.dumps(
        payload, separators=(",", ":"), sort_keys=True
    ).encode()).decode().rstrip("=")
    sig = hmac.new(_token_key(), raw.encode(),
                   hashlib.sha256).hexdigest()
    return f"{raw}.{sig}"


def verify_room_token(token: str) -> dict | None:
    """Payload dict, or None for malformed/tampered/expired."""
    if not token or "." not in token or not configured():
        return None
    raw, _, sig = token.partition(".")
    expected = hmac.new(_token_key(), raw.encode(),
                        hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        padded = raw + "=" * (-len(raw) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded))
    except Exception:
        return None
    if not isinstance(payload, dict):
        return None
    if int(payload.get("exp") or 0) <= int(time.time()):
        return None
    return payload


# --- Apinator channel auth ------------------------------------------

def sign_channel_auth(socket_id: str, channel_name: str,
                      channel_data: str | None = None) -> str:
    """auth = "KEY:HMAC_SHA256(secret, socket:channel[:data])"."""
    to_sign = f"{socket_id}:{channel_name}"
    if channel_data is not None:
        to_sign += f":{channel_data}"
    sig = hmac.new(_env("APINATOR_SECRET").encode(),
                   to_sign.encode(), hashlib.sha256).hexdigest()
    return f"{_env('APINATOR_KEY')}:{sig}"


def presence_channel_data(*, user_id: str, name: str, room: str,
                          kind: str, planet_id: str | None,
                          visible: bool) -> str:
    """Exact JSON string the client forwards verbatim. Display
    name + room + planet-level id only; no email, no location."""
    info: dict = {"name": name, "room": room, "kind": kind,
                  "visible": bool(visible)}
    if planet_id:
        info["planet_id"] = planet_id
    return json.dumps({"user_id": str(user_id), "user_info": info},
                      separators=(",", ":"), sort_keys=True)


# --- server publish (nudges) ----------------------------------------

def _publish_headers(body: bytes, ts: str) -> dict:
    app_id = _env("APINATOR_APP_ID")
    md5_hex = hashlib.md5(body).hexdigest() if body else ""
    to_sign = f"{ts}\nPOST\n/apps/{app_id}/events\n{md5_hex}"
    sig = hmac.new(_env("APINATOR_SECRET").encode(),
                   to_sign.encode(), hashlib.sha256).hexdigest()
    return {"X-Realtime-Key": _env("APINATOR_KEY"),
            "X-Realtime-Timestamp": ts,
            "X-Realtime-Signature": sig,
            "Content-Type": "application/json"}


def _safe_extra(data: dict | None) -> dict:
    """Small scalar hints only (seq/status/counts). Anything
    nested, long, or non-scalar is dropped so a nudge can never
    leak private content onto a shared bucket channel."""
    out: dict = {}
    for key, value in list((data or {}).items())[:8]:
        if not isinstance(key, str) or len(key) > 32:
            continue
        if isinstance(value, bool) or value is None:
            out[key] = value
        elif isinstance(value, (int, float)):
            out[key] = value
        elif isinstance(value, str) and len(value) <= 64:
            out[key] = value
    return out


def publish_nudge(kind: str, room_key: str, event: str,
                  data: dict | None = None,
                  background: bool = False) -> bool:
    """Best-effort "room changed, refetch" hint. No-op False when
    env is absent or inputs are off-pattern; never raises.
    background=True dispatches on a daemon thread (wire points
    inside locks) and returns True once dispatched."""
    try:
        if not configured() or kind not in BUCKETS:
            return False
        if not _EVENT_RE.match(event or ""):
            return False
        room = str(room_key or "")[:80]
        if not room:
            return False
        if background:
            threading.Thread(
                target=publish_nudge,
                args=(kind, room, event, data),
                daemon=True).start()
            return True
        payload = {"room": room, "kind": kind, "event": event,
                   "ts": dt.datetime.now(dt.timezone.utc)
                   .isoformat(), **_safe_extra(data)}
        body = json.dumps({
            "channel": channel_for(kind, room),
            "name": event,
            "data": json.dumps(payload, separators=(",", ":")),
        }, separators=(",", ":")).encode()
        url = (f"https://ws-{cluster()}.apinator.io/apps/"
               f"{_env('APINATOR_APP_ID')}/events")
        resp = httpx.post(url, content=body,
                          headers=_publish_headers(
                              body, str(int(time.time()))),
                          timeout=2.0)
        return 200 <= resp.status_code < 300
    except Exception:
        return False
