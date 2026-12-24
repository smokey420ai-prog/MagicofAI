"""Starstream realtime rooms + Apinator channel auth (v42).

- GET /v1/realtime/config (signed-in): provider/feature/state,
  public app_key ONLY when fully configured (never the app id or
  secret), cluster, free-tier caps, the 96-channel budget, and
  the caller's own blocked_user_ids so the frontend filters
  blocked members out of shared-bucket presence/events (block =
  mutual invisibility/silence, never a kick/ban). Presence is
  free: realtime never charges or grants credits.
- POST /v1/realtime/rooms {kind, room_key, visible=true,
  planet_id?} (signed-in): membership is proven server-side
  BEFORE anything is minted —
    planet:    room_key (or planet_id) is a canonical registry
               id or published james-* planet, else 404. Planet
               presence is open to signed-in members; planet
               entry/allowance charges stay in their existing
               flows, presence itself is free.
    party:     room_key is a PartySession code (404 unknown);
               caller is host or a PartyMember not "left",
               else 403.
    theater:   room_key is the watch party's PartySession code;
               same membership check as party (the security
               boundary is membership; activity_kind is not
               re-enforced here — documented coordinator note).
    royale:    room_key is a RoyaleMatch code (404 unknown);
               caller has a RoyaleMatchPlayer seat not "left",
               else 403.
    starphone: room_key is a StarphoneCall id (422 non-uuid,
               404 unknown); caller is caller/callee or in the
               group members roster, else 403.
  Env absent: after validation, returns state "key-pending",
  enabled=false, channel/room_token null so the frontend labels
  the polling fallback honestly. Configured: returns the bucket
  channel (see core.realtime cap design — never a channel per
  planet; clients filter by room) plus a 2h room_token proving
  membership to the auth endpoint.
- POST /v1/realtime/auth {socket_id, channel_name} + header
  X-Starstream-Room: <room_token> (signed-in; body room_token
  accepted as fallback). Env absent -> 503 key-pending. Token
  signature/expiry/uid/channel must match else 403; channel must
  be one of the 96 bucket channels. Presence kinds return
  {auth, channel_data} with display-name-only user_info;
  visible=false (appear offline) is still signed so they can
  receive, with user_info.visible=false for frontend roster
  filtering (honest limit in core.realtime: the raw Apinator
  roster technically contains them). Private starphone returns
  {auth} only, no channel_data.
"""
from __future__ import annotations

import re
import uuid

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m
from core import planet_registry as reg
from core import realtime as rt
from core import registry_additions as additions
from core import social_safety
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1/realtime", tags=["realtime"])

_ROOM_KEY_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9\-_]{2,79}$")
_SOCKET_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
_CREDITS_NOTE = ("Presence and realtime nudges are free for "
                 "everyone (owner James 0 credits); realtime "
                 "never charges or grants credits. Planet "
                 "entry, party hosting, Royale drop and "
                 "Starphone calls keep their existing shown "
                 "costs in their own flows.")


