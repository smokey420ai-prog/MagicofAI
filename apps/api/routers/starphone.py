"""Starphone + friends + map unlock/teleport + flight + co-op (v38).

James Dec 24, 2026 1:31 AM EST: a phone on each avatar to call
friends voice-to-voice across the Multiverse, navigate a personal
map, unlock planets by reaching them, teleport back to unlocked
planets through the map instead of flying, fly a spaceship to NEW
planets, add/invite friends, and meet on the same planet for
adventures/quests/mini-games together.

Honest transport: WebRTC audio is peer-to-peer between browsers;
this API only relays offer/answer/ICE signaling by authenticated
polling (no third-party service, no keys, no TURN guarantee). If
WebRTC cannot connect (NAT/browser), the UI falls back to voice
notes (transcript envelope + spoken playback) and says so. Party
state is server rows + polling; presence remains the opt-in
heartbeat slice. Nothing here fakes real-time transport.

Credits: teleport/flight/scan/call/group-call/invite-boost/party
host+entry cost credits shown first, success-only, idempotent.
v39 Reliability Core: signaling is append-only sequenced rows
(starphone_signals, poll ?since=N, zero-loss); accept is FREE and
the caller/group host is charged only on the connected transition
for a 10-minute block (expires_at enforced, time_cap end); a
connection failure reported within 30s of connecting reverses the
charge once, fail-before-connect is never charged; group mesh is
capped at 4 with recipient-addressed signals; friend codes resolve
through the indexed starphone_friend_codes table (exact/prefix
range, rate-limited, no user scan); teleport/surprise/fast-travel
share one entry gate (canonical planet ids only, landed/explored
ledger only — favorite/preview/history never unlock); party state
is versioned for polling with atomic claim-once rewards and
server-clamped vitals.
v40 party boards: append-only party_events feed (poll
/party/{code}/board?since_seq=N) and per-member-per-objective
completion tokens (hash stored, issued on party start) with a
5s per-member cooldown + minimum elapsed time on the board
completion endpoint; progress stays monotonic/clamped and the
reward claim-once. Honest limit: objective completion is still
client-attested — token+cooldown+clamp+claim-once are anti-farm
friction, not cryptographic proof of play. The legacy
/party/{code}/action objective path stays backward compatible
and now also writes board events.
friend request/accept/decline, basic friend text/voice-note
transcript, invite accept/decline, block/report, map viewing and
unlocked previews are free safety/social exceptions. Owner James
always 0/unlimited/all planets unlocked — consent, DND and blocks
still respected. No real phone numbers, no contacts scraping,
location sharing is opt-in planet-level only, never exact real
location (User.location is never returned here).
"""
from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import json
import re
import secrets
import threading
import time
import uuid
from contextlib import contextmanager

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import db_models as m
from db_models.starphone import (PartyEvent, PartyObjectiveToken,
                                 PartyRewardClaim, StarphoneFriendCode,
                                 StarphoneSignal,
                                 StarphoneTeleportReceipt)
from core import credits, planet_access, plans
from core.config import settings
from core.deps import get_db
from core.registry_additions import resolve_summary
from core.security import get_current_user
from core.social_safety import is_blocked_either

router = APIRouter(prefix="/v1/starphone", tags=["starphone"])

INVITE_KINDS = {"planet", "party", "home_galaxy", "quest", "minigame",
                "theater"}
ACTIVITY_KINDS = {"quest", "story", "minigame", "boss", "theater",
                  "adventure"}
FLAGSHIP_PINS = [
    ("storybook-crown-kingdom", "Storybook Crown Kingdom"),
    ("moonrise-adventure-isles", "Moonrise Adventure Isles"),
    ("heartlight-animation-vale", "Heartlight Animation Vale"),
    ("starshield-champions-city", "Starshield Champions City"),
    ("nightbanner-guardians-metropolis",
     "Nightbanner Guardians Metropolis"),
    ("aurelion-empyrean", "Aurelion Empyrean — Heaven Planet"),
    ("emberfall-abyss", "Emberfall Abyss — Hell Planet"),
    ("valstorm-reach", "Valstorm Reach — Northern Gods Planet"),
    ("magic-theater-planet", "Magic Theater Planet"),
    ("starwire", "Starwire Prime"),
    ("search-planet", "Oracle Lantern — Search Engine Planet"),
    ("magic-pot-world", "Magic Pot World"),
    ("team-magic-avenge", "Team Magic Avenge"),
    ("magic-royale", "Magic Royale AI"),
    ("starquest", "Starquest Nexus"),
]
# Party/invite surfaces that are worlds, not map pins (v38
# integration: home-galaxy co-op panel mounts with this id).
WORLD_PARTY_IDS = {"my-galaxy"}
KNOWN_WORLD_IDS = {slug for slug, _ in FLAGSHIP_PINS} | WORLD_PARTY_IDS
_UNSAFE = re.compile(
    r"(https?://|www\.|\b[\w.+-]+@[\w-]+\.[\w.]+\b|"
    r"\b(?:\+?\d[\s.-]?){7,}\d\b|password\s*(is|:)|"
    r"kill myself|end my life)", re.I)
_COSTS = {
    "planet_teleport": 1, "ship_travel": 1, "planet_scan": 1,
    "starphone_call": 1, "starphone_group_call": 2,
    "invite_boost": 1, "party_host": 2, "quest_play": 1,
    "minigame_play": 1, "boss_fight": 2,
}
# v39 Reliability Core constants.
# Frontend mesh flow: host does NOT offer to the first callee;
# invitees POST /join, the server appends a "join" signal, and
# existing members offer to the newcomer on seeing it. "leave"
# mirrors that; "ice-restart-request" asks a peer to re-offer.
SIGNAL_KINDS = {"offer", "answer", "ice", "ice-restart",
                "ice-restart-request", "join", "leave", "bye",
                "connected", "failed"}
SIGNAL_MAX_BYTES = 20000
SIGNAL_MAX_PER_CALL = 2000  # anti-flood cap
CALL_BLOCK_MINUTES = 10
CALL_GRACE_SECONDS = 30
GROUP_CALL_MAX = 4
PARTY_MAX_HEALTH = 100
PARTY_MAX_MANA = 100
# v40 party board anti-farm friction (see module docstring).
PARTY_OBJECTIVE_COOLDOWN_SECONDS = 5
PARTY_OBJECTIVE_MIN_ELAPSED_SECONDS = 2
CALL_TRANSITIONS = {
    "ringing": {"accepted", "declined", "missed", "ended", "failed"},
    "accepted": {"connected", "ended", "failed"},
    "connected": {"ended", "failed"},
    "declined": set(), "missed": set(), "ended": set(), "failed": set(),
}
CALL_TERMINAL = {"declined", "missed", "ended", "failed"}
# Exact base ranges: app-tool 1..250153, movie/game/tv 1..250000
# (sum is the exact 1,000,153 base; James-published james- planets
# are the only additions).
PLANET_CLASS_RANGES = {"app-tool": 250153, "movie": 250000,
                       "game": 250000, "tv": 250000}
_CANONICAL_RE = re.compile(r"^(app-tool|movie|game|tv)-([0-9]+)$")
_JAMES_RE = re.compile(r"^james-[a-z0-9]+(?:-[a-z0-9]+)*$")
_FRIEND_CODE_RE = re.compile(
    r"^STAR-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$")

# In-process token bucket for friend-code lookup/search (per user).
# Honest limit: per-process only (serverless instances each have
# their own bucket) — it blunts code-guessing bursts, it is not a
# distributed rate limiter.
_RATE_LOCK = threading.Lock()
_RATE_BUCKETS: dict[str, list[float]] = {}
_RATE_CAPACITY = 20.0
_RATE_REFILL_PER_SEC = 20.0 / 60.0


def _rate_limit_friend_lookup(user: m.User) -> None:
    now = time.monotonic()
    key = str(user.id)
    with _RATE_LOCK:
        tokens, last = _RATE_BUCKETS.get(key, [_RATE_CAPACITY, now])
        tokens = min(_RATE_CAPACITY,
                     tokens + (now - last) * _RATE_REFILL_PER_SEC)
        if tokens < 1.0:
            _RATE_BUCKETS[key] = [tokens, now]
            raise HTTPException(
                status_code=429,
                detail="Too many friend lookups — wait a moment "
                       "and try again. Nothing was charged.")
        _RATE_BUCKETS[key] = [tokens - 1.0, now]


def canonical_planet_id(db: Session, raw: object, *,
                        allow_worlds: bool = False) -> str:
    """Validate a planet id in its ONE canonical form (v39 gate).

    Rejects aliases (app_tool-1, planet-1), casing (Movie-1),
    leading zeros (movie-01) with 422; canonical-but-out-of-range
    ids (movie-0, movie-250001, app-tool-250154 — one past each
    class end) with 404. James-published james-<slug> ids must
    resolve to a published planet. Flagship/world slugs are only
    canonical where allow_worlds (teleport pins, party/invite
    surfaces), never as base-registry aliases.
    """
    if not isinstance(raw, str):
        raise HTTPException(status_code=422,
                            detail="planet_id must be a string")
    pid = raw.strip()
    if not pid or pid != pid.lower() or any(c.isspace() for c in pid):
        raise HTTPException(
            status_code=422,
            detail=f"Non-canonical planet id {raw!r}: use the exact "
                   "lowercase id (e.g. movie-1, app-tool-250153). "
                   "Nothing was charged.")
    if allow_worlds and pid in KNOWN_WORLD_IDS:
        return pid
    if pid.startswith("james-"):
        if not _JAMES_RE.match(pid) or len(pid) > 160:
            raise HTTPException(status_code=422,
                                detail="Non-canonical James-published "
                                       "planet id. Nothing charged.")
        if not resolve_summary(db, pid):
            raise HTTPException(status_code=404,
                                detail="Planet not found")
        return pid
    match = _CANONICAL_RE.match(pid)
    if not match:
        raise HTTPException(
            status_code=422,
            detail=f"Non-canonical planet id {pid!r}: base planets "
                   "are app-tool-N, movie-N, game-N or tv-N with no "
                   "aliases. Nothing was charged.")
    cls, digits = match.group(1), match.group(2)
    if len(digits) > 1 and digits.startswith("0"):
        raise HTTPException(
            status_code=422,
            detail=f"Non-canonical planet id {pid!r}: no leading "
                   "zeros. Nothing was charged.")
    n = int(digits)
    if n < 1 or n > PLANET_CLASS_RANGES[cls]:
        raise HTTPException(
            status_code=404,
            detail=f"Planet not found: {cls} planets run "
                   f"1..{PLANET_CLASS_RANGES[cls]} of the exact "
                   "1,000,153 base.")
    return pid


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _aware(value):
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=dt.timezone.utc)


def _iso(value):
    """Aware ISO timestamp (sqlite drops tzinfo; normalize so the
    same instant always serializes identically)."""
    aware = _aware(value)
    return aware.isoformat() if aware else None


def friend_code(user: m.User) -> str:
    raw = user.id.hex.upper()[:12]
    return f"STAR-{raw[:4]}-{raw[4:8]}-{raw[8:12]}"


def ensure_friend_code_row(db: Session, user: m.User) -> str:
    """Store this member's code in the indexed table (v39).

    Called wherever a member sees/shares their own code (status,
    HUD, search), so any code in circulation resolves by indexed
    exact/prefix-range lookup instead of scanning all users.
    Existing members were backfilled in migration 0022."""
    code = friend_code(user)
    row = db.get(StarphoneFriendCode, user.id)
    if row is not None:
        return row.code
    db.add(StarphoneFriendCode(user_id=user.id, code=code))
    try:
        db.commit()
    except IntegrityError:
        # Concurrent ensure, or the (astronomically unlikely) first-12
        # -hex collision with another member: the stored row wins.
        db.rollback()
        row = db.get(StarphoneFriendCode, user.id)
        return row.code if row else code
    return code


def _friend_code_prefix_range(prefix: str):
    """(low, high) bounds for an indexed prefix-range query:
    code >= prefix AND code < prefix + chr(0x10FFFF)."""
    return prefix, prefix + chr(0x10FFFF)


def _users_by_friend_code_prefix(db: Session, prefix: str,
                                 limit: int = 30) -> list[m.User]:
    low, high = _friend_code_prefix_range(prefix)
    rows = (db.query(StarphoneFriendCode)
            .filter(StarphoneFriendCode.code >= low,
                    StarphoneFriendCode.code < high)
            .order_by(StarphoneFriendCode.code).limit(limit).all())
    users = []
    for row in rows:
        person = db.get(m.User, row.user_id)
        if person is not None and person.is_active:
            users.append(person)
    return users


def _public(db: Session, viewer: m.User, user: m.User) -> dict:
    link = _link_between(db, viewer.id, user.id)
    rel = "self" if user.id == viewer.id else (
        link.status if link else "none")
    if link and link.status == "pending":
        rel = ("request_sent" if link.requester_id == viewer.id
               else "request_received")
    return {
        "id": str(user.id),
        "name": user.display_name or user.name or user.username or "Explorer",
        "username": user.username or "",
        "avatar_url": user.avatar_url or "",
        "friend_code": friend_code(user) if rel in ("self", "accepted")
        else "",
        "relationship": rel,
        "link_id": str(link.id) if link else "",
    }


def _prefs_row(db: Session, user_id) -> m.UserPreference | None:
    return (db.query(m.UserPreference)
            .filter(m.UserPreference.user_id == user_id).first())


