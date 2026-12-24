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
host+entry cost credits shown first, success-only, idempotent;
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
import json
import re
import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import db_models as m
from core import credits, planet_access, plans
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


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _aware(value):
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=dt.timezone.utc)


def friend_code(user: m.User) -> str:
    raw = user.id.hex.upper()[:12]
    return f"STAR-{raw[:4]}-{raw[4:8]}-{raw[8:12]}"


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
        code = raw.upper()
        for candidate in db.query(m.User).filter(
                m.User.is_active.is_(True)).all():
            if friend_code(candidate) == code:
                target = candidate
                break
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


def _call_out(db: Session, viewer: m.User, call: m.StarphoneCall,
              with_signal: bool = False) -> dict:
    other_id = call.callee_id if call.caller_id == viewer.id else call.caller_id
    other = db.get(m.User, other_id)
    out = {
        "id": str(call.id), "status": call.status,
        "group_call": call.group_call, "party_code": call.party_code,
        "direction": "outgoing" if call.caller_id == viewer.id else "incoming",
        "other": _public(db, viewer, other) if other else None,
        "credits_charged": call.credits_charged,
        "cost_note": ("Caller pays 1 credit (group host 2) only when "
                      "the friend accepts, for up to 10 minutes; "
                      "declined/missed calls are never charged; "
                      "owner James 0. No silent per-minute meter."),
        "started_at": call.started_at.isoformat() if call.started_at else None,
        "answered_at": call.answered_at.isoformat()
        if call.answered_at else None,
        "ended_at": call.ended_at.isoformat() if call.ended_at else None,
        "transport": ("WebRTC peer-to-peer audio with API-polled "
                      "signaling; if browsers/NAT cannot connect, "
                      "voice notes are the honest fallback."),
    }
    if with_signal:
        signal = call.signal if isinstance(call.signal, dict) else {}
        out["signals"] = [s for s in signal.get("messages", [])
                          if str(s.get("from")) != str(viewer.id)]
        out["participants"] = signal.get("participants", [])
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
        "code": party.code, "planet_id": party.planet_id,
        "activity_kind": party.activity_kind,
        "activity_ref": party.activity_ref, "title": party.title,
        "status": party.status, "state": party.state or {},
        "members": rows, "is_host": party.host_id == viewer.id,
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
        pins.append({
            "id": slug, "name": name, "route": f"/{slug}",
            "unlocked": bool(owner or slug in ever or slug in favorites),
            "teleport_cost": 0 if owner else 1, "kind": "flagship",
            "lock_note": "" if owner or slug in ever else
            "Reach/visit it first, then it unlocks for map teleport.",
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
    query = q.strip()
    if len(query) < 2:
        return {"results": [], "note": "Search by name, username or "
                "STAR- friend code. Email/phone search is never offered."}
    if query.upper().startswith("STAR-"):
        try:
            target = _target_or_404(db, user, query)
            return {"results": [_public(db, user, target)]
                    if target.id != user.id else []}
        except HTTPException:
            return {"results": []}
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
    if planet_id and not resolve_summary(db, planet_id) \
            and planet_id not in KNOWN_WORLD_IDS \
            and not planet_id.startswith("james-"):
        raise HTTPException(status_code=404, detail="Planet not found")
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
    group = bool(payload.get("group_call"))
    action = "starphone_group_call" if group else "starphone_call"
    credits.precheck(db, user, action)  # caller must be able to pay on accept
    call = m.StarphoneCall(
        caller_id=user.id, callee_id=target.id, status="ringing",
        group_call=group,
        party_code=str(payload.get("party_code") or "")[:40],
        signal={"messages": [], "participants": [str(user.id),
                                                 str(target.id)]})
    db.add(call)
    db.commit()
    return {"call": _call_out(db, user, call, with_signal=True),
            "credits_charged": 0,
            "note": "Ringing is free. Caller is charged only if the "
                    "friend accepts (1 credit, group 2, up to 10 "
                    "minutes, shown first; owner James 0)."}


def _call_or_404(db: Session, user: m.User, call_id: str) -> m.StarphoneCall:
    try:
        call = db.get(m.StarphoneCall, uuid.UUID(call_id))
    except (ValueError, TypeError):
        call = None
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    signal = call.signal if isinstance(call.signal, dict) else {}
    participants = {str(call.caller_id), str(call.callee_id),
                    *[str(p) for p in signal.get("participants", [])]}
    if str(user.id) not in participants:
        raise HTTPException(status_code=404, detail="Call not found")
    other = call.callee_id if call.caller_id == user.id else call.caller_id
    if is_blocked_either(db, user.id, other):
        raise HTTPException(status_code=404, detail="Call not found")
    return call


@router.get("/calls/{call_id}")
def get_call(call_id: str, db: Session = Depends(get_db),
             user: m.User = Depends(get_current_user)):
    call = _call_or_404(db, user, call_id)
    if call.status == "ringing" and call.started_at \
            and _aware(call.started_at) < _now() - dt.timedelta(minutes=2):
        call.status = "missed"
        call.ended_at = _now()
        db.commit()
    return {"call": _call_out(db, user, call, with_signal=True)}


@router.post("/calls/{call_id}/respond")
def call_respond(call_id: str, payload: dict,
                 db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    call = _call_or_404(db, user, call_id)
    action = str(payload.get("action") or "")
    if action == "accept":
        if call.callee_id != user.id or call.status != "ringing":
            raise HTTPException(status_code=409,
                                detail="Call is not ringing for you")
        caller = db.get(m.User, call.caller_id)
        charge_action = ("starphone_group_call" if call.group_call
                         else "starphone_call")
        try:
            receipt = _charge(db, caller, charge_action,
                              f"starphone-call:{call.id}",
                              "Starphone accepted voice call")
        except HTTPException:
            call.status = "failed"
            call.ended_at = _now()
            db.commit()
            raise
        call.status = "accepted"
        call.answered_at = _now()
        call.credits_charged = int(receipt.get("credits_charged") or 0)
        db.commit()
        return {"call": _call_out(db, user, call, with_signal=True),
                "receipt": receipt,
                "note": "Caller charged on accept only; callee pays "
                        "nothing; owner James 0."}
    if action in ("decline", "end", "missed"):
        if action == "decline" and call.callee_id != user.id:
            raise HTTPException(status_code=403,
                                detail="Only the callee can decline")
        call.status = "declined" if action == "decline" else (
            "missed" if action == "missed" else "ended")
        call.ended_at = _now()
        db.commit()
        return {"call": _call_out(db, user, call),
                "credits_charged": call.credits_charged}
    raise HTTPException(status_code=422, detail="Unknown call action")


@router.post("/calls/{call_id}/join")
def call_join(call_id: str, db: Session = Depends(get_db),
              user: m.User = Depends(get_current_user)):
    """Group/party call roster join (party members only).

    Signaling supports addressed offer/answer/ICE messages for a
    mesh; the shipped UI proves 1:1 audio first and labels group
    audio fallback honestly until two/three-browser proof exists.
    """
    try:
        call = db.get(m.StarphoneCall, uuid.UUID(call_id))
    except (ValueError, TypeError):
        call = None
    if not call or not call.group_call or not call.party_code:
        raise HTTPException(status_code=404, detail="Group call not found")
    party = (db.query(m.PartySession)
             .filter(m.PartySession.code == call.party_code).first())
    member = None
    if party:
        member = (db.query(m.PartyMember).filter(
            m.PartyMember.party_id == party.id,
            m.PartyMember.user_id == user.id,
            m.PartyMember.status != "left").first())
    if not member or is_blocked_either(db, user.id, call.caller_id):
        raise HTTPException(status_code=403,
                            detail="Party members only")
    if settings_for(db, user)["do_not_disturb"]:
        raise HTTPException(status_code=409,
                            detail="Do-not-disturb is on for you")
    signal = dict(call.signal or {})
    participants = list(signal.get("participants", []))
    if str(user.id) not in participants:
        participants.append(str(user.id))
    signal["participants"] = participants
    call.signal = signal
    db.commit()
    return {"call": _call_out(db, user, call, with_signal=True)}


@router.post("/calls/{call_id}/signal")
def call_signal(call_id: str, payload: dict,
                db: Session = Depends(get_db),
                user: m.User = Depends(get_current_user)):
    call = _call_or_404(db, user, call_id)
    kind = str(payload.get("type") or "")
    if kind not in ("offer", "answer", "ice", "bye"):
        raise HTTPException(status_code=422, detail="Unknown signal type")
    data = payload.get("data")
    if len(json.dumps(data or {})) > 20000:
        raise HTTPException(status_code=413, detail="Signal too large")
    signal = dict(call.signal or {})
    messages = list(signal.get("messages", []))[-79:]
    messages.append({
        "from": str(user.id), "to": str(payload.get("to") or ""),
        "type": kind, "data": data,
        "at": _now().isoformat(),
    })
    signal["messages"] = messages
    call.signal = signal
    db.commit()
    return {"ok": True, "signals": len(messages)}


@router.get("/map")
def personal_map(db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    return _map_payload(db, user)


@router.post("/map/teleport")
def teleport(payload: dict, db: Session = Depends(get_db),
             user: m.User = Depends(get_current_user)):
    destination = str(payload.get("destination") or "").strip().lower()
    owner = plans.is_owner(user)
    ever, _ = planet_access._explored(db, user)
    states = (db.query(m.UserPlanetState)
              .filter(m.UserPlanetState.user_id == user.id).all())
    favorites = {s.planet_id for s in states if s.favorite}
    route = None
    label = destination
    if destination in ("home", "my-galaxy"):
        route, label = "/my-galaxy", "My Home Galaxy"
    elif destination in ("ship", "ship-ai"):
        route, label = "/ship-ai", "My Spaceship"
    elif destination in dict(FLAGSHIP_PINS):
        if not (owner or destination in ever or destination in favorites):
            raise HTTPException(status_code=403, detail=(
                "That flagship is not unlocked on your map yet. "
                "Reach/visit it first (new planets are flown to by "
                "spaceship), then teleport back through your map. "
                "Nothing was charged."))
        route, label = f"/{destination}", dict(FLAGSHIP_PINS)[destination]
    else:
        summary = resolve_summary(db, destination)
        if not summary:
            raise HTTPException(status_code=404, detail="Planet not found")
        if not (owner or destination in ever):
            raise HTTPException(status_code=403, detail=(
                "Teleport denied: this planet is not unlocked on "
                "your map yet. Fly your spaceship there and explore "
                "first; landing unlocks it, then you can teleport "
                "back through your map instead of flying. Nothing "
                "was charged."))
        route, label = f"/planets/{destination}", summary.get("name") or destination
    key = str(payload.get("idempotency_key") or
              f"teleport:{destination}:{dt.date.today().isoformat()}:"
              f"{secrets.token_hex(4)}")
    receipt = _charge(db, user, "planet_teleport", key,
                      f"Map teleport to {label}")
    return {"route": route, "destination": destination, "label": label,
            **receipt,
            "note": "Teleport 1 credit shown first, success-only, "
                    "idempotent; revisits never recount planet "
                    "allowance; owner James 0/all unlocked."}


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
    planet_id = str(payload.get("planet_id") or "").strip().lower()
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


def _join_party_row(db: Session, user: m.User,
                    party: m.PartySession) -> dict:
    if is_blocked_either(db, user.id, party.host_id):
        raise HTTPException(status_code=404, detail="Party not found")
    member = (db.query(m.PartyMember).filter(
        m.PartyMember.party_id == party.id,
        m.PartyMember.user_id == user.id).first())
    if member is None:
        member = m.PartyMember(party_id=party.id, user_id=user.id,
                               role="member", health=100, mana=50,
                               status="ready")
        db.add(member)
    else:
        member.status = "ready"
    db.commit()
    return _party_out(db, user, party)


@router.post("/party")
def party_create(payload: dict, db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    planet_id = str(payload.get("planet_id") or "")[:160]
    if planet_id and not resolve_summary(db, planet_id) \
            and planet_id not in KNOWN_WORLD_IDS:
        raise HTTPException(status_code=404, detail="Planet not found")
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
        status="open",
        state={"objective": "Meet up on this planet, then start "
                            "the shared adventure together.",
               "progress": 0, "goal": 3, "checkpoint": "party-start",
               "rewards_claimed": []})
    db.add(party)
    db.flush()
    db.add(m.PartyMember(party_id=party.id, user_id=user.id,
                         role="host", health=100, mana=50,
                         status="ready"))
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
def party_get(code: str, db: Session = Depends(get_db),
              user: m.User = Depends(get_current_user)):
    party, _member = _party_member_or_404(db, user, code)
    return {"party": _party_out(db, user, party)}


@router.post("/party/{code}/start")
def party_start(code: str, payload: dict,
                db: Session = Depends(get_db),
                user: m.User = Depends(get_current_user)):
    party, member = _party_member_or_404(db, user, code)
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
    db.commit()
    return {"party": _party_out(db, user, party), **receipt,
            "note": "Each player pays their own entry shown first, "
                    "success-only, idempotent per party activity; "
                    "owner James 0. Guests are never silently "
                    "charged by the host."}


@router.post("/party/{code}/action")
def party_action(code: str, payload: dict,
                 db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    party, member = _party_member_or_404(db, user, code)
    action = str(payload.get("action") or "")
    state = dict(party.state or {})
    if action == "objective":
        state["progress"] = min(int(state.get("goal", 3)),
                                int(state.get("progress", 0)) + 1)
        state["last_objective_by"] = str(user.id)
        state["checkpoint"] = f"objective-{state['progress']}"
        party.state = state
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
        target.health = max(target.health, 50)
        target.mana = max(target.mana, 25)
        target.status = "playing"
        db.commit()
        return {"party": _party_out(db, user, party),
                "note": "Revive/help is included co-op kindness — "
                        "no extra charge."}
    if action == "complete":
        if int(state.get("progress", 0)) < int(state.get("goal", 3)):
            raise HTTPException(status_code=422, detail=(
                "Shared objectives are not finished yet "
                f"({state.get('progress', 0)}/{state.get('goal', 3)})."))
        reward_key = f"party-reward:{party.code}"
        existing = (db.query(m.AppEvent).filter(
            m.AppEvent.user_id == user.id,
            m.AppEvent.event_type == "party_reward",
            m.AppEvent.feature == reward_key[:100]).first())
        if existing:
            return {"party": _party_out(db, user, party),
                    "reward": None, "already_claimed": True,
                    "note": "Individual reward already claimed — "
                            "anti-farm claim-once, no duplicates."}
        seed = int(hashlib.sha256(
            f"{party.code}|{user.id}".encode()).hexdigest()[:8], 16)
        reward = {
            "xp": 40 + seed % 60,
            "loot": ["Starlight Keepsake", "Moonberry Tonic",
                     "Companion Ribbon", "Emblem Spark",
                     "Checkpoint Lantern"][seed % 5],
            "note": "Individual reward (not shared/duplicated); "
                    "earned rewards included, no extra charge.",
        }
        db.add(m.AppEvent(user_id=user.id, event_type="party_reward",
                          feature=reward_key[:100],
                          meta={"party_code": party.code,
                                "planet_id": party.planet_id,
                                "reward": reward}))
        claimed = list(state.get("rewards_claimed", []))
        if str(user.id) not in claimed:
            claimed.append(str(user.id))
        state["rewards_claimed"] = claimed
        party.state = state
        member.status = "ready"
        db.commit()
        return {"party": _party_out(db, user, party),
                "reward": reward, "already_claimed": False}
    if action == "leave":
        member.status = "left"
        db.commit()
        return {"status": "left", "credits_charged": 0}
    raise HTTPException(status_code=422, detail="Unknown party action")


@router.post("/party/{code}/vitals")
def party_vitals(code: str, payload: dict,
                 db: Session = Depends(get_db),
                 user: m.User = Depends(get_current_user)):
    party, member = _party_member_or_404(db, user, code)
    if "health" in payload:
        member.health = max(0, min(999, int(payload["health"])))
    if "mana" in payload:
        member.mana = max(0, min(999, int(payload["mana"])))
    member.status = "down" if member.health <= 0 else (
        "playing" if party.status == "active" else "ready")
    db.commit()
    return {"party": _party_out(db, user, party)}