@router.get("/config")
def realtime_config(user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    return {
        "provider": rt.PROVIDER,
        "feature": rt.FEATURE,
        "state": rt.state(),
        "enabled": rt.configured(),
        "app_key": rt.app_key(),
        "cluster": rt.cluster(),
        "caps": rt.CAPS,
        "channel_budget": rt.CHANNEL_BUDGET,
        "buckets": rt.BUCKETS,
        "blocked_user_ids": sorted(
            social_safety.blocked_ids(db, user.id)),
        "credits_note": _CREDITS_NOTE,
        "fallback": ("polling (party board / Royale events / "
                     "Starphone signals stay the truth)"
                     if not rt.configured() else None),
    }


class RoomIn(BaseModel):
    kind: str = Field(pattern="^(planet|party|royale|theater|starphone)$")
    room_key: str = Field(min_length=3, max_length=80)
    visible: bool = True
    planet_id: str | None = Field(default=None, max_length=160)


def _canonical_planet_id(db: Session, raw: str) -> str:
    pid = (raw or "").strip().lower()
    if reg.parse_planet_id(pid) is not None:
        return pid
    if pid.startswith("james-") and additions.resolve_summary(db, pid):
        return pid
    raise HTTPException(status_code=404, detail="Planet not found")


def _party_membership(db: Session, user: m.User, code: str,
                      kind: str) -> m.PartySession:
    party = (db.query(m.PartySession)
             .filter(m.PartySession.code == code).first())
    if party is None:
        raise HTTPException(status_code=404,
                            detail=f"{kind} room not found")
    if party.host_id == user.id:
        return party
    member = (db.query(m.PartyMember)
              .filter(m.PartyMember.party_id == party.id,
                      m.PartyMember.user_id == user.id).first())
    if member is None or member.status == "left":
        raise HTTPException(
            status_code=403,
            detail=f"Not a member of this {kind} room; join it "
                   f"first. Nothing was charged.")
    return party


def _validate_room(db: Session, user: m.User, body: RoomIn):
    """Returns (room_key, planet_id) normalized, or raises
    404 unknown room / 403 non-member / 422 bad shape."""
    raw = body.room_key.strip()
    if not _ROOM_KEY_RE.match(raw):
        raise HTTPException(
            status_code=422,
            detail="room_key must be 3-80 chars of letters, "
                   "digits, '-' or '_'.")
    planet_id = None
    if body.planet_id:
        planet_id = _canonical_planet_id(db, body.planet_id)
    kind = body.kind
    if kind == "planet":
        planet_id = _canonical_planet_id(db, planet_id or raw)
        return planet_id, planet_id
    if kind in ("party", "theater"):
        code = raw.upper()
        party = _party_membership(db, user, code, kind)
        if planet_id is None and party.planet_id:
            # Party's own planet is planet-level presence context;
            # only carry it if it is canonical.
            try:
                planet_id = _canonical_planet_id(db, party.planet_id)
            except HTTPException:
                planet_id = None
        return code, planet_id
    if kind == "royale":
        code = raw.upper()
        match = (db.query(m.RoyaleMatch)
                 .filter(m.RoyaleMatch.code == code).first())
        if match is None:
            raise HTTPException(status_code=404,
                                detail="royale room not found")
        player = (db.query(m.RoyaleMatchPlayer)
                  .filter(m.RoyaleMatchPlayer.match_id == match.id,
                          m.RoyaleMatchPlayer.user_id == user.id)
                  .first())
        if player is None or player.status == "left":
            raise HTTPException(
                status_code=403,
                detail="Not a player in this Royale match; "
                       "queue into it first. Nothing was charged.")
        return code, planet_id
    # starphone: room_key is the call id
    try:
        call_id = uuid.UUID(raw)
    except (ValueError, AttributeError):
        raise HTTPException(
            status_code=422,
            detail="starphone room_key must be a call id.")
    call = db.get(m.StarphoneCall, call_id)
    if call is None:
        raise HTTPException(status_code=404,
                            detail="starphone room not found")
    participants = {str(call.caller_id), str(call.callee_id)}
    participants.update(str(x) for x in (call.members or []))
    if str(user.id) not in participants:
        raise HTTPException(
            status_code=403,
            detail="Not a participant in this Starphone call. "
                   "Nothing was charged.")
    return str(call.id), planet_id


@router.post("/rooms")
def realtime_room(body: RoomIn,
                  user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    room_key, planet_id = _validate_room(db, user, body)
    base = {
        "provider": rt.PROVIDER, "feature": rt.FEATURE,
        "kind": body.kind, "room_key": room_key,
        "planet_id": planet_id, "visible": body.visible,
        "credits_charged": 0, "credits_note": _CREDITS_NOTE,
    }
    if not rt.configured():
        return {**base, "state": "key-pending", "enabled": False,
                "channel": None, "room_token": None,
                "app_key": None, "cluster": rt.cluster(),
                "fallback": "polling",
                "note": "Starstream realtime is key-pending "
                        "(Apinator env not set); membership was "
                        "validated and the existing polling "
                        "transport stays the truth. Nothing "
                        "was charged."}
    channel = rt.channel_for(body.kind, room_key)
    token = rt.mint_room_token(
        uid=str(user.id), kind=body.kind, room=room_key,
        channel=channel, visible=body.visible,
        planet_id=planet_id)
    return {**base, "state": "live", "enabled": True,
            "channel": channel, "room_token": token,
            "app_key": rt.app_key(), "cluster": rt.cluster(),
            "room_token_ttl_seconds": rt.ROOM_TOKEN_TTL_SECONDS,
            "note": "Bucket channel is shared by many rooms: "
                    "filter presence/events by room_key and "
                    "blocked_user_ids; never render "
                    "visible=false members."}


class AuthIn(BaseModel):
    socket_id: str = Field(min_length=1, max_length=64)
    channel_name: str = Field(min_length=1, max_length=80)
    room_token: str | None = Field(default=None, max_length=2048)


@router.post("/auth")
def realtime_auth(body: AuthIn,
                  x_starstream_room: str | None = Header(default=None),
                  user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    if not rt.configured():
        return JSONResponse(status_code=503, content={
            "detail": "Starstream realtime is key-pending "
                      "(Apinator env not set); use the polling "
                      "fallback. Nothing was charged.",
            "state": "key-pending", "enabled": False,
            "provider": rt.PROVIDER, "feature": rt.FEATURE,
            "fallback": "polling", "credits_charged": 0})
    if not _SOCKET_RE.match(body.socket_id):
        raise HTTPException(status_code=422,
                            detail="socket_id shape invalid")
    parsed = rt.parse_channel(body.channel_name)
    if parsed is None:
        raise HTTPException(
            status_code=403,
            detail="Channel is not a Starstream bucket channel.")
    kind, _bucket = parsed
    payload = rt.verify_room_token(
        x_starstream_room or body.room_token or "")
    if payload is None \
            or str(payload.get("uid")) != str(user.id) \
            or payload.get("channel") != body.channel_name \
            or payload.get("kind") != kind:
        raise HTTPException(
            status_code=403,
            detail="Room token missing, expired, or does not "
                   "match this member/channel. Re-request the "
                   "room to mint a fresh token.")
    if kind == "starphone":
        return {"auth": rt.sign_channel_auth(body.socket_id,
                                             body.channel_name)}
    name = (user.display_name or user.name or user.username
            or "Explorer").strip()[:80] or "Explorer"
    channel_data = rt.presence_channel_data(
        user_id=str(user.id), name=name,
        room=str(payload.get("room") or ""), kind=kind,
        planet_id=payload.get("planet_id"),
        visible=bool(payload.get("visible", True)))
    return {"auth": rt.sign_channel_auth(body.socket_id,
                                         body.channel_name,
                                         channel_data),
            "channel_data": channel_data}