def settings_for(db: Session, user: m.User) -> dict:
    row = _prefs_row(db, user.id)
    raw = {}
    if row and isinstance(row.preferences, dict):
        raw = row.preferences.get("starphone") or {}
    return {
        "do_not_disturb": bool(raw.get("do_not_disturb", False)),
        "stranger_calls": bool(raw.get("stranger_calls", False)),
        "friend_only": bool(raw.get("friend_only", True)),
        "location_sharing": raw.get("location_sharing")
        if raw.get("location_sharing") in ("off", "planet") else "off",
    }


def _save_settings(db: Session, user: m.User, values: dict) -> dict:
    row = _prefs_row(db, user.id)
    if row is None:
        row = m.UserPreference(user_id=user.id, preferences={})
        db.add(row)
    prefs = dict(row.preferences or {})
    current = settings_for(db, user)
    for key in ("do_not_disturb", "stranger_calls", "friend_only"):
        if key in values:
            current[key] = bool(values[key])
    if values.get("location_sharing") in ("off", "planet"):
        current["location_sharing"] = values["location_sharing"]
    # Family-safety floor: stranger calls can never be on while
    # friend-only is on, and turning friend-only off is explicit.
    if current["friend_only"]:
        current["stranger_calls"] = False
    prefs["starphone"] = current
    row.preferences = prefs
    db.commit()
    return current


def _link_between(db: Session, a_id, b_id) -> m.FriendLink | None:
    return (db.query(m.FriendLink).filter(
        ((m.FriendLink.requester_id == a_id)
         & (m.FriendLink.addressee_id == b_id))
        | ((m.FriendLink.requester_id == b_id)
           & (m.FriendLink.addressee_id == a_id))).first())


def _are_friends(db: Session, a_id, b_id) -> bool:
    link = _link_between(db, a_id, b_id)
    return bool(link and link.status == "accepted")


def _target_or_404(db: Session, viewer: m.User, raw: str) -> m.User:
    raw = (raw or "").strip()
    target = None
    if raw:
        try:
            target = db.get(m.User, uuid.UUID(raw))
        except (ValueError, TypeError):
            target = None
    if target is None and raw:
        target = (db.query(m.User).filter(
            (m.User.username == raw)
            | (m.User.display_name == raw)).first())
    if target is None and raw.upper().startswith("STAR-"):
        # v39: indexed exact lookup on starphone_friend_codes —
        # never a scan over all users. Malformed codes 404 the
        # same as unknown codes (no existence oracle).
        code = raw.upper()
        if _FRIEND_CODE_RE.match(code):
            row = (db.query(StarphoneFriendCode)
                   .filter(StarphoneFriendCode.code == code).first())
            if row is not None:
                target = db.get(m.User, row.user_id)
    if (target is None or not target.is_active
            or is_blocked_either(db, viewer.id, target.id)):
        # Block = mutual invisibility: same 404 as not-found, no
        # existence leak, no notification to either side.
        raise HTTPException(status_code=404, detail="Member not found")
    return target


def _safe_text(value: str, limit: int, field: str) -> str:
    text = " ".join(str(value or "").split())[:limit]
    if text and _UNSAFE.search(text):
        raise HTTPException(
            status_code=422,
            detail=(f"{field} cannot contain links, email addresses, "
                    "phone numbers, passwords or self-harm phrases. "
                    "Keep Starphone chat inside Magic of AI "
                    "Multiverse; use Report/Block for safety."))
    return text


def _charge(db: Session, user: m.User, action: str, key: str,
            note: str) -> dict:
    return credits.spend_idempotent(db, user, action, key, note)


def _invite_out(db: Session, viewer: m.User,
                invite: m.StarphoneInvite) -> dict:
    other_id = (invite.recipient_id if invite.sender_id == viewer.id
                else invite.sender_id)
    other = db.get(m.User, other_id)
    return {
        "id": str(invite.id), "kind": invite.kind,
        "planet_id": invite.planet_id, "party_code": invite.party_code,
        "message": invite.message, "status": invite.status,
        "boosted": invite.boosted,
        "direction": "sent" if invite.sender_id == viewer.id else "received",
        "other": _public(db, viewer, other) if other else None,
        "expires_at": invite.expires_at.isoformat()
        if invite.expires_at else None,
        "created_at": invite.created_at.isoformat()
        if invite.created_at else None,
        "route": _invite_route(invite),
    }


def _invite_route(invite: m.StarphoneInvite) -> str:
    if invite.kind == "home_galaxy":
        return "/my-galaxy"
    if invite.kind == "theater":
        return "/magic-theater-planet"
    if invite.planet_id in KNOWN_WORLD_IDS:
        return f"/{invite.planet_id}"
    if invite.planet_id:
        return f"/planets/{invite.planet_id}"
    if invite.party_code:
        return f"/starphone?tab=party&code={invite.party_code}"
    return "/starphone?tab=invites"


def _call_participants(call: m.StarphoneCall) -> list[str]:
    """Mesh roster: members column, mirrored legacy participants,
    always including caller+callee. Order preserved, de-duped."""
    signal = call.signal if isinstance(call.signal, dict) else {}
    raw = [str(call.caller_id), str(call.callee_id)]
    raw += [str(x) for x in (call.members or [])]
    raw += [str(x) for x in signal.get("participants", [])]
    seen: list[str] = []
    for pid in raw:
        if pid and pid not in seen:
            seen.append(pid)
    return seen


def _sync_call_members(call: m.StarphoneCall) -> list[str]:
    participants = _call_participants(call)
    call.members = participants
    signal = dict(call.signal or {})
    signal["participants"] = participants
    call.signal = signal
    return participants


def _call_remaining_seconds(call: m.StarphoneCall) -> int | None:
    if not call.expires_at:
        return None
    return max(0, int((_aware(call.expires_at) - _now()).total_seconds()))


def _expire_call_if_needed(db: Session, call: m.StarphoneCall) -> bool:
    """10-minute block enforcement: past expires_at an accepted/
    connected call ends with reason time_cap. Returns True if it
    just expired. Caller commits via this helper."""
    if (call.status in ("accepted", "connected") and call.expires_at
            and _aware(call.expires_at) <= _now()):
        call.status = "ended"
        call.end_reason = "time_cap"
        call.ended_at = _aware(call.expires_at)
        db.commit()
        return True
    return False


def _transition_call(call: m.StarphoneCall, target: str) -> None:
    """Validated status transition; terminal states are immutable
    except an idempotent repeat of the same terminal status."""
    if call.status == target:
        return  # idempotent repeat (incl. terminal)
    if target not in CALL_TRANSITIONS.get(call.status, set()):
        raise HTTPException(
            status_code=409,
            detail=f"Call cannot go from {call.status} to {target}. "
                   "Nothing was charged.")
    call.status = target


def _signal_out(row: StarphoneSignal) -> dict:
    return {
        "seq": row.seq, "from": str(row.sender_id),
        "to": str(row.recipient_id) if row.recipient_id else "",
        "recipient_id": str(row.recipient_id) if row.recipient_id else None,
        "type": row.kind, "kind": row.kind,
        "data": row.payload, "payload": row.payload,
        "at": _iso(row.created_at),
        "created_at": _iso(row.created_at),
    }


def _visible_signals(db: Session, call: m.StarphoneCall,
                     viewer: m.User, since: int = 0,
                     limit: int = 200) -> list[StarphoneSignal]:
    """Append-only signals after ``since``, addressed to the viewer,
    broadcast, or sent by the viewer (mesh peers never see signals
    addressed to someone else)."""
    return (db.query(StarphoneSignal).filter(
        StarphoneSignal.call_id == call.id,
        StarphoneSignal.seq > since,
        (StarphoneSignal.recipient_id.is_(None))
        | (StarphoneSignal.recipient_id == viewer.id)
        | (StarphoneSignal.sender_id == viewer.id))
        .order_by(StarphoneSignal.seq.asc()).limit(limit).all())


def _call_out(db: Session, viewer: m.User, call: m.StarphoneCall,
              with_signal: bool = False) -> dict:
    other_id = call.callee_id if call.caller_id == viewer.id else call.caller_id
    other = db.get(m.User, other_id)
    participants = _call_participants(call)
    out = {
        "id": str(call.id), "status": call.status,
        "group_call": call.group_call, "party_code": call.party_code,
        "direction": "outgoing" if call.caller_id == viewer.id else "incoming",
        "other": _public(db, viewer, other) if other else None,
        "participants": participants,
        "roster": participants,
        "joined": [str(x) for x in
                   (call.signal or {}).get("joined", [])
                   ] if isinstance(call.signal, dict) else [],
        "members": participants,
        "member_count": len(participants),
        "group_max": GROUP_CALL_MAX,
        "credits_charged": call.credits_charged,
        "credits_reversed": call.credits_reversed or 0,
        "end_reason": call.end_reason or "",
        "cost_note": ("Accept is free. Caller pays 1 credit (group "
                      "host 2) only when the call actually connects, "
                      "for up to 10 minutes; declined/missed/failed-"
                      "before-connect calls are never charged, and a "
                      "failure within 30 seconds of connecting "
                      "reverses the charge once; owner James 0. "
                      "No silent per-minute meter."),
        "started_at": _iso(call.started_at),
        "answered_at": _iso(call.answered_at),
        "connected_at": _iso(call.connected_at),
        "expires_at": _iso(call.expires_at),
        "remaining_seconds": _call_remaining_seconds(call),
        "ended_at": _iso(call.ended_at),
        "transport": ("WebRTC peer-to-peer audio with append-only "
                      "API-polled signaling (seq + since polling); "
                      "if browsers/NAT cannot connect, voice notes "
                      "are the honest fallback."),
    }
    if with_signal:
        rows = _visible_signals(db, call, viewer, since=0, limit=500)
        # Compat shape: other peers' signals, now with seq/kind.
        out["signals"] = [_signal_out(r) for r in rows
                          if str(r.sender_id) != str(viewer.id)][-80:]
        out["last_seq"] = rows[-1].seq if rows else 0
        out["next_since"] = out["last_seq"]
    return out


def _party_out(db: Session, viewer: m.User, party: m.PartySession) -> dict:
    members = (db.query(m.PartyMember)
               .filter(m.PartyMember.party_id == party.id).all())
    rows = []
    for member in members:
        if member.status == "left":
            continue
        if (member.user_id != viewer.id
                and is_blocked_either(db, viewer.id, member.user_id)):
            continue  # blocked members stay mutually invisible
        person = db.get(m.User, member.user_id)
        rows.append({
            "user": _public(db, viewer, person) if person else None,
            "role": member.role, "health": member.health,
            "mana": member.mana, "status": member.status,
        })
    return {
        "code": party.code, "version": int(party.version or 1),
        "planet_id": party.planet_id,
        "activity_kind": party.activity_kind,
        "activity_ref": party.activity_ref, "title": party.title,
        "status": party.status, "state": party.state or {},
        "members": rows, "is_host": party.host_id == viewer.id,
        "board": {
            "progress": int((party.state or {}).get("progress", 0)),
            "goal": int((party.state or {}).get("goal", 3)),
            "objective_keys": _party_objective_keys(party.state or {}),
            "feed": f"/v1/starphone/party/{party.code}/board",
        },
        "route": f"/planets/{party.planet_id}" if party.planet_id
        else "/starphone?tab=party",
        "note": ("Same-planet co-op: meet in the planet scene/"
                 "presence, shared objectives, individual loot/XP "
                 "rewards anti-farm claim-once. Cross-planet voice "
                 "goes through the Starphone; same-planet talk is "
                 "in person/proximity chat."),
    }


def _map_payload(db: Session, user: m.User) -> dict:
    ever, _current = planet_access._explored(db, user)
    owner = plans.is_owner(user)
    states = (db.query(m.UserPlanetState)
              .filter(m.UserPlanetState.user_id == user.id).all())
    favorites = sorted({s.planet_id for s in states if s.favorite})
    history = sorted({s.planet_id for s in states},
                     key=lambda pid: pid)
    # v39 entry gate: ONLY the landed/explored ledger unlocks
    # teleport. Favorite/history/preview rows are a separate
    # previewed list and never unlock anything.
    previewed = sorted(set(history) - set(ever))
    unlocked_ids = sorted(ever)
    unlocked = []
    for pid in unlocked_ids[:500]:
        summary = resolve_summary(db, pid)
        unlocked.append({
            "planet_id": pid,
            "name": (summary or {}).get("name") or pid,
            "class_label": (summary or {}).get("class_label") or "",
            "genre": (summary or {}).get("genre") or "",
            "route": f"/planets/{pid}",
            "favorite": pid in favorites,
            "landed": True, "previewed": False, "unlocked": True,
            "teleport_cost": 0 if owner else 1,
        })
    pins = [{
        "id": "home", "name": "My Home Galaxy", "route": "/my-galaxy",
        "unlocked": True, "teleport_cost": 0 if owner else 1,
        "kind": "home",
    }, {
        "id": "ship", "name": "My Spaceship / Ship AI",
        "route": "/ship-ai", "unlocked": True,
        "teleport_cost": 0 if owner else 1, "kind": "ship",
    }]
    for slug, name in FLAGSHIP_PINS:
        landed = bool(owner or slug in ever)
        pins.append({
            "id": slug, "name": name, "route": f"/{slug}",
            # Favorite/preview never unlocks (v39): landed only.
            "unlocked": landed, "landed": landed,
            "previewed": slug in previewed,
            "favorite": slug in favorites,
            "teleport_cost": 0 if owner else 1, "kind": "flagship",
            "lock_note": "" if landed else
            "Reach/land on it first, then it unlocks for map "
            "teleport. Favoriting or previewing does not unlock.",
        })
    # Friends' planet-level location: only accepted friends who
    # opted in, only fresh visible presence, planet only.
    friends_here = []
    cutoff = _now() - dt.timedelta(seconds=90)
    links = (db.query(m.FriendLink).filter(
        m.FriendLink.status == "accepted",
        (m.FriendLink.requester_id == user.id)
        | (m.FriendLink.addressee_id == user.id)).all())
    for link in links:
        fid = (link.addressee_id if link.requester_id == user.id
               else link.requester_id)
        if is_blocked_either(db, user.id, fid):
            continue
        friend = db.get(m.User, fid)
        if not friend or settings_for(db, friend)["location_sharing"] != "planet":
            continue
        presence = (db.query(m.PlanetPresence).filter(
            m.PlanetPresence.user_id == fid,
            m.PlanetPresence.visible.is_(True)).order_by(
            m.PlanetPresence.last_seen_at.desc()).first())
        if presence and _aware(presence.last_seen_at) \
                and _aware(presence.last_seen_at) >= cutoff:
            friends_here.append({
                "friend": _public(db, user, friend),
                "planet_id": presence.planet_id,
                "route": f"/planets/{presence.planet_id}",
                "note": "Planet-level only, friend opted in.",
            })
    allowance = planet_access.status(db, user)
    return {
        "owner_all_unlocked": owner,
        "unlocked_count": (1000153 if owner else len(unlocked_ids)),
        "unlocked": unlocked,
        "landed": unlocked_ids[:500],
        "landed_count": (1000153 if owner else len(unlocked_ids)),
        "previewed": previewed[:500],
        "previewed_count": len(previewed),
        "preview_note": ("Previewed/favorited planets are NOT "
                         "unlocked: teleport needs a landing in "
                         "your explored ledger; new planets are "
                         "flown to first."),
        "unlocked_truncated": len(unlocked_ids) > len(unlocked),
        "favorites": favorites, "history": history[:100],
        "pins": pins, "friends_on_planets": friends_here,
        "allowance": allowance,
        "layers": ["planet", "system (moons/suns/stars)",
                   "galaxy", "multiverse"],
        "fog_note": ("Unexplored planets stay fogged on your personal "
                     "map: previews/search are free, but teleport is "
                     "only for planets you have reached. New planets "
                     "must be flown to by spaceship first; landing "
                     "unlocks them here. Revisits/teleport never "
                     "recount allowance. Exact base stays 1,000,153; "
                     "moons/suns/stars/galaxies never inflate it."),
        "teleport_cost": 0 if owner else 1,
        "flight_cost": 0 if owner else 1,
        "scan_cost": 0 if owner else 1,
    }


@router.get("/status")
def status(db: Session = Depends(get_db),
           user: m.User = Depends(get_current_user)):
    links = (db.query(m.FriendLink).filter(
        (m.FriendLink.requester_id == user.id)
        | (m.FriendLink.addressee_id == user.id)).all())
    friends, incoming, outgoing = [], [], []
    for link in links:
        other_id = (link.addressee_id if link.requester_id == user.id
                    else link.requester_id)
        if is_blocked_either(db, user.id, other_id):
            continue
        other = db.get(m.User, other_id)
        if not other:
            continue
        row = {**_public(db, user, other), "link_id": str(link.id)}
        if link.status == "accepted":
            friends.append(row)
        elif link.status == "pending" and link.addressee_id == user.id:
            incoming.append(row)
        elif link.status == "pending":
            outgoing.append(row)
    invites = (db.query(m.StarphoneInvite).filter(
        (m.StarphoneInvite.sender_id == user.id)
        | (m.StarphoneInvite.recipient_id == user.id)).order_by(
        m.StarphoneInvite.created_at.desc()).limit(50).all())
    calls = (db.query(m.StarphoneCall).filter(
        (m.StarphoneCall.caller_id == user.id)
        | (m.StarphoneCall.callee_id == user.id)).order_by(
        m.StarphoneCall.started_at.desc()).limit(30).all())
    ensure_friend_code_row(db, user)
    parties = []
    memberships = (db.query(m.PartyMember).filter(
        m.PartyMember.user_id == user.id,
        m.PartyMember.status != "left").all())
    for member in memberships:
        party = db.get(m.PartySession, member.party_id)
        if party and party.status in ("open", "active"):
            parties.append(_party_out(db, user, party))
    return {
        "me": _public(db, user, user),
        "friend_code": friend_code(user),
        "invite_link_path": f"/starphone?add={friend_code(user)}",
        "settings": settings_for(db, user),
        "friends": friends, "incoming_requests": incoming,
        "outgoing_requests": outgoing,
        "invites": [_invite_out(db, user, i) for i in invites
                    if not is_blocked_either(
                        db, user.id,
                        i.recipient_id if i.sender_id == user.id
                        else i.sender_id)],
        "calls": [_call_out(db, user, c) for c in calls],
        "ringing": [_call_out(db, user, c) for c in calls
                    if c.status == "ringing"
                    and c.callee_id == user.id],
        "parties": parties,
        "map": _map_payload(db, user),
        "costs": _COSTS,
        "owner_free": plans.is_owner(user),
        "free_exceptions": [
            "Friend request/accept/decline and unfriend",
            "Basic friend text + voice-note transcript",
            "Invite accept/decline (optional boost is 1 credit)",
            "Block/report/safety settings, do-not-disturb",
            "Viewing your map, unlocked previews, adaptive HD detail",
            "Mini-game preview/how-to before playing",
        ],
        "safety": ("Friend-only by default, stranger calls off, "
                   "do-not-disturb respected, block = mutual "
                   "invisibility/silence everywhere (never a kick/"
                   "ban), report separate. No real phone numbers "
                   "or contacts scraping. Location sharing is "
                   "opt-in planet-level only, never exact real "
                   "location."),
        "transport_honesty": ("Voice calls use WebRTC peer-to-peer "
                              "audio with API-polled signaling when "
                              "both browsers connect; no TURN "
                              "guarantee — voice notes are the "
                              "labelled fallback. Presence/party "
                              "state is polling + opt-in heartbeat, "
                              "not claimed as instant realtime."),
    }


@router.get("/hud")
def hud(db: Session = Depends(get_db),
        user: m.User = Depends(get_current_user)):
    """Lightweight avatar-phone HUD badges (no map payload)."""
    ensure_friend_code_row(db, user)
    incoming = (db.query(m.FriendLink).filter(
        m.FriendLink.addressee_id == user.id,
        m.FriendLink.status == "pending").count())
    invites = (db.query(m.StarphoneInvite).filter(
        m.StarphoneInvite.recipient_id == user.id,
        m.StarphoneInvite.status == "pending").count())
    ringing = (db.query(m.StarphoneCall).filter(
        m.StarphoneCall.callee_id == user.id,
        m.StarphoneCall.status == "ringing").order_by(
        m.StarphoneCall.started_at.desc()).all())
    return {
        "friend_code": friend_code(user),
        "settings": settings_for(db, user),
        "incoming_requests": incoming, "pending_invites": invites,
        "ringing": [_call_out(db, user, c) for c in ringing[:3]],
        "badge": incoming + invites + len(ringing),
    }


@router.post("/settings")
def update_settings(payload: dict, db: Session = Depends(get_db),
                    user: m.User = Depends(get_current_user)):
    return {"settings": _save_settings(db, user, payload or {})}


@router.get("/friends/search")
def search_friends(q: str = Query(default="", max_length=80),
                   db: Session = Depends(get_db),
                   user: m.User = Depends(get_current_user)):
    _rate_limit_friend_lookup(user)
    ensure_friend_code_row(db, user)
    query = q.strip()
    if len(query) < 2:
        return {"results": [], "note": "Search by name, username or "
                "STAR- friend code. Email/phone search is never offered."}
    if query.upper().startswith("STAR"):
        # Exact or prefix friend-code lookup via the indexed
        # starphone_friend_codes table (prefix-range query, v39).
        hex_part = query.upper().removeprefix("STAR").lstrip("-")
        hex_part = hex_part.replace("-", "")
        if not (4 <= len(hex_part) <= 12) or any(
                c not in "0123456789ABCDEF" for c in hex_part):
            return {"results": []}
        groups = [hex_part[i:i + 4] for i in range(0, len(hex_part), 4)]
        prefix = "STAR-" + "-".join(groups)
        found = _users_by_friend_code_prefix(db, prefix)
        return {"results": [_public(db, user, t) for t in found
                            if t.id != user.id
                            and not is_blocked_either(db, user.id, t.id)],
                "lookup": "friend_code_prefix_range"}
    like = f"%{query}%"
    rows = (db.query(m.User).filter(
        m.User.is_active.is_(True), m.User.id != user.id,
        (m.User.name.ilike(like) | m.User.username.ilike(like)
         | m.User.display_name.ilike(like))).limit(30).all())
    return {"results": [_public(db, user, r) for r in rows
                        if not is_blocked_either(db, user.id, r.id)]}


@router.post("/friends/request")
def friend_request(payload: dict, db: Session = Depends(get_db),
                   user: m.User = Depends(get_current_user)):
    if str(payload.get("code") or payload.get("target") or "") \
            .strip().upper().startswith("STAR"):
        _rate_limit_friend_lookup(user)
    target = _target_or_404(db, user, str(
        payload.get("target") or payload.get("user_id")
        or payload.get("username") or payload.get("code") or ""))
    if target.id == user.id:
        raise HTTPException(status_code=400,
                            detail="You cannot add yourself")
    link = _link_between(db, user.id, target.id)
    if link and link.status == "accepted":
        return {"status": "accepted", "friend": _public(db, user, target),
                "credits_charged": 0}
    if link and link.status == "pending":
        if link.addressee_id == user.id:
            link.status = "accepted"  # mutual request = accept
            db.commit()
            return {"status": "accepted",
                    "friend": _public(db, user, target),
                    "credits_charged": 0}
        return {"status": "pending", "friend": _public(db, user, target),
                "credits_charged": 0}
    if link:  # declined row reused, requester flips
        link.requester_id, link.addressee_id = user.id, target.id
        link.status = "pending"
    else:
        link = m.FriendLink(requester_id=user.id,
                            addressee_id=target.id, status="pending")
        db.add(link)
    db.commit()
    return {"status": "pending", "link_id": str(link.id),
            "friend": _public(db, user, target), "credits_charged": 0,
            "note": "Friend requests/accept/decline are free safety/social."}


@router.post("/friends/{link_id}/respond")
def friend_respond(link_id: str, payload: dict,
                   db: Session = Depends(get_db),
                   user: m.User = Depends(get_current_user)):
    try:
        link = db.get(m.FriendLink, uuid.UUID(link_id))
    except (ValueError, TypeError):
        link = None
    if (not link or link.addressee_id != user.id
            or is_blocked_either(db, user.id, link.requester_id)):
        raise HTTPException(status_code=404, detail="Request not found")
    accept = bool(payload.get("accept"))
    link.status = "accepted" if accept else "declined"
    db.commit()
    other = db.get(m.User, link.requester_id)
    return {"status": link.status,
            "friend": _public(db, user, other) if other else None,
            "credits_charged": 0}


@router.delete("/friends/{user_id}")
def unfriend(user_id: str, db: Session = Depends(get_db),
             user: m.User = Depends(get_current_user)):
    target = _target_or_404(db, user, user_id)
    link = _link_between(db, user.id, target.id)
    if link:
        db.delete(link)
        db.commit()
    return {"status": "removed", "credits_charged": 0}


@router.post("/invites")
def create_invite(payload: dict, db: Session = Depends(get_db),
                  user: m.User = Depends(get_current_user)):
    target = _target_or_404(db, user, str(payload.get("recipient") or ""))
    if not _are_friends(db, user.id, target.id):
        raise HTTPException(status_code=403, detail=(
            "Starphone invites are friend-only. Add them as a friend "
            "first; stranger invites are off for family safety."))
    kind = str(payload.get("kind") or "planet")
    if kind not in INVITE_KINDS:
        raise HTTPException(status_code=422, detail="Unknown invite kind")
    planet_id = str(payload.get("planet_id") or "")[:160]
    if planet_id:
        planet_id = canonical_planet_id(db, planet_id,
                                        allow_worlds=True)
    boosted = bool(payload.get("boosted"))
    if boosted:
        credits.precheck(db, user, "invite_boost")
    invite = m.StarphoneInvite(
        sender_id=user.id, recipient_id=target.id, kind=kind,
        planet_id=planet_id,
        party_code=str(payload.get("party_code") or "")[:40],
        message=_safe_text(str(payload.get("message") or ""), 300,
                           "Invite message"),
        status="pending", boosted=boosted,
        expires_at=_now() + dt.timedelta(days=7))
    db.add(invite)
    db.commit()
    receipt = {"credits_charged": 0}
    if boosted:
        receipt = _charge(db, user, "invite_boost",
                          f"invite-boost:{invite.id}",
                          "Starphone boosted invite")
    return {"invite": _invite_out(db, user, invite), **receipt,
            "note": "Basic invites free; optional boost 1 credit "
                    "shown first, success-only; owner James 0."}


@router.post("/invites/{invite_id}/respond")
def invite_respond(invite_id: str, payload: dict,
                   db: Session = Depends(get_db),
                   user: m.User = Depends(get_current_user)):
    try:
        invite = db.get(m.StarphoneInvite, uuid.UUID(invite_id))
    except (ValueError, TypeError):
        invite = None
    if (not invite or invite.recipient_id != user.id
            or is_blocked_either(db, user.id, invite.sender_id)):
        raise HTTPException(status_code=404, detail="Invite not found")
    if invite.expires_at and _aware(invite.expires_at) < _now():
        invite.status = "expired"
        db.commit()
        raise HTTPException(status_code=410, detail="Invite expired")
    accept = bool(payload.get("accept"))
    invite.status = "accepted" if accept else "declined"
    db.commit()
    party = None
    if accept and invite.party_code:
        party_row = (db.query(m.PartySession).filter(
            m.PartySession.code == invite.party_code).first())
        if party_row and party_row.status in ("open", "active"):
            party = _join_party_row(db, user, party_row)
    return {"invite": _invite_out(db, user, invite),
            "route": _invite_route(invite) if accept else "/starphone",
            "party": party, "credits_charged": 0}


def _conversation(db: Session, a_id, b_id) -> m.Conversation:
    lo, hi = sorted([str(a_id), str(b_id)])
    title = f"dm:{lo}:{hi}"
    row = (db.query(m.Conversation)
           .filter(m.Conversation.title == title).first())
    if row is None:
        row = m.Conversation(title=title)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def _message_out(row: m.Message, viewer: m.User) -> dict:
    kind, text = "text", row.content or ""
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict) and parsed.get("kind") == "voice_note":
            kind, text = "voice_note", str(parsed.get("transcript") or "")
    except (ValueError, TypeError):
        pass
    return {"id": str(row.id), "kind": kind, "text": text,
            "mine": row.sender_id == viewer.id,
            "created_at": row.created_at.isoformat()
            if row.created_at else None,
            "note": ("Voice note = transcript envelope spoken back "
                     "by browser voice; no audio upload is claimed."
                     if kind == "voice_note" else "")}


@router.get("/messages/{user_id}")
def get_messages(user_id: str, db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    target = _target_or_404(db, user, user_id)
    if not _are_friends(db, user.id, target.id):
        raise HTTPException(status_code=403,
                            detail="Starphone messages are friend-only")
    convo = _conversation(db, user.id, target.id)
    rows = (db.query(m.Message)
            .filter(m.Message.conversation_id == convo.id)
            .order_by(m.Message.created_at.asc()).limit(200).all())
    for row in rows:
        if row.sender_id != user.id:
            row.is_read = True
    db.commit()
    return {"friend": _public(db, user, target),
            "messages": [_message_out(r, user) for r in rows],
            "credits_charged": 0}


@router.post("/messages")
def send_message(payload: dict, db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    target = _target_or_404(db, user, str(payload.get("recipient") or ""))
    if not _are_friends(db, user.id, target.id):
        raise HTTPException(status_code=403,
                            detail="Starphone messages are friend-only")
    kind = str(payload.get("kind") or "text")
    text = _safe_text(str(payload.get("text") or ""), 1000, "Message")
    if not text:
        raise HTTPException(status_code=422, detail="Message is empty")
    convo = _conversation(db, user.id, target.id)
    recent = (db.query(m.Message).filter(
        m.Message.conversation_id == convo.id,
        m.Message.sender_id == user.id).order_by(
        m.Message.created_at.desc()).first())
    content = (json.dumps({"kind": "voice_note", "transcript": text})
               if kind == "voice_note" else text)
    if recent and recent.content == content and recent.created_at \
            and _aware(recent.created_at) > _now() - dt.timedelta(seconds=5):
        return {"message": _message_out(recent, user),
                "duplicate": True, "credits_charged": 0}
    row = m.Message(conversation_id=convo.id, sender_id=user.id,
                    content=content, is_read=False)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"message": _message_out(row, user), "credits_charged": 0,
            "note": "Basic friend text/voice-note transcript is a "
                    "free safety/social exception."}


@router.post("/calls")
def start_call(payload: dict, db: Session = Depends(get_db),
               user: m.User = Depends(get_current_user)):
    target = _target_or_404(db, user, str(payload.get("callee") or ""))
    if target.id == user.id:
        raise HTTPException(status_code=400, detail="Cannot call yourself")
    callee_settings = settings_for(db, target)
    friends = _are_friends(db, user.id, target.id)
    if not friends and (callee_settings["friend_only"]
                        or not callee_settings["stranger_calls"]):
        raise HTTPException(status_code=403, detail=(
            "Calls are friend-only by default and stranger calls are "
            "off. Add them as a friend first."))
    if callee_settings["do_not_disturb"]:
        raise HTTPException(status_code=409, detail=(
            "Your friend has do-not-disturb on. Send a Starphone "
            "message or invite instead — nothing was charged."))
    # v39 group mesh: optional extra invited members, friend-only,
    # hard cap of 4 total participants (host + callee + extras).
    extra_raw = payload.get("members") or payload.get("invitees") or []
    if not isinstance(extra_raw, list):
        raise HTTPException(status_code=422,
                            detail="members must be a list")
    member_ids = [str(user.id), str(target.id)]
    for raw_member in extra_raw:
        person = _target_or_404(db, user, str(raw_member))
        if person.id == user.id or str(person.id) in member_ids:
            continue
        if not _are_friends(db, user.id, person.id):
            raise HTTPException(status_code=403, detail=(
                "Group call members are friend-only. Add them as "
                "a friend first; nothing was charged."))
        if settings_for(db, person)["do_not_disturb"]:
            raise HTTPException(status_code=409, detail=(
                "A group member has do-not-disturb on; nothing "
                "was charged."))
        member_ids.append(str(person.id))
    if len(member_ids) > GROUP_CALL_MAX:
        raise HTTPException(status_code=409, detail=(
            f"Group calls are capped at {GROUP_CALL_MAX} people "
            "for a reliable mesh; nothing was charged."))
    group = bool(payload.get("group_call")) or len(member_ids) > 2
    action = "starphone_group_call" if group else "starphone_call"
    # Caller must be able to pay when the call CONNECTS (accept
    # itself is free in v39); precheck only, no charge yet.
    credits.precheck(db, user, action)
    call = m.StarphoneCall(
        caller_id=user.id, callee_id=target.id, status="ringing",
        group_call=group, members=member_ids,
        party_code=str(payload.get("party_code") or "")[:40],
        signal={"messages": [], "participants": member_ids,
                "joined": [str(user.id)]})
    db.add(call)
    db.commit()
    return {"call": _call_out(db, user, call, with_signal=True),
            "credits_charged": 0,
            "note": "Ringing and accepting are free. The caller/"
                    "group host is charged only when the call "
                    "connects (1 credit, group 2, up to 10 "
                    "minutes, shown first; owner James 0)."}


def _call_or_404(db: Session, user: m.User, call_id: str) -> m.StarphoneCall:
    try:
        call = db.get(m.StarphoneCall, uuid.UUID(call_id))
    except (ValueError, TypeError):
        call = None
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    if str(user.id) not in _call_participants(call):
        raise HTTPException(status_code=404, detail="Call not found")
    other = call.callee_id if call.caller_id == user.id else call.caller_id
    if is_blocked_either(db, user.id, other):
        raise HTTPException(status_code=404, detail="Call not found")
    return call


def _fail_call(db: Session, call: m.StarphoneCall,
               reason: str) -> dict:
    """Fail a call: no charge before connect; a failure reported
    within the grace window after connecting (with a reason)
    reverses the connect charge exactly once."""
    if call.status == "failed":
        return {"credits_reversed": call.credits_reversed or 0,
                "reversed_now": False}
    was_connected = call.status == "connected"
    _transition_call(call, "failed")
    call.end_reason = (reason or "failed")[:60]
    call.ended_at = _now()
    reversal = {"credits_reversed": call.credits_reversed or 0,
                "reversed_now": False}
    db.commit()
    if (was_connected and call.credits_charged
            and not call.credits_reversed and reason
            and call.connected_at
            and (_now() - _aware(call.connected_at)).total_seconds()
            <= CALL_GRACE_SECONDS):
        caller = db.get(m.User, call.caller_id)
        if caller is not None:
            reversal = credits.reverse_spend_idempotent(
                db, caller, call.credits_charged,
                f"starphone-call:{call.id}",
                "Starphone connection failed within grace window")
            call.credits_reversed = int(
                reversal.get("credits_reversed") or 0)
            db.commit()
    return reversal


@router.get("/calls/{call_id}")
def get_call(call_id: str, db: Session = Depends(get_db),
             user: m.User = Depends(get_current_user)):
    call = _call_or_404(db, user, call_id)
    _expire_call_if_needed(db, call)
    if call.status == "ringing" and call.started_at \
            and _aware(call.started_at) < _now() - dt.timedelta(minutes=2):
        _transition_call(call, "missed")
        call.end_reason = "missed"
        call.ended_at = _now()
        db.commit()
    return {"call": _call_out(db, user, call, with_signal=True)}


@router.post("/calls/{call_id}/respond")
def call_respond(call_id: str, payload: dict,
                 db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    call = _call_or_404(db, user, call_id)
    expired = _expire_call_if_needed(db, call)
    action = str(payload.get("action") or "")
    if expired and action not in ("end",):
        raise HTTPException(status_code=410, detail=(
            "Call ended: 10-minute block used up (time_cap). "
            "Start a new call to talk longer."))
    if action == "accept":
        if call.status == "accepted" and call.callee_id == user.id:
            return {"call": _call_out(db, user, call, with_signal=True),
                    "credits_charged": 0, "idempotent": True}
        if call.callee_id != user.id:
            raise HTTPException(status_code=403,
                                detail="Only the callee can accept")
        _transition_call(call, "accepted")  # 409 unless ringing
        call.answered_at = _now()
        db.commit()
        # v39 finalize-on-connect: accept charges NOBODY. The
        # caller/group host pays on POST /connected, so a call
        # that never connects is never charged.
        return {"call": _call_out(db, user, call, with_signal=True),
                "credits_charged": 0,
                "note": "Accepted free. Caller/group host is "
                        "charged only when the call connects "
                        "(POST connected); callee pays nothing; "
                        "owner James 0."}
    if action == "decline":
        if call.callee_id != user.id:
            raise HTTPException(status_code=403,
                                detail="Only the callee can decline")
        if call.status != "declined":
            _transition_call(call, "declined")
            call.end_reason = "declined"
            call.ended_at = _now()
            db.commit()
        return {"call": _call_out(db, user, call),
                "credits_charged": call.credits_charged}
    if action == "missed":
        if call.status != "missed":
            _transition_call(call, "missed")
            call.end_reason = "missed"
            call.ended_at = _now()
            db.commit()
        return {"call": _call_out(db, user, call),
                "credits_charged": call.credits_charged}
    if action == "end":
        if call.status not in CALL_TERMINAL:
            _transition_call(call, "ended")
            if not call.end_reason:
                call.end_reason = "ended"
            call.ended_at = _now()
            db.commit()
        return {"call": _call_out(db, user, call),
                "credits_charged": call.credits_charged}
    if action == "failed":
        reversal = _fail_call(db, call,
                              str(payload.get("reason") or "")[:60])
        return {"call": _call_out(db, user, call),
                "credits_charged": call.credits_charged,
                **reversal}
    raise HTTPException(status_code=422, detail="Unknown call action")


@router.post("/calls/{call_id}/connected")
def call_connected(call_id: str, payload: dict | None = None,
                   db: Session = Depends(get_db),
                   user: m.User = Depends(get_current_user)):
    """Finalize-on-connect (v39): the first participant to report
    a live connection charges the caller/group host once
    (1 credit, group 2; owner 0), starts the 10-minute block and
    returns expires_at/remaining. Replays are idempotent."""
    call = _call_or_404(db, user, call_id)
    if _expire_call_if_needed(db, call):
        raise HTTPException(status_code=410, detail=(
            "Call ended: 10-minute block used up (time_cap)."))
    if call.status == "connected":
        return {"call": _call_out(db, user, call, with_signal=True),
                "credits_charged": call.credits_charged,
                "charged_now": False, "idempotent": True,
                "expires_at": _iso(call.expires_at),
                "remaining_seconds": _call_remaining_seconds(call)}
    if call.status != "accepted":
        raise HTTPException(status_code=409, detail=(
            f"Call is {call.status}, not accepted — it cannot "
            "connect or be charged yet."))
    caller = db.get(m.User, call.caller_id)
    charge_action = ("starphone_group_call" if call.group_call
                     else "starphone_call")
    try:
        receipt = _charge(db, caller, charge_action,
                          f"starphone-call:{call.id}",
                          "Starphone connected voice call")
    except HTTPException:
        _transition_call(call, "failed")
        call.end_reason = "payment_failed"
        call.ended_at = _now()
        db.commit()
        raise
    _transition_call(call, "connected")
    call.connected_at = _now()
    call.expires_at = call.connected_at + dt.timedelta(
        minutes=CALL_BLOCK_MINUTES)
    call.credits_charged = int(receipt.get("credits_charged") or 0)
    db.commit()
    return {"call": _call_out(db, user, call, with_signal=True),
            "receipt": receipt,
            "credits_charged": call.credits_charged,
            "charged_now": bool(receipt.get("charged_now")),
            "expires_at": _iso(call.expires_at),
            "remaining_seconds": _call_remaining_seconds(call),
            "note": "Charged on connect only, once, for up to 10 "
                    "minutes; failure within 30 seconds with a "
                    "reason reverses it once; owner James 0."}


@router.post("/calls/{call_id}/failed")
def call_failed(call_id: str, payload: dict,
                db: Session = Depends(get_db),
                user: m.User = Depends(get_current_user)):
    call = _call_or_404(db, user, call_id)
    _expire_call_if_needed(db, call)
    reversal = _fail_call(db, call,
                          str(payload.get("reason") or "")[:60])
    return {"call": _call_out(db, user, call),
            "credits_charged": call.credits_charged, **reversal,
            "note": "Failed before connecting is never charged; "
                    "failure within 30 seconds of connecting "
                    "reverses the charge once."}


@router.post("/calls/{call_id}/end")
def call_end(call_id: str, payload: dict | None = None,
             db: Session = Depends(get_db),
             user: m.User = Depends(get_current_user)):
    call = _call_or_404(db, user, call_id)
    _expire_call_if_needed(db, call)
    if call.status not in CALL_TERMINAL:
        _transition_call(call, "ended")
        if not call.end_reason:
            call.end_reason = "ended"
        call.ended_at = _now()
        db.commit()
    return {"call": _call_out(db, user, call),
            "credits_charged": call.credits_charged}


def _join_response(db: Session, user: m.User, call: m.StarphoneCall,
                   already_member: bool, already_joined: bool) -> dict:
    out = _call_out(db, user, call, with_signal=True)
    return {"call": out, "already_member": already_member,
            "already_joined": already_joined,
            "participants": out["participants"],
            "roster": out["roster"], "joined": out["joined"],
            "status": call.status,
            "expires_at": out["expires_at"],
            "remaining_seconds": out["remaining_seconds"]}


@router.post("/calls/{call_id}/join")
def call_join(call_id: str, db: Session = Depends(get_db),
              user: m.User = Depends(get_current_user)):
    """Join a group mesh call (v39, cap 4 total).

    Mesh flow: the host does NOT offer to the first callee.
    Invited members (already on the roster), party members of
    the call's party, and friends of the host POST here; the
    server appends a broadcast "join" signal and existing
    members offer to the newcomer (recipient-addressed). A full
    mesh answers 409. Returns participants/roster/joined plus
    the call (with expires_at once connected). Re-joining while
    already joined is idempotent and emits no duplicate signal.
    """
    try:
        call = db.get(m.StarphoneCall, uuid.UUID(call_id))
    except (ValueError, TypeError):
        call = None
    if not call or not call.group_call:
        raise HTTPException(status_code=404, detail="Group call not found")
    if is_blocked_either(db, user.id, call.caller_id):
        raise HTTPException(status_code=404, detail="Group call not found")
    _expire_call_if_needed(db, call)
    if call.status in CALL_TERMINAL:
        raise HTTPException(status_code=409,
                            detail=f"Call already {call.status}")
    participants = _call_participants(call)
    signal = dict(call.signal or {})
    joined = [str(x) for x in signal.get("joined", [str(call.caller_id)])]
    already_member = str(user.id) in participants
    if already_member and str(user.id) in joined:
        return _join_response(db, user, call, True, True)
    if not already_member:
        allowed = _are_friends(db, call.caller_id, user.id)
        if not allowed and call.party_code:
            party = (db.query(m.PartySession)
                     .filter(m.PartySession.code == call.party_code)
                     .first())
            if party:
                allowed = bool(db.query(m.PartyMember).filter(
                    m.PartyMember.party_id == party.id,
                    m.PartyMember.user_id == user.id,
                    m.PartyMember.status != "left").first())
        if not allowed:
            raise HTTPException(status_code=403, detail=(
                "Group calls are for invited friends and party "
                "members only."))
        if settings_for(db, user)["do_not_disturb"]:
            raise HTTPException(status_code=409,
                                detail="Do-not-disturb is on for you")
        if len(participants) >= GROUP_CALL_MAX:
            raise HTTPException(status_code=409, detail=(
                f"Group call is full ({GROUP_CALL_MAX} people max "
                "for a reliable mesh); nothing was charged."))
        participants.append(str(user.id))
        call.members = participants
    joined.append(str(user.id))
    signal["participants"] = participants
    signal["joined"] = joined
    call.signal = signal
    db.commit()
    # Broadcast join signal: existing members offer to newcomer.
    _append_signal(db, call, user.id, "join",
                   {"user_id": str(user.id), "roster": participants,
                    "joined": joined})
    db.refresh(call)
    return _join_response(db, user, call, already_member, False)


@router.post("/calls/{call_id}/leave")
def call_leave(call_id: str, payload: dict | None = None,
               db: Session = Depends(get_db),
               user: m.User = Depends(get_current_user)):
    """Leave a call: appends a broadcast "leave" signal and drops
    the member from the joined mesh (roster history is retained
    for the GET detail backstop). The host leaving, or leaving a
    1:1 call, ends the call; other members keep talking."""
    call = _call_or_404(db, user, call_id)
    _expire_call_if_needed(db, call)
    signal = dict(call.signal or {})
    joined = [str(x) for x in signal.get("joined", [str(call.caller_id)])]
    was_joined = str(user.id) in joined
    joined = [x for x in joined if x != str(user.id)]
    signal["joined"] = joined
    call.signal = signal
    ends_call = (not call.group_call or call.caller_id == user.id
                 or len(joined) < 1)
    if ends_call and call.status not in CALL_TERMINAL:
        _transition_call(call, "ended")
        if not call.end_reason:
            call.end_reason = "host_left" if call.group_call else "ended"
        call.ended_at = _now()
    db.commit()
    if was_joined and call.status not in CALL_TERMINAL:
        _append_signal(db, call, user.id, "leave",
                       {"user_id": str(user.id), "joined": joined})
        db.refresh(call)
    out = _call_out(db, user, call, with_signal=True)
    return {"call": out, "participants": out["participants"],
            "roster": out["roster"], "joined": out["joined"],
            "status": call.status, "expires_at": out["expires_at"],
            "remaining_seconds": out["remaining_seconds"],
            "credits_charged": call.credits_charged}


def _append_signal(db: Session, call: m.StarphoneCall, sender_id,
                   kind: str, data, recipient_id=None,
                   recipient_raw: str = "") -> dict:
    """Append one sequenced signal row: seq assigned under the
    call row lock on Postgres (SELECT ... FOR UPDATE); on sqlite
    the unique (call_id, seq) constraint plus retry gives the
    same zero-loss ordering. Earlier offers/answers/candidates
    are never overwritten."""
    last_error: Exception | None = None
    for _attempt in range(5):
        try:
            if db.bind is not None and db.bind.dialect.name != "sqlite":
                (db.query(m.StarphoneCall)
                 .filter(m.StarphoneCall.id == call.id)
                 .with_for_update().first())
            current_max = (db.query(func.max(StarphoneSignal.seq))
                           .filter(StarphoneSignal.call_id == call.id)
                           .scalar()) or 0
            row = StarphoneSignal(
                call_id=call.id, seq=int(current_max) + 1,
                sender_id=sender_id, recipient_id=recipient_id,
                kind=kind, payload=data if data is not None else {})
            db.add(row)
            # Legacy mirror for older clients (capped; the table
            # above is append-only truth and never truncated).
            signal = dict(call.signal or {})
            messages = list(signal.get("messages", []))[-79:]
            messages.append({
                "seq": row.seq, "from": str(sender_id),
                "to": recipient_raw, "type": kind, "data": data,
                "at": _now().isoformat()})
            signal["messages"] = messages
            signal["participants"] = _call_participants(call)
            signal.setdefault("joined", [str(call.caller_id)])
            signal["last_seq"] = row.seq
            call.signal = signal
            db.commit()
            # v42 Starstream nudge (best-effort, background,
            # env-gated): hint only, after commit; the
            # append-only signal table stays truth, polling
            # remains fallback. Signal payload never leaves.
            try:
                from core import realtime as _rt
                _rt.publish_nudge("starphone", str(call.id),
                                  "starphone.signal",
                                  {"seq": row.seq,
                                   "signal_kind": kind},
                                  background=True)
            except Exception:
                pass
            return {"ok": True, "seq": row.seq,
                    "next_since": row.seq,
                    "signals": len(messages)}
        except IntegrityError as exc:  # seq race: retry fresh max
            db.rollback()
            last_error = exc
            refreshed = db.get(m.StarphoneCall, call.id)
            if refreshed is not None:
                call = refreshed
    raise HTTPException(status_code=409, detail=(
        f"Signal could not be sequenced, please retry ({last_error})"))


@router.post("/calls/{call_id}/signal")
def call_signal(call_id: str, payload: dict,
                db: Session = Depends(get_db),
                user: m.User = Depends(get_current_user)):
    """Append one signaling message (v39 append-only).

    Kinds: offer/answer/ice/ice-restart/ice-restart-request/
    join/leave/bye/connected/failed. Mesh flow: the host does
    not offer to the first callee — invitees POST /join (server
    appends a join signal) and existing members offer to the
    newcomer, addressed with to/recipient_id.
    """
    call = _call_or_404(db, user, call_id)
    if _expire_call_if_needed(db, call):
        raise HTTPException(status_code=410, detail=(
            "Call ended: 10-minute block used up (time_cap). "
            "Start a new call to talk longer."))
    kind = str(payload.get("type") or payload.get("kind") or "")
    if kind not in SIGNAL_KINDS:
        raise HTTPException(
            status_code=422,
            detail="Unknown signal type; allowed: "
                   + ", ".join(sorted(SIGNAL_KINDS)))
    if call.status in CALL_TERMINAL:
        raise HTTPException(status_code=409, detail=(
            f"Call already {call.status}; signaling is closed."))
    data = payload.get("data", payload.get("payload"))
    try:
        encoded = json.dumps(data)
    except (TypeError, ValueError):
        raise HTTPException(status_code=422,
                            detail="Signal payload must be JSON")
    if len(encoded.encode()) > SIGNAL_MAX_BYTES:
        raise HTTPException(status_code=413, detail="Signal too large")
    recipient_raw = str(payload.get("to")
                        or payload.get("recipient_id") or "")
    recipient_id = None
    if recipient_raw:
        if recipient_raw not in _call_participants(call):
            raise HTTPException(status_code=422, detail=(
                "Signal recipient is not a call participant"))
        if recipient_raw == str(user.id):
            raise HTTPException(status_code=422, detail=(
                "Signal recipient cannot be yourself"))
        recipient_id = uuid.UUID(recipient_raw)
    count = (db.query(func.count(StarphoneSignal.id))
             .filter(StarphoneSignal.call_id == call.id).scalar()) or 0
    if count >= SIGNAL_MAX_PER_CALL:
        raise HTTPException(status_code=429, detail=(
            "Signal limit for this call reached; end and redial "
            "if the connection is stuck."))
    result = _append_signal(db, call, user.id, kind, data,
                            recipient_id=recipient_id,
                            recipient_raw=recipient_raw)
    # A failed/bye SIGNAL also drives status (clients may signal
    # instead of POSTing /failed or /end): failed runs the same
    # grace-reversal path; bye ends 1:1/host calls and drops a
    # group member from the joined mesh otherwise.
    if kind == "failed":
        reason = ""
        if isinstance(data, dict):
            reason = str(data.get("reason") or "")[:60]
        db.refresh(call)
        reversal = _fail_call(db, call, reason)
        result.update({"status": call.status, **reversal})
    elif kind == "bye":
        db.refresh(call)
        if not call.group_call or call.caller_id == user.id:
            if call.status not in CALL_TERMINAL:
                _transition_call(call, "ended")
                if not call.end_reason:
                    call.end_reason = "ended"
                call.ended_at = _now()
                db.commit()
        else:
            signal = dict(call.signal or {})
            joined = [str(x) for x in signal.get(
                "joined", [str(call.caller_id)])
                if str(x) != str(user.id)]
            signal["joined"] = joined
            call.signal = signal
            db.commit()
        result["status"] = call.status
    return result


@router.get("/calls/{call_id}/signals")
def call_signals(call_id: str, since: int = Query(default=0, ge=0),
                 limit: int = Query(default=200, ge=1, le=500),
                 db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    """Poll append-only signals with seq > since (participants
    only; addressed signals only reach their recipient)."""
    call = _call_or_404(db, user, call_id)
    _expire_call_if_needed(db, call)
    rows = _visible_signals(db, call, user, since=since, limit=limit)
    next_since = rows[-1].seq if rows else since
    return {"signals": [_signal_out(r) for r in rows],
            "since": since, "next_since": next_since,
            "status": call.status,
            "expires_at": _iso(call.expires_at),
            "remaining_seconds": _call_remaining_seconds(call)}


@router.get("/map")
def personal_map(db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    return _map_payload(db, user)


def _entry_gate(db: Session, user: m.User, destination: str):
    """ONE gate for teleport / surprise / fast-travel (v39).

    Returns (route, label, landed). Landed means the planet is in
    the user's explored/landed ledger (planet_access AppEvents) —
    favorite, preview and history rows NEVER unlock. Owner James
    is landed everywhere. Home/ship are the member's own places.
    Raises 422/404 for non-canonical/unknown ids via
    canonical_planet_id; a valid but unlanded planet returns
    landed=False so each caller answers honestly (teleport 403,
    surprise/fast-travel flight-required)."""
    owner = plans.is_owner(user)
    if destination in ("home", "my-galaxy"):
        return "/my-galaxy", "My Home Galaxy", True
    if destination in ("ship", "ship-ai"):
        return "/ship-ai", "My Spaceship", True
    pid = canonical_planet_id(db, destination, allow_worlds=True)
    ever, _ = planet_access._explored(db, user)
    landed = bool(owner or pid in ever)
    if pid in dict(FLAGSHIP_PINS):
        return f"/{pid}", dict(FLAGSHIP_PINS)[pid], landed
    if pid in WORLD_PARTY_IDS:
        return "/my-galaxy", "My Home Galaxy", True
    summary = resolve_summary(db, pid) or {}
    return f"/planets/{pid}", summary.get("name") or pid, landed


def _teleport_receipt(db: Session, user: m.User, destination: str,
                      route: str, label: str, key: str,
                      action: str) -> dict:
    """Charge once per idempotency key and store the receipt so a
    replay returns the ORIGINAL receipt (route/label/charge) with
    no double charge; a different key is a new teleport."""
    existing = (db.query(StarphoneTeleportReceipt).filter(
        StarphoneTeleportReceipt.user_id == user.id,
        StarphoneTeleportReceipt.idempotency_key == key).first())
    if existing is not None:
        return {"route": existing.route,
                "destination": existing.destination,
                "label": existing.label,
                "credits_charged": existing.credits_charged,
                "charged_now": False, "idempotent_replay": True,
                "idempotency_key": key}
    receipt = _charge(db, user, action, f"teleport:{key}",
                      f"Map teleport to {label}")
    row = StarphoneTeleportReceipt(
        user_id=user.id, idempotency_key=key,
        destination=destination, route=route, label=label,
        credits_charged=int(receipt.get("credits_charged") or 0))
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = (db.query(StarphoneTeleportReceipt).filter(
            StarphoneTeleportReceipt.user_id == user.id,
            StarphoneTeleportReceipt.idempotency_key == key).first())
        if existing is not None:
            return {"route": existing.route,
                    "destination": existing.destination,
                    "label": existing.label,
                    "credits_charged": existing.credits_charged,
                    "charged_now": False, "idempotent_replay": True,
                    "idempotency_key": key}
        raise
    return {"route": route, "destination": destination,
            "label": label, **receipt, "idempotent_replay": False,
            "idempotency_key": key}


def _teleport_key(payload: dict) -> str:
    key = str(payload.get("idempotency_key") or "").strip()
    if not key:
        key = f"auto:{secrets.token_hex(12)}"
    if len(key) > 200:
        raise HTTPException(status_code=422,
                            detail="idempotency_key too long")
    return key


@router.post("/map/teleport")
def teleport(payload: dict, db: Session = Depends(get_db),
             user: m.User = Depends(get_current_user)):
    destination = payload.get("destination") or payload.get("planet_id")
    if not isinstance(destination, str) or not destination.strip():
        raise HTTPException(status_code=422,
                            detail="destination is required")
    destination = destination.strip()
    # Replay first: the same key returns the original receipt even
    # before re-checking the gate (no double charge, stable route).
    key = _teleport_key(payload)
    if payload.get("idempotency_key"):
        existing = (db.query(StarphoneTeleportReceipt).filter(
            StarphoneTeleportReceipt.user_id == user.id,
            StarphoneTeleportReceipt.idempotency_key == key).first())
        if existing is not None:
            return {**_teleport_receipt(
                        db, user, existing.destination, existing.route,
                        existing.label, key, "planet_teleport"),
                    "note": "Idempotent replay: original teleport "
                            "receipt, no second charge."}
    route, label, landed = _entry_gate(db, user, destination)
    if not landed:
        raise HTTPException(status_code=403, detail=(
            "Teleport denied: this planet is not unlocked on "
            "your map yet — favorite/preview/history do not "
            "unlock it. Fly your spaceship there and land first; "
            "landing unlocks it, then you can teleport back "
            "through your map instead of flying. "
            "flight_required: start a spaceship flight to this "
            "new planet. Nothing was charged."))
    result = _teleport_receipt(db, user, destination, route, label,
                               key, "planet_teleport")
    return {**result,
            "note": "Teleport 1 credit shown first, success-only, "
                    "idempotent per key (same key replays the "
                    "original receipt, a new key charges again); "
                    "revisits never recount planet allowance; "
                    "owner James 0/all unlocked."}


@router.post("/map/surprise")
@router.post("/map/fast-travel")
@router.post("/map/fasttravel")
def surprise_fast_travel(payload: dict | None = None,
                         db: Session = Depends(get_db),
                         user: m.User = Depends(get_current_user)):
    """Surprise jump / fast-travel through the SAME entry gate.

    A landed destination teleports (1 credit, idempotent key);
    a NEW planet is never teleported to — the answer is an honest
    flight-required response with a free preview route, so voice
    'surprise me' / fast-travel cannot bypass spaceship flight
    or the planet allowance."""
    payload = payload or {}
    destination = payload.get("destination") or payload.get("planet_id")
    if destination is None:
        cls = secrets.choice(list(PLANET_CLASS_RANGES))
        n = secrets.randbelow(PLANET_CLASS_RANGES[cls]) + 1
        destination = f"{cls}-{n}"
    if not isinstance(destination, str) or not destination.strip():
        raise HTTPException(status_code=422,
                            detail="destination must be a planet id")
    destination = destination.strip()
    route, label, landed = _entry_gate(db, user, destination)
    if not landed:
        return {
            "flight_required": True, "teleport_denied": True,
            "destination": destination, "label": label,
            "route": f"/starphone?tab=flight&planet={destination}",
            "preview_route": route, "credits_charged": 0,
            "note": "Surprise/fast-travel found a NEW planet: "
                    "teleport is only for landed planets, so fly "
                    "your spaceship there first (flight shown "
                    "first, landing unlocks map teleport). "
                    "Preview is free; nothing was charged.",
        }
    key = _teleport_key(payload)
    result = _teleport_receipt(db, user, destination, route, label,
                               key, "surprise_jump")
    return {**result, "flight_required": False,
            "note": "Surprise/fast-travel to a landed planet: "
                    "1 credit, idempotent per key; owner James 0."}


def _flight_events(planet_id: str) -> list[dict]:
    seed = hashlib.sha256(planet_id.encode()).hexdigest()
    kinds = ["asteroid ribbon", "comet tail crossing",
             "star-lane beacon", "nebula current", "portal ring drift",
             "solar wind gust", "moon-shadow lane", "aurora sea"]
    events = []
    for i in range(4):
        n = int(seed[i * 8:(i + 1) * 8], 16)
        events.append({
            "n": i + 1, "kind": kinds[n % len(kinds)],
            "prompt": [
                "Steer through the glowing lane (tap/keys/voice) or "
                "take the calm auto-route — accessibility route "
                "always finishes.",
                "Scan the passing wonder and log it in your journal.",
                "Choose: ribbon shortcut (skill) or wide safe arc "
                "(no fail). Both arrive.",
                "Final approach: match the landing beacon rhythm, "
                "then touch down for the unlock ceremony.",
            ][i],
            "energy": 10 + (n % 15),
        })
    return events


@router.post("/flight/start")
def flight_start(payload: dict, db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    raw_planet = payload.get("planet_id")
    if not isinstance(raw_planet, str) or not raw_planet.strip():
        raise HTTPException(status_code=422,
                            detail="planet_id is required")
    planet_id = canonical_planet_id(db, raw_planet.strip())
    summary = resolve_summary(db, planet_id)
    if not summary:
        raise HTTPException(status_code=404, detail="Planet not found")
    ever, _ = planet_access._explored(db, user)
    owner = plans.is_owner(user)
    if planet_id in ever and not owner:
        raise HTTPException(status_code=409, detail=(
            "Already unlocked on your map — teleport back through "
            "your Starphone map (1 credit) instead of flying."))
    allowance = planet_access.status(db, user)
    if not allowance["unlimited"] and (allowance["remaining"] or 0) <= 0:
        raise HTTPException(status_code=403, detail=(
            "No new-planet allowance left this month, so this "
            "flight cannot land/unlock yet. Revisits and teleport "
            "to unlocked planets stay open; upgrade or wait for "
            f"the {allowance['reset_date']} reset. Nothing charged."))
    flight_id = uuid.uuid4()
    receipt = _charge(db, user, "ship_travel", f"flight:{flight_id}",
                      f"Spaceship flight to new planet {planet_id}")
    events = _flight_events(planet_id)
    flight = m.FlightSession(
        id=flight_id, user_id=user.id, planet_id=planet_id,
        status="flying",
        route={"events": events, "energy_start": 100,
               "energy_cost": sum(e["energy"] for e in events),
               "destination": summary.get("name") or planet_id,
               "genre": summary.get("genre") or "",
               "class_label": summary.get("class_label") or "",
               "scanned": False},
        credits_charged=int(receipt.get("credits_charged") or 0))
    db.add(flight)
    db.commit()
    return {"flight": _flight_out(flight), **receipt,
            "note": "Flight to a NEW planet 1 credit shown first, "
                    "success-only; landing counts the distinct new "
                    "planet toward allowance once and unlocks map "
                    "teleport; owner James 0."}


def _flight_out(flight: m.FlightSession) -> dict:
    return {"id": str(flight.id), "planet_id": flight.planet_id,
            "status": flight.status, "route": flight.route or {},
            "credits_charged": flight.credits_charged,
            "route_path": f"/planets/{flight.planet_id}"}


def _flight_or_404(db: Session, user: m.User,
                   flight_id: str) -> m.FlightSession:
    try:
        flight = db.get(m.FlightSession, uuid.UUID(flight_id))
    except (ValueError, TypeError):
        flight = None
    if not flight or flight.user_id != user.id:
        raise HTTPException(status_code=404, detail="Flight not found")
    return flight


@router.post("/flight/{flight_id}/scan")
def flight_scan(flight_id: str, db: Session = Depends(get_db),
                user: m.User = Depends(get_current_user)):
    flight = _flight_or_404(db, user, flight_id)
    if flight.status != "flying":
        raise HTTPException(status_code=409, detail="Flight not active")
    receipt = _charge(db, user, "planet_scan", f"scan:{flight.id}",
                      f"Exploration scan {flight.planet_id}")
    route = dict(flight.route or {})
    route["scanned"] = True
    flight.route = route
    db.commit()
    summary = resolve_summary(db, flight.planet_id) or {}
    seed = int(hashlib.sha256(flight.planet_id.encode()).hexdigest()[:8], 16)
    return {"flight": _flight_out(flight), **receipt,
            "discovery": {
                "name": summary.get("name") or flight.planet_id,
                "genre": summary.get("genre") or "",
                "setting": summary.get("setting") or "",
                "moons": seed % 6, "suns": 1 + (seed >> 4) % 3,
                "galaxy_note": "Seeded celestial system (moons/suns/"
                               "stars/galaxy) is detailed on the "
                               "planet page after landing; celestial "
                               "bodies never inflate 1,000,153.",
                "story_hook": "Scanner catches a story signal: this "
                              "planet has its own 12-chapter plot, "
                              "inside character/citizen stories, "
                              "side/mini quests and 3+ playable "
                              "mini-games waiting on landing.",
            },
            "note": "Scan 1 credit shown first, once per flight, "
                    "success-only; owner James 0."}


@router.post("/flight/{flight_id}/complete")
def flight_complete(flight_id: str, payload: dict,
                    db: Session = Depends(get_db),
                    user: m.User = Depends(get_current_user)):
    flight = _flight_or_404(db, user, flight_id)
    if flight.status == "landed":
        return {"flight": _flight_out(flight), "already_unlocked": True,
                "route": f"/planets/{flight.planet_id}"}
    if flight.status != "flying":
        raise HTTPException(status_code=409, detail="Flight not active")
    completed = int(payload.get("events_completed") or 0)
    if completed < 3 and not plans.is_owner(user):
        raise HTTPException(status_code=422, detail=(
            "Finish at least 3 flight events (or the calm "
            "accessibility auto-route) before landing. Nothing "
            "extra was charged."))
    explored = planet_access.explore(db, user, flight.planet_id)
    flight.status = "landed"
    flight.landed_at = _now()
    db.commit()
    summary = resolve_summary(db, flight.planet_id) or {}
    return {
        "flight": _flight_out(flight), "explored": explored,
        "route": f"/planets/{flight.planet_id}",
        "unlock_ceremony": (
            f"✨ Landing complete — {summary.get('name') or flight.planet_id} "
            "is now unlocked on your personal Multiverse map. Next "
            "time, teleport back through your Starphone map instead "
            "of flying. New planets still need a spaceship flight."),
        "anti_cheat_note": ("Server validates destination, "
                            "allowance, credits and unlock state; "
                            "flight-event completion is client "
                            "attestation (calm auto-route included), "
                            "not cryptographic proof."),
    }


@router.post("/flight/{flight_id}/abandon")
def flight_abandon(flight_id: str, db: Session = Depends(get_db),
                   user: m.User = Depends(get_current_user)):
    flight = _flight_or_404(db, user, flight_id)
    if flight.status == "flying":
        flight.status = "abandoned"
        db.commit()
    return {"flight": _flight_out(flight),
            "note": "Flight abandoned; planet stays locked/fogged "
                    "until a landing unlocks it."}


def _bump_party(party: m.PartySession) -> int:
    """Versioned polling (v39): every party mutation increments
    version exactly once, inside the same commit."""
    party.version = int(party.version or 1) + 1
    return party.version


def _lock_party(db: Session, party: m.PartySession) -> None:
    """Row-lock the party on Postgres so objective/reward/vitals
    mutations serialize; sqlite relies on the unique claim
    constraint + sequential writes (tests, local dev)."""
    if db.bind is not None and db.bind.dialect.name != "sqlite":
        (db.query(m.PartySession)
         .filter(m.PartySession.id == party.id)
         .with_for_update().first())
        db.refresh(party)


# --- v40 party boards -------------------------------------------------
# In-process per-party locks serialize board mutations + event seq
# assignment on sqlite; the party row FOR UPDATE lock does the
# same across instances on Postgres. Unique (party_code, seq) is
# the backstop either way.
_PARTY_LOCKS_GUARD = threading.Lock()
_PARTY_LOCKS: dict[str, list] = {}


@contextmanager
def _party_board_lock(code: str):
    key = f"party-board:{(code or '').upper()}"
    with _PARTY_LOCKS_GUARD:
        entry = _PARTY_LOCKS.setdefault(key, [threading.RLock(), 0])
        entry[1] += 1
        lock = entry[0]
    lock.acquire()
    try:
        yield
    finally:
        lock.release()
        with _PARTY_LOCKS_GUARD:
            entry = _PARTY_LOCKS.get(key)
            if entry is not None and entry[0] is lock:
                entry[1] -= 1
                if entry[1] <= 0:
                    del _PARTY_LOCKS[key]


def _append_party_event(db: Session, party: m.PartySession, kind: str,
                        member_id, payload: dict) -> PartyEvent:
    """Append-only board feed row. Caller holds the party board
    lock (and row lock on Postgres) and commits."""
    if len(json.dumps(payload, default=str).encode()) > 2000:
        payload = {"truncated": True}
    last = (db.query(func.coalesce(func.max(PartyEvent.seq), 0))
            .filter(PartyEvent.party_code == party.code).scalar())
    row = PartyEvent(party_code=party.code, seq=int(last or 0) + 1,
                     kind=kind, member_id=member_id, payload=payload)
    db.add(row)
    db.flush()
    # v42 Starstream nudge (best-effort, background, env-gated):
    # transport hint only — this append-only board stays truth
    # and polling remains fallback. No payload content is sent.
    try:
        from core import realtime as _rt
        _rt.publish_nudge("party", party.code, f"party.{kind}",
                          {"seq": row.seq}, background=True)
    except Exception:
        pass
    return row


def _party_objective_keys(state: dict) -> list[str]:
    try:
        goal = int(state.get("goal", 3))
    except (TypeError, ValueError):
        goal = 3
    goal = max(1, min(20, goal))
    return [f"objective-{i}" for i in range(1, goal + 1)] + ["main"]


def _objective_token_value(party: m.PartySession, user_id,
                           objective_key: str) -> str:
    """Deterministic per-member-per-objective token (HMAC over
    the server secret) so the owning member can be re-shown their
    own token on start/board fetch while only its SHA-256 hash
    is stored. Friction, not proof of play (see docstring)."""
    msg = (f"party-objective:{party.id}:{user_id}:"
           f"{objective_key}").encode()
    return hmac.new(str(settings.SECRET_KEY).encode(), msg,
                    hashlib.sha256).hexdigest()[:48]


def _issue_objective_tokens(db: Session, party: m.PartySession,
                            user_ids: list,
                            reset_issued: bool = False) -> dict:
    """Issue (or re-show) objective tokens for members. Caller
    commits. Returns {str(user_id): [{objective_key, token}]}."""
    keys = _party_objective_keys(party.state or {})
    out: dict[str, list] = {}
    for user_id in user_ids:
        rows = []
        for objective_key in keys:
            token = _objective_token_value(party, user_id,
                                           objective_key)
            token_hash = hashlib.sha256(token.encode()).hexdigest()
            row = (db.query(PartyObjectiveToken).filter(
                PartyObjectiveToken.party_id == party.id,
                PartyObjectiveToken.user_id == user_id,
                PartyObjectiveToken.objective_key == objective_key)
                .first())
            if row is None:
                row = PartyObjectiveToken(
                    party_id=party.id, party_code=party.code,
                    user_id=user_id, objective_key=objective_key,
                    token_hash=token_hash, issued_at=_now())
                db.add(row)
            else:
                row.token_hash = token_hash
                row.party_code = party.code
                if reset_issued and not row.completions:
                    # Party (re)start: minimum-elapsed runs from
                    # the start, not from an earlier issue.
                    row.issued_at = _now()
            rows.append({"objective_key": objective_key,
                         "token": token})
        out[str(user_id)] = rows
    db.flush()
    return out


def _claim_party_reward(db: Session, party: m.PartySession,
                        member: m.PartyMember, user: m.User,
                        objective_key: str,
                        state: dict) -> tuple[dict | None, bool]:
    """Claim-once individual reward (v39, shared by the legacy
    action complete and the v40 board main completion). Mutates
    state/member and adds claim rows; caller appends the board
    event, bumps version and commits (IntegrityError = lost the
    concurrent-claim race, exactly one reward granted)."""
    existing_claim = (db.query(PartyRewardClaim).filter(
        PartyRewardClaim.party_id == party.id,
        PartyRewardClaim.user_id == user.id,
        PartyRewardClaim.objective_key == objective_key).first())
    legacy = None
    if existing_claim is None and objective_key == "main":
        legacy = (db.query(m.AppEvent).filter(
            m.AppEvent.user_id == user.id,
            m.AppEvent.event_type == "party_reward",
            m.AppEvent.feature
            == f"party-reward:{party.code}"[:100]).first())
    if existing_claim is not None or legacy is not None:
        return None, True
    seed = int(hashlib.sha256(
        f"{party.code}|{user.id}|{objective_key}".encode()
    ).hexdigest()[:8], 16)
    reward = {
        "xp": 40 + seed % 60,
        "loot": ["Starlight Keepsake", "Moonberry Tonic",
                 "Companion Ribbon", "Emblem Spark",
                 "Checkpoint Lantern"][seed % 5],
        "objective_key": objective_key,
        "note": "Individual reward (not shared/duplicated); "
                "earned rewards included, no extra charge.",
    }
    db.add(PartyRewardClaim(party_id=party.id, user_id=user.id,
                            objective_key=objective_key,
                            reward=reward))
    db.add(m.AppEvent(user_id=user.id, event_type="party_reward",
                      feature=f"party-reward:{party.code}"[:100],
                      meta={"party_code": party.code,
                            "planet_id": party.planet_id,
                            "objective_key": objective_key,
                            "reward": reward}))
    claimed = list(state.get("rewards_claimed", []))
    if str(user.id) not in claimed:
        claimed.append(str(user.id))
    state["rewards_claimed"] = claimed
    party.state = state
    member.status = "ready"
    return reward, False


def _join_party_row(db: Session, user: m.User,
                    party: m.PartySession) -> dict:
    with _party_board_lock(party.code):
        return _join_party_row_locked(db, user, party)


def _join_party_row_locked(db: Session, user: m.User,
                           party: m.PartySession) -> dict:
    if is_blocked_either(db, user.id, party.host_id):
        raise HTTPException(status_code=404, detail="Party not found")
    member = (db.query(m.PartyMember).filter(
        m.PartyMember.party_id == party.id,
        m.PartyMember.user_id == user.id).first())
    changed = member is None or member.status == "left"
    if member is None:
        member = m.PartyMember(party_id=party.id, user_id=user.id,
                               role="member", health=100, mana=50,
                               status="ready")
        db.add(member)
    else:
        member.status = "ready"
    if changed:
        _append_party_event(db, party, "joined", user.id,
                            {"user_id": str(user.id)})
        _bump_party(party)
    db.commit()
    return _party_out(db, user, party)


@router.post("/party")
def party_create(payload: dict, db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    planet_id = str(payload.get("planet_id") or "")[:160]
    if planet_id:
        planet_id = canonical_planet_id(db, planet_id,
                                        allow_worlds=True)
    kind = str(payload.get("activity_kind") or "quest")
    if kind not in ACTIVITY_KINDS:
        raise HTTPException(status_code=422, detail="Unknown activity")
    code = "PARTY-" + secrets.token_hex(3).upper()
    receipt = _charge(db, user, "party_host", f"party-host:{code}",
                      "Host same-planet co-op party")
    party = m.PartySession(
        code=code, host_id=user.id, planet_id=planet_id,
        activity_kind=kind,
        activity_ref=str(payload.get("activity_ref") or "")[:200],
        title=_safe_text(str(payload.get("title")
                             or "Co-op adventure"), 200, "Party title")
        or "Co-op adventure",
        status="open", version=1,
        state={"objective": "Meet up on this planet, then start "
                            "the shared adventure together.",
               "progress": 0, "goal": 3, "checkpoint": "party-start",
               "rewards_claimed": []})
    db.add(party)
    db.flush()
    db.add(m.PartyMember(party_id=party.id, user_id=user.id,
                         role="host", health=100, mana=50,
                         status="ready"))
    _append_party_event(db, party, "created", user.id, {
        "user_id": str(user.id), "planet_id": planet_id,
        "activity_kind": kind, "title": party.title})
    db.commit()
    return {"party": _party_out(db, user, party), **receipt,
            "note": "Hosting a party 2 credits shown first, "
                    "success-only; joining is free social; starting "
                    "the quest/game/boss entry costs each player "
                    "shown first; owner James 0."}


@router.post("/party/join")
def party_join(payload: dict, db: Session = Depends(get_db),
               user: m.User = Depends(get_current_user)):
    code = str(payload.get("code") or "").strip().upper()
    party = (db.query(m.PartySession)
             .filter(m.PartySession.code == code).first())
    if not party or party.status not in ("open", "active"):
        raise HTTPException(status_code=404, detail="Party not found")
    return {"party": _join_party_row(db, user, party),
            "credits_charged": 0}


def _party_member_or_404(db: Session, user: m.User,
                         code: str) -> tuple[m.PartySession, m.PartyMember]:
    party = (db.query(m.PartySession)
             .filter(m.PartySession.code == code.upper()).first())
    if not party:
        raise HTTPException(status_code=404, detail="Party not found")
    member = (db.query(m.PartyMember).filter(
        m.PartyMember.party_id == party.id,
        m.PartyMember.user_id == user.id,
        m.PartyMember.status != "left").first())
    if not member:
        raise HTTPException(status_code=403,
                            detail="Join the party first")
    return party, member


@router.get("/party/{code}")
def party_get(code: str,
              since_version: int | None = Query(default=None, ge=0),
              db: Session = Depends(get_db),
              user: m.User = Depends(get_current_user)):
    """Versioned polling (v39): ?since_version=N returns
    {unchanged: true, version} when nothing mutated, otherwise
    the full party state with its new version."""
    party, _member = _party_member_or_404(db, user, code)
    version = int(party.version or 1)
    if since_version is not None and since_version >= version:
        return {"unchanged": True, "version": version, "party": None}
    return {"unchanged": False, "version": version,
            "party": _party_out(db, user, party)}


@router.post("/party/{code}/start")
def party_start(code: str, payload: dict,
                db: Session = Depends(get_db),
                user: m.User = Depends(get_current_user)):
    with _party_board_lock(code):
        return _party_start_locked(code, payload, db, user)


def _party_start_locked(code: str, payload: dict, db: Session,
                        user: m.User):
    party, member = _party_member_or_404(db, user, code)
    _lock_party(db, party)
    member = (db.query(m.PartyMember).filter(
        m.PartyMember.party_id == party.id,
        m.PartyMember.user_id == user.id,
        m.PartyMember.status != "left").first()) or member
    was_active = party.status == "active"
    action = {"minigame": "minigame_play", "boss": "boss_fight"}.get(
        party.activity_kind, "quest_play")
    receipt = _charge(
        db, user, action,
        f"party-start:{party.code}:{party.activity_kind}:"
        f"{party.activity_ref or 'main'}",
        f"Co-op {party.activity_kind} entry")
    member.status = "playing"
    party.status = "active"
    state = dict(party.state or {})
    state.setdefault("objective",
                     "Complete 3 shared objectives together; help/"
                     "revive each other; individual rewards at "
                     "the end, anti-farm claim-once.")
    state.setdefault("progress", 0)
    state.setdefault("goal", 3)
    party.state = state
    # v40 party boards: issue per-member-per-objective tokens on
    # start (hash stored; each member is re-shown only their own
    # on start/board fetch) and append the started feed event on
    # the first transition to active.
    member_ids = [row.user_id for row in db.query(m.PartyMember).filter(
        m.PartyMember.party_id == party.id,
        m.PartyMember.status != "left").all()]
    tokens = _issue_objective_tokens(
        db, party, member_ids, reset_issued=not was_active)
    if not was_active:
        _append_party_event(db, party, "started", user.id, {
            "user_id": str(user.id),
            "objective_keys": _party_objective_keys(state),
            "goal": int(state.get("goal", 3))})
    _bump_party(party)
    db.commit()
    return {"party": _party_out(db, user, party), **receipt,
            "objective_tokens": tokens.get(str(user.id), []),
            "board": f"/v1/starphone/party/{party.code}/board",
            "note": "Each player pays their own entry shown first, "
                    "success-only, idempotent per party activity; "
                    "owner James 0. Guests are never silently "
                    "charged by the host. Objective completion on "
                    "the party board needs your objective token "
                    "(5s cooldown between completions)."}


@router.post("/party/{code}/action")
def party_action(code: str, payload: dict,
                 db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    # Legacy action path stays backward compatible (v40); it now
    # also writes party board events. Token+cooldown completion
    # lives on POST /party/{code}/board/complete.
    with _party_board_lock(code):
        return _party_action_locked(code, payload, db, user)


def _party_action_locked(code: str, payload: dict, db: Session,
                         user: m.User):
    party, member = _party_member_or_404(db, user, code)
    _lock_party(db, party)
    # Re-read membership under the lock (status may have changed).
    member = (db.query(m.PartyMember).filter(
        m.PartyMember.party_id == party.id,
        m.PartyMember.user_id == user.id,
        m.PartyMember.status != "left").first()) or member
    action = str(payload.get("action") or "")
    state = dict(party.state or {})
    if action == "objective":
        goal = int(state.get("goal", 3))
        current = int(state.get("progress", 0))
        if payload.get("progress") is not None:
            try:
                wanted = int(payload["progress"])
            except (TypeError, ValueError):
                raise HTTPException(status_code=422,
                                    detail="progress must be a number")
            # Monotonic: progress can never move backwards, and
            # never past the goal (anti-cheat, server-side).
            progress = max(current, min(goal, wanted))
        else:
            progress = min(goal, current + 1)
        state["progress"] = progress
        state["last_objective_by"] = str(user.id)
        state["checkpoint"] = f"objective-{progress}"
        party.state = state
        _append_party_event(db, party, "objective_progress",
                            user.id, {
                                "user_id": str(user.id),
                                "progress": progress, "goal": goal,
                                "via": "legacy_action"})
        _bump_party(party)
        db.commit()
        return {"party": _party_out(db, user, party)}
    if action == "revive":
        target_id = str(payload.get("target_user_id") or "")
        target = None
        for row in db.query(m.PartyMember).filter(
                m.PartyMember.party_id == party.id).all():
            if str(row.user_id) == target_id and row.status != "left":
                target = row
        if not target or is_blocked_either(db, user.id, target.user_id):
            raise HTTPException(status_code=404,
                                detail="Party member not found")
        target.health = max(min(target.health, PARTY_MAX_HEALTH), 50)
        target.mana = max(min(target.mana, PARTY_MAX_MANA), 25)
        target.status = "playing"
        _append_party_event(db, party, "revive", user.id, {
            "user_id": str(user.id),
            "target_user_id": str(target.user_id)})
        _bump_party(party)
        db.commit()
        return {"party": _party_out(db, user, party),
                "note": "Revive/help is included co-op kindness — "
                        "no extra charge."}
    if action == "complete":
        if int(state.get("progress", 0)) < int(state.get("goal", 3)):
            raise HTTPException(status_code=422, detail=(
                "Shared objectives are not finished yet "
                f"({state.get('progress', 0)}/{state.get('goal', 3)})."))
        objective_key = str(payload.get("objective_id")
                            or payload.get("objective_key")
                            or "main")[:100]
        # Claim-once per member+objective (v39): unique claim row
        # under the party lock; legacy AppEvent claims from before
        # v39 still count so nobody double-claims across upgrade.
        reward, already = _claim_party_reward(
            db, party, member, user, objective_key, state)
        if already:
            return {"party": _party_out(db, user, party),
                    "reward": None, "already_claimed": True,
                    "note": "Individual reward already claimed — "
                            "anti-farm claim-once, no duplicates."}
        _append_party_event(db, party, "reward_claimed", user.id, {
            "user_id": str(user.id),
            "objective_key": objective_key,
            "xp": reward["xp"], "loot": reward["loot"],
            "via": "legacy_action"})
        _bump_party(party)
        try:
            db.commit()
        except IntegrityError:
            # Concurrent duplicate claim lost the unique race:
            # exactly one reward was granted (the winner's).
            db.rollback()
            party, _m = _party_member_or_404(db, user, code)
            return {"party": _party_out(db, user, party),
                    "reward": None, "already_claimed": True,
                    "note": "Individual reward already claimed — "
                            "anti-farm claim-once, no duplicates."}
        return {"party": _party_out(db, user, party),
                "reward": reward, "already_claimed": False}
    if action == "leave":
        member.status = "left"
        _append_party_event(db, party, "left", user.id,
                            {"user_id": str(user.id)})
        _bump_party(party)
        db.commit()
        return {"status": "left", "credits_charged": 0,
                "version": int(party.version or 1)}
    raise HTTPException(status_code=422, detail="Unknown party action")


@router.post("/party/{code}/vitals")
def party_vitals(code: str, payload: dict,
                 db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    party, member = _party_member_or_404(db, user, code)
    _lock_party(db, party)
    member = (db.query(m.PartyMember).filter(
        m.PartyMember.party_id == party.id,
        m.PartyMember.user_id == user.id,
        m.PartyMember.status != "left").first()) or member
    # Server-side clamp 0..max (v39 anti-cheat): clients can
    # report damage/healing, never invent vitals past the caps.
    for field, cap in (("health", PARTY_MAX_HEALTH),
                       ("mana", PARTY_MAX_MANA)):
        if field in payload:
            value = payload[field]
            if isinstance(value, bool):
                raise HTTPException(status_code=422,
                                    detail=f"{field} must be a number")
            try:
                value = int(value)
            except (TypeError, ValueError):
                raise HTTPException(status_code=422,
                                    detail=f"{field} must be a number")
            setattr(member, field, max(0, min(cap, value)))
    member.status = "down" if member.health <= 0 else (
        "playing" if party.status == "active" else "ready")
    _bump_party(party)
    db.commit()
    return {"party": _party_out(db, user, party),
            "vitals_caps": {"health": PARTY_MAX_HEALTH,
                            "mana": PARTY_MAX_MANA}}


@router.get("/party/{code}/board")
def party_board(code: str,
                since_seq: int = Query(default=0, ge=0),
                db: Session = Depends(get_db),
                user: m.User = Depends(get_current_user)):
    """Party board feed (v40): append-only events after
    ``since_seq``, shared monotonic progress, and the caller's
    own objective tokens (issued on start; late joiners are
    issued theirs here once the party is active). Members only;
    blocked members' events stay invisible."""
    with _party_board_lock(code):
        party, _member = _party_member_or_404(db, user, code)
        tokens: list = []
        if party.status == "active":
            _lock_party(db, party)
            tokens = _issue_objective_tokens(
                db, party, [user.id]).get(str(user.id), [])
            db.commit()
        rows = (db.query(PartyEvent).filter(
            PartyEvent.party_code == party.code,
            PartyEvent.seq > since_seq)
            .order_by(PartyEvent.seq.asc()).limit(200).all())
        events = []
        for row in rows:
            if row.member_id is not None \
                    and row.member_id != user.id \
                    and is_blocked_either(db, user.id, row.member_id):
                continue
            events.append({
                "seq": row.seq, "kind": row.kind,
                "member_id": str(row.member_id) if row.member_id
                else None,
                "payload": row.payload or {},
                "created_at": _iso(row.created_at)})
        last_seq = (db.query(func.coalesce(func.max(PartyEvent.seq), 0))
                    .filter(PartyEvent.party_code == party.code)
                    .scalar())
        state = party.state or {}
        return {
            "party": _party_out(db, user, party),
            "code": party.code, "status": party.status,
            "version": int(party.version or 1),
            "progress": int(state.get("progress", 0)),
            "goal": int(state.get("goal", 3)),
            "objective_keys": _party_objective_keys(state),
            "objective_tokens": tokens,
            "events": events,
            "last_seq": int(last_seq or 0),
            "next_since_seq": events[-1]["seq"] if events
            else since_seq,
            "cooldown_seconds": PARTY_OBJECTIVE_COOLDOWN_SECONDS,
            "min_elapsed_seconds":
                PARTY_OBJECTIVE_MIN_ELAPSED_SECONDS,
            "note": ("Complete objectives with POST "
                     f"/v1/starphone/party/{party.code}/board/"
                     "complete and your objective token; progress "
                     "is monotonic and clamped, rewards claim "
                     "once. Tokens are anti-farm friction — "
                     "completion is client-attested, not proof "
                     "of play."),
        }


@router.post("/party/{code}/board/complete")
def party_board_complete(code: str, payload: dict,
                         db: Session = Depends(get_db),
                         user: m.User = Depends(get_current_user)):
    """Token-gated objective completion (v40).

    Requires the caller's per-member-per-objective token (issued
    on party start / board fetch, hash stored server-side), a
    minimum elapsed time since issue, and a per-member cooldown
    between completions. Progress is monotonic and clamped to
    the goal; ``main`` completion additionally requires full
    progress and grants the claim-once individual reward.
    Honest limit: completion is client-attested — token +
    cooldown + clamp + claim-once are anti-farm friction, not
    cryptographic proof of play. No credits are charged here
    (party entry was charged at start, shown first)."""
    with _party_board_lock(code):
        party, member = _party_member_or_404(db, user, code)
        _lock_party(db, party)
        member = (db.query(m.PartyMember).filter(
            m.PartyMember.party_id == party.id,
            m.PartyMember.user_id == user.id,
            m.PartyMember.status != "left").first()) or member
        if party.status != "active":
            raise HTTPException(
                status_code=409,
                detail="Start the party first — objective tokens "
                       "issue on start. Nothing was charged.")
        state = dict(party.state or {})
        objective_key = str(payload.get("objective_key")
                            or payload.get("objective_id")
                            or "")[:100]
        if objective_key not in _party_objective_keys(state):
            raise HTTPException(
                status_code=422,
                detail=("objective_key must be one of "
                        f"{_party_objective_keys(state)}"))
        token_row = (db.query(PartyObjectiveToken).filter(
            PartyObjectiveToken.party_id == party.id,
            PartyObjectiveToken.user_id == user.id,
            PartyObjectiveToken.objective_key == objective_key)
            .first())
        if token_row is None:
            raise HTTPException(
                status_code=403,
                detail=("No objective token issued for you yet — "
                        "fetch the party board first."))
        presented = str(payload.get("token") or "")
        presented_hash = hashlib.sha256(
            presented.encode()).hexdigest()
        if not presented or not hmac.compare_digest(
                presented_hash, token_row.token_hash):
            raise HTTPException(
                status_code=403,
                detail=("Objective token missing or wrong — use "
                        "your own token from party start / the "
                        "board. Nothing was charged."))
        goal = int(state.get("goal", 3))
        current = int(state.get("progress", 0))
        # Already-completed objective / already-claimed main:
        # idempotent replay, no cooldown consumed, no duplicates.
        if objective_key == "main":
            claimed = (db.query(PartyRewardClaim).filter(
                PartyRewardClaim.party_id == party.id,
                PartyRewardClaim.user_id == user.id,
                PartyRewardClaim.objective_key == "main").first())
            if claimed is not None:
                return {"party": _party_out(db, user, party),
                        "objective_key": objective_key,
                        "progress": current, "goal": goal,
                        "already_completed": True, "reward": None,
                        "already_claimed": True,
                        "credits_charged": 0}
        if objective_key != "main" and token_row.completions > 0:
            return {"party": _party_out(db, user, party),
                    "objective_key": objective_key,
                    "progress": current, "goal": goal,
                    "already_completed": True, "reward": None,
                    "already_claimed": False, "credits_charged": 0}
        now = _now()
        issued = _aware(token_row.issued_at)
        if issued and (now - issued).total_seconds() \
                < PARTY_OBJECTIVE_MIN_ELAPSED_SECONDS:
            raise HTTPException(
                status_code=429,
                detail=("Objective completed too fast — play it "
                        "through, then complete it. Minimum "
                        f"{PARTY_OBJECTIVE_MIN_ELAPSED_SECONDS}s "
                        "since the token issued."))
        last_rows = (db.query(PartyObjectiveToken).filter(
            PartyObjectiveToken.party_id == party.id,
            PartyObjectiveToken.user_id == user.id,
            PartyObjectiveToken.last_completed_at.isnot(None))
            .all())
        last_done = max((_aware(r.last_completed_at)
                         for r in last_rows), default=None)
        if last_done and (now - last_done).total_seconds() \
                < PARTY_OBJECTIVE_COOLDOWN_SECONDS:
            wait = PARTY_OBJECTIVE_COOLDOWN_SECONDS - int(
                (now - last_done).total_seconds())
            raise HTTPException(
                status_code=429,
                detail=("Objective cooldown — wait "
                        f"{max(1, wait)}s between completions. "
                        "Nothing was charged."))
        reward = None
        already_claimed = False
        if objective_key == "main":
            if current < goal:
                raise HTTPException(status_code=422, detail=(
                    "Shared objectives are not finished yet "
                    f"({current}/{goal})."))
            reward, already_claimed = _claim_party_reward(
                db, party, member, user, objective_key, state)
            if already_claimed:
                return {"party": _party_out(db, user, party),
                        "objective_key": objective_key,
                        "progress": current, "goal": goal,
                        "already_completed": True, "reward": None,
                        "already_claimed": True,
                        "credits_charged": 0}
            progress = current
            _append_party_event(db, party, "reward_claimed",
                                user.id, {
                                    "user_id": str(user.id),
                                    "objective_key": objective_key,
                                    "xp": reward["xp"],
                                    "loot": reward["loot"],
                                    "via": "board"})
        else:
            step = int(objective_key.rsplit("-", 1)[1])
            # Monotonic clamped progress, retained from v39.
            progress = max(current, min(goal, step))
            state["progress"] = progress
            state["last_objective_by"] = str(user.id)
            state["checkpoint"] = f"objective-{progress}"
            party.state = state
            _append_party_event(db, party, "objective_completed",
                                user.id, {
                                    "user_id": str(user.id),
                                    "objective_key": objective_key,
                                    "progress": progress,
                                    "goal": goal, "via": "board"})
        token_row.completions = int(token_row.completions or 0) + 1
        token_row.last_completed_at = now
        _bump_party(party)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            party, _m = _party_member_or_404(db, user, code)
            return {"party": _party_out(db, user, party),
                    "objective_key": objective_key,
                    "progress": int((party.state or {}).get(
                        "progress", 0)),
                    "goal": goal, "already_completed": True,
                    "reward": None, "already_claimed": True,
                    "credits_charged": 0}
        return {"party": _party_out(db, user, party),
                "objective_key": objective_key,
                "progress": progress, "goal": goal,
                "already_completed": False, "reward": reward,
                "already_claimed": already_claimed,
                "credits_charged": 0}
