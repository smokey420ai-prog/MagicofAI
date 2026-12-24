"""Magic Royale human lobby (v40).

Real humans queue into a 24-seat match (solo/duo/squad/rumble);
AI bots fill empty seats at countdown and are derived from the
match seed at read time — bots are never rows and are always
labelled "AI bot" in the roster, never passed off as humans.

Credits (shown first, success-only, owner James 0): queue, ready,
heartbeat, leave-before-drop and stats are free; dropping costs
1 credit via the atomic idempotent spend (key
``royale-match:{match_id}`` per user), so a replayed drop never
double-charges and an insufficient balance releases the seat
uncharged with the honest 402. Locked accounts get 403 on
queue/ready/start/drop; GET status, heartbeat and leave stay
available so a locked player can always see/leave their seat,
and an already-dropped player may still report placement/stars
(no charge involved). No refunds: a completed drop charge is
final; leaving after drop forfeits without a credit back.

Honest limits: gameplay itself is client-run (this API is the
lobby/matchmaking/results ledger, not a game server); placement
and kills are client-reported inside server guards — unique
human placements first-claim-wins, kills capped at 23, placement
1 needs >=60s since start, report window closes 15 minutes
after start, stars claim-once. Party voice is a Starphone
group-call hint only (mesh cap 4, host 2 credits on connect);
the frontend wires the existing Starphone mesh.
"""
from __future__ import annotations

import datetime as dt
import json
import random
import secrets
import threading
import uuid
from contextlib import contextmanager

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import db_models as m
from core import credits, plans
from core.deps import get_db
from core.security import get_current_user
from core.social_safety import is_blocked_either

router = APIRouter(prefix="/v1/royale", tags=["royale"])

MODES = {"solo": 1, "duo": 2, "squad": 4, "rumble": 1}  # team size
MAPS = ["Starfall Vale", "Moonpetal Coast", "Emberglass Mesa",
        "Frostbloom Peaks", "Nebula Harbor", "Glimmerwood Hollow"]
MAX_HUMANS = 24
LOBBY_SECONDS = 45        # queue/lobby auto-countdown after this
COUNTDOWN_SECONDS = 10    # start_at = now + this
REPORT_WINDOW_SECONDS = 15 * 60
WINNER_MIN_SECONDS = 60   # placement 1 cannot report faster
EVENT_PAYLOAD_MAX_BYTES = 2000
_BOT_NAMES = ["Nova", "Comet", "Orbit", "Nebula", "Quasar", "Vega",
              "Lyra", "Atlas", "Rune", "Ember", "Frost", "Glimmer",
              "Harbor", "Ion", "Juniper", "Kepler", "Lumen", "Meteor",
              "Nyx", "Onyx", "Pulse", "Quartz", "Rigel", "Solace"]

# In-process per-match locks serialize mutations + event seq
# assignment on sqlite (tests/local); on Postgres the match row
# FOR UPDATE lock does the same across instances. Unique
# (match_id, seq) is the backstop either way.
_LOCKS_GUARD = threading.Lock()
_LOCKS: dict[str, list] = {}


@contextmanager
def _process_lock(key: str):
    with _LOCKS_GUARD:
        entry = _LOCKS.setdefault(key, [threading.RLock(), 0])
        entry[1] += 1
        lock = entry[0]
    lock.acquire()
    try:
        yield
    finally:
        lock.release()
        with _LOCKS_GUARD:
            entry = _LOCKS.get(key)
            if entry is not None and entry[0] is lock:
                entry[1] -= 1
                if entry[1] <= 0:
                    del _LOCKS[key]


@contextmanager
def _match_lock(db: Session, match: m.RoyaleMatch):
    with _process_lock(f"royale-match:{match.id}"):
        if db.bind is not None and db.bind.dialect.name != "sqlite":
            (db.query(m.RoyaleMatch)
             .filter(m.RoyaleMatch.id == match.id)
             .with_for_update().first())
            db.refresh(match)
        yield


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _aware(value):
    if value is None:
        return None
    return value if value.tzinfo else value.replace(
        tzinfo=dt.timezone.utc)


def _iso(value):
    aware = _aware(value)
    return aware.isoformat() if aware else None


def _require_unlocked(db: Session, user: m.User) -> None:
    if plans.get_user_tier(db, user) == "locked":
        raise HTTPException(status_code=403,
                            detail=plans.lock_message(db, user))


def _players(db: Session, match: m.RoyaleMatch,
             active_only: bool = False) -> list[m.RoyaleMatchPlayer]:
    q = (db.query(m.RoyaleMatchPlayer)
         .filter(m.RoyaleMatchPlayer.match_id == match.id))
    if active_only:
        q = q.filter(m.RoyaleMatchPlayer.status != "left")
    return q.order_by(m.RoyaleMatchPlayer.slot.asc()).all()


def _append_event(db: Session, match: m.RoyaleMatch, kind: str,
                  payload: dict) -> m.RoyaleMatchEvent:
    """Append-only sequenced event. Caller holds the match lock
    and commits; payload is capped server-side."""
    if len(json.dumps(payload, default=str).encode()) \
            > EVENT_PAYLOAD_MAX_BYTES:
        payload = {"truncated": True}
    last = (db.query(func.coalesce(func.max(m.RoyaleMatchEvent.seq), 0))
            .filter(m.RoyaleMatchEvent.match_id == match.id).scalar())
    row = m.RoyaleMatchEvent(match_id=match.id, seq=int(last or 0) + 1,
                             kind=kind, payload=payload)
    db.add(row)
    db.flush()
    # v42 Starstream nudge on lobby/countdown/live/finish
    # transitions only (best-effort, background, env-gated):
    # transport hint — append-only events + polling stay truth.
    if kind in ("countdown", "live", "finished"):
        try:
            from core import realtime as _rt
            _rt.publish_nudge("royale", match.code,
                              f"royale.{kind}",
                              {"seq": row.seq,
                               "status": match.status},
                              background=True)
        except Exception:
            pass
    return row


def _bump(match: m.RoyaleMatch) -> int:
    match.version = int(match.version or 1) + 1
    return match.version


def _begin_countdown(db: Session, match: m.RoyaleMatch,
                     reason: str) -> None:
    humans = len(_players(db, match, active_only=True))
    match.status = "countdown"
    match.start_at = _now() + dt.timedelta(seconds=COUNTDOWN_SECONDS)
    match.bot_count = max(0, int(match.bot_fill_target or MAX_HUMANS)
                          - humans)
    _append_event(db, match, "countdown", {
        "reason": reason, "humans": humans,
        "bot_count": match.bot_count,
        "start_at": _iso(match.start_at)})
    _bump(match)


def _refresh(db: Session, match: m.RoyaleMatch) -> bool:
    """Lazy time transitions (no cron): lobby older than 45s with
    at least one human auto-countdowns; countdown past start_at
    goes live; live past the report window finishes. Caller
    holds the match lock and commits when this returns True."""
    now = _now()
    if match.status in ("queue", "lobby"):
        created = _aware(match.created_at)
        humans = len(_players(db, match, active_only=True))
        if created and humans >= 1 and \
                (now - created).total_seconds() >= LOBBY_SECONDS:
            _begin_countdown(db, match, "lobby_timeout")
            return True
    elif match.status == "countdown":
        if match.start_at and now >= _aware(match.start_at):
            match.status = "live"
            _append_event(db, match, "live",
                          {"start_at": _iso(match.start_at)})
            _bump(match)
            return True
    elif match.status == "live":
        if match.start_at and (now - _aware(match.start_at)
                               ).total_seconds() \
                > REPORT_WINDOW_SECONDS:
            match.status = "finished"
            match.finished_at = now
            _append_event(db, match, "finished",
                          {"reason": "report_window_closed"})
            _bump(match)
            return True
    return False


def _bots(match: m.RoyaleMatch,
          humans: list[m.RoyaleMatchPlayer]) -> list[dict]:
    """Derived AI-bot roster fill, deterministic from the seed.
    Bots are never rows and are always labelled AI bot."""
    if match.status in ("countdown", "live", "finished"):
        count = int(match.bot_count or 0)
    elif match.status in ("queue", "lobby"):
        count = max(0, int(match.bot_fill_target or MAX_HUMANS)
                    - len(humans))
    else:
        count = 0
    if count <= 0:
        return []
    rng = random.Random(int(match.seed or 0))
    team_size = MODES.get(match.mode, 1)
    team_counts: dict[int, int] = {}
    used_slots = set()
    for p in humans:
        team_counts[p.team] = team_counts.get(p.team, 0) + 1
        used_slots.add(p.slot)
    bots = []
    next_slot = 1
    for i in range(count):
        while next_slot in used_slots:
            next_slot += 1
        slot = next_slot
        used_slots.add(slot)
        if team_size <= 1:
            team = slot
        else:
            open_teams = [t for t, c in sorted(team_counts.items())
                          if c < team_size]
            team = open_teams[0] if open_teams else \
                (max(team_counts) + 1 if team_counts else 1)
            team_counts[team] = team_counts.get(team, 0) + 1
        name = rng.choice(_BOT_NAMES)
        bots.append({
            "user_id": None, "is_bot": True, "label": "AI bot",
            "display_name": f"AI Bot {name}-{rng.randint(10, 99)}",
            "team": team, "slot": slot, "status": "bot",
            "placement": None, "kills_reported": 0,
            "stars_awarded": 0, "charged": False, "party_code": "",
        })
    return bots


def _player_out(p: m.RoyaleMatchPlayer) -> dict:
    return {
        "user_id": str(p.user_id), "is_bot": False, "label": "Human",
        "display_name": p.display_name, "team": p.team,
        "slot": p.slot, "status": p.status,
        "placement": p.placement,
        "kills_reported": p.kills_reported, "kills": p.kills_reported,
        "stars_awarded": p.stars_awarded, "charged": bool(p.charged),
        "party_code": p.party_code or "",
        "joined_at": _iso(p.joined_at),
        "heartbeat_at": _iso(p.heartbeat_at),
    }


def _match_out(db: Session, viewer: m.User,
               match: m.RoyaleMatch) -> dict:
    humans = _players(db, match, active_only=True)
    visible = [p for p in humans
               if p.user_id == viewer.id
               or not is_blocked_either(db, viewer.id, p.user_id)]
    bots = _bots(match, humans)
    me = next((p for p in _players(db, match)
               if p.user_id == viewer.id), None)
    last_seq = (db.query(func.coalesce(
        func.max(m.RoyaleMatchEvent.seq), 0))
        .filter(m.RoyaleMatchEvent.match_id == match.id).scalar())
    countdown = None
    if match.status == "countdown" and match.start_at:
        countdown = max(0, int((_aware(match.start_at)
                                - _now()).total_seconds()))
    roster = sorted([_player_out(p) for p in visible] + bots,
                    key=lambda r: r["slot"])
    return {
        "id": str(match.id), "code": match.code, "mode": match.mode,
        "map": match.map_name, "seed": match.seed,
        "status": match.status, "max_humans": match.max_humans,
        "bot_fill_target": match.bot_fill_target,
        "bot_count": len(bots),
        "bot_count_projected": max(
            0, int(match.bot_fill_target or MAX_HUMANS) - len(humans)),
        "human_count": len(humans),
        "ready_count": sum(1 for p in humans if p.status == "ready"),
        "created_by": str(match.created_by),
        "is_host": match.created_by == viewer.id,
        "party_code": match.party_code or "",
        "start_at": _iso(match.start_at),
        "finished_at": _iso(match.finished_at),
        "countdown_seconds": countdown,
        "version": int(match.version or 1),
        "last_seq": int(last_seq or 0),
        "created_at": _iso(match.created_at),
        "roster": roster,
        "players": [_player_out(p) for p in visible],
        "bots": bots,
        "me": _player_out(me) if me else None,
        "party_voice": {
            "provider": "starphone_group_call",
            "party_code": match.code, "match_code": match.code,
            "mesh_cap": 4, "host_credits": 2,
            "charge": "connect_only",
            "note": ("Squad voice rides the Starphone group call "
                     "(mesh cap 4); the host pays 2 credits only "
                     "when it connects, owner James 0."),
        },
        "cost_note": ("Queue/ready/leave before drop are free. "
                      "Dropping costs 1 credit shown first, "
                      "success-only and idempotent per match; "
                      "owner James 0. AI bots fill empty seats "
                      "and are labelled AI bot."),
    }


def _resolve_match(db: Session, code: str | None,
                   payload: dict | None) -> m.RoyaleMatch:
    payload = payload or {}
    raw = (code or str(payload.get("code")
                       or payload.get("match_code") or "")).strip()
    match = None
    if raw:
        match = (db.query(m.RoyaleMatch)
                 .filter(m.RoyaleMatch.code == raw.upper()).first())
    if match is None and payload.get("match_id"):
        try:
            match = db.get(m.RoyaleMatch,
                           uuid.UUID(str(payload["match_id"])))
        except (ValueError, TypeError):
            match = None
    if match is None:
        raise HTTPException(status_code=404, detail="Match not found")
    return match


def _participant(db: Session, user: m.User,
                 match: m.RoyaleMatch) -> m.RoyaleMatchPlayer:
    player = (db.query(m.RoyaleMatchPlayer).filter(
        m.RoyaleMatchPlayer.match_id == match.id,
        m.RoyaleMatchPlayer.user_id == user.id).first())
    if player is None:
        # Participants-only: same 404 as a nonexistent match.
        raise HTTPException(status_code=404, detail="Match not found")
    return player


def _display_name(user: m.User) -> str:
    return (user.display_name or user.name or user.username
            or "Explorer")[:120]


def _assign_team(match: m.RoyaleMatch,
                 humans: list[m.RoyaleMatchPlayer], party_code: str,
                 slot: int) -> int:
    team_size = MODES.get(match.mode, 1)
    if team_size <= 1:
        return slot  # solo/rumble: own team
    counts: dict[int, int] = {}
    for p in humans:
        counts[p.team] = counts.get(p.team, 0) + 1
    if party_code:
        for p in humans:
            if (p.party_code or "") == party_code \
                    and counts.get(p.team, 0) < team_size:
                return p.team  # party teammates share a team
    open_teams = [t for t, c in sorted(counts.items())
                  if c < team_size]
    if open_teams:
        return open_teams[0]
    return (max(counts) + 1) if counts else 1


@router.post("/queue")
def queue(payload: dict | None = Body(default=None),
          db: Session = Depends(get_db),
          user: m.User = Depends(get_current_user)):
    """Join the oldest open match with space (party matches
    first, blocked pairs never matched together), else create
    one. Free; the 1-credit charge happens at drop."""
    payload = payload or {}
    _require_unlocked(db, user)
    mode = str(payload.get("mode") or "solo").strip().lower()
    if mode not in MODES:
        raise HTTPException(
            status_code=422,
            detail=f"mode must be one of {sorted(MODES)}")
    party_code = str(payload.get("party_code") or "").strip().upper()[:40]
    map_name = str(payload.get("map") or "").strip()
    if map_name and map_name not in MAPS:
        raise HTTPException(status_code=422,
                            detail=f"map must be one of {MAPS}")
    with _process_lock(f"royale-queue:{mode}"):
        # Already seated in an open/live match: idempotent requeue.
        seated = (db.query(m.RoyaleMatchPlayer)
                  .join(m.RoyaleMatch,
                        m.RoyaleMatchPlayer.match_id == m.RoyaleMatch.id)
                  .filter(m.RoyaleMatchPlayer.user_id == user.id,
                          m.RoyaleMatchPlayer.status != "left",
                          m.RoyaleMatch.status.in_(
                              ("queue", "lobby", "countdown", "live")))
                  .order_by(m.RoyaleMatchPlayer.joined_at.desc())
                  .first())
        if seated is not None:
            match = db.get(m.RoyaleMatch, seated.match_id)
            with _match_lock(db, match):
                if _refresh(db, match):
                    db.commit()
                return {"match": _match_out(db, user, match),
                        "already_queued": True, "credits_charged": 0}
        candidates = (db.query(m.RoyaleMatch).filter(
            m.RoyaleMatch.mode == mode,
            m.RoyaleMatch.status.in_(("queue", "lobby")))
            .order_by(m.RoyaleMatch.created_at.asc()).all())
        # Party matches first, then oldest open.
        def _party_rank(match: m.RoyaleMatch) -> int:
            if not party_code:
                return 1
            if (match.party_code or "") == party_code:
                return 0
            if any((p.party_code or "") == party_code
                   for p in _players(db, match, active_only=True)):
                return 0
            return 1
        candidates.sort(key=lambda mt: (_party_rank(mt),
                                        _aware(mt.created_at)))
        match = None
        humans: list[m.RoyaleMatchPlayer] = []
        for candidate in candidates:
            # A lobby past the 45s auto-countdown belongs to the
            # humans already seated; new queuers get a fresh match.
            created_at = _aware(candidate.created_at)
            if created_at and (_now() - created_at).total_seconds() \
                    >= LOBBY_SECONDS:
                continue
            rows = _players(db, candidate, active_only=True)
            if len(rows) >= int(candidate.max_humans or MAX_HUMANS):
                continue
            # Block = mutual invisibility: never seat blocked
            # pairs in the same match (starphone block model).
            if any(is_blocked_either(db, user.id, p.user_id)
                   for p in rows):
                continue
            match, humans = candidate, rows
            break
        created = False
        if match is None:
            seed = secrets.randbelow(2_000_000_000)
            for _attempt in range(5):
                code = "ROYALE-" + secrets.token_hex(3).upper()
                if not db.query(m.RoyaleMatch).filter(
                        m.RoyaleMatch.code == code).first():
                    break
            match = m.RoyaleMatch(
                code=code, mode=mode,
                map_name=map_name or MAPS[seed % len(MAPS)],
                seed=seed, status="queue", max_humans=MAX_HUMANS,
                bot_fill_target=MAX_HUMANS, created_by=user.id,
                party_code=party_code, version=1)
            db.add(match)
            db.flush()
            humans = []
            created = True
        with _match_lock(db, match):
            if not created:
                _refresh(db, match)
                humans = _players(db, match, active_only=True)
                if match.status not in ("queue", "lobby") or \
                        len(humans) >= int(match.max_humans
                                           or MAX_HUMANS):
                    db.commit()
                    raise HTTPException(
                        status_code=409,
                        detail="That lobby just filled or started — "
                               "queue again. Nothing was charged.")
            all_rows = _players(db, match)
            slot = (max((p.slot for p in all_rows), default=0) + 1)
            team = _assign_team(match, humans, party_code, slot)
            # Rejoining a match you left revives your seat row
            # (unique match+user) with a fresh slot/team, uncharged.
            player = next((p for p in all_rows
                           if p.user_id == user.id), None)
            if player is None:
                player = m.RoyaleMatchPlayer(
                    match_id=match.id, user_id=user.id, team=team,
                    slot=slot, display_name=_display_name(user),
                    party_code=party_code, status="queued",
                    heartbeat_at=_now())
                db.add(player)
            else:
                player.team = team
                player.slot = slot
                player.display_name = _display_name(user)
                player.party_code = party_code
                player.status = "queued"
                player.placement = None
                player.kills_reported = 0
                player.stars_awarded = 0
                player.charged = False
                player.heartbeat_at = _now()
            if len(humans) + 1 >= 2 and match.status == "queue":
                match.status = "lobby"
            _append_event(db, match, "joined", {
                "user_id": str(user.id),
                "display_name": player.display_name,
                "team": player.team, "slot": slot,
                "party_code": party_code})
            _bump(match)
            db.commit()
            return {"match": _match_out(db, user, match),
                    "created": created, "already_queued": False,
                    "credits_charged": 0}


@router.post("/matches/{code}/ready")
@router.post("/ready")
def ready(code: str | None = None,
          payload: dict | None = Body(default=None),
          db: Session = Depends(get_db),
          user: m.User = Depends(get_current_user)):
    payload = payload or {}
    _require_unlocked(db, user)
    match = _resolve_match(db, code, payload)
    with _match_lock(db, match):
        player = _participant(db, user, match)
        _refresh(db, match)
        if player.status == "left":
            raise HTTPException(status_code=409,
                                detail="You left this match — queue "
                                       "again. Nothing was charged.")
        if match.status not in ("queue", "lobby", "countdown"):
            raise HTTPException(status_code=409,
                                detail=f"Match is {match.status}; "
                                       "ready is closed.")
        want_ready = payload.get("ready", True) is not False
        new_status = "ready" if want_ready else "queued"
        if player.status in ("queued", "ready") \
                and player.status != new_status:
            player.status = new_status
            _append_event(db, match, new_status, {
                "user_id": str(user.id),
                "display_name": player.display_name})
            _bump(match)
        player.heartbeat_at = _now()
        db.commit()
        return {"match": _match_out(db, user, match),
                "credits_charged": 0}


@router.post("/matches/{code}/start")
@router.post("/start")
def start(code: str | None = None,
          payload: dict | None = Body(default=None),
          db: Session = Depends(get_db),
          user: m.User = Depends(get_current_user)):
    """Host, or any participant once a ready-majority exists,
    starts the 10s countdown; bot fill freezes at
    24 - humans present."""
    payload = payload or {}
    _require_unlocked(db, user)
    match = _resolve_match(db, code, payload)
    with _match_lock(db, match):
        _participant(db, user, match)
        _refresh(db, match)
        if match.status in ("countdown", "live"):
            db.commit()
            return {"match": _match_out(db, user, match),
                    "already_started": True, "credits_charged": 0}
        if match.status not in ("queue", "lobby"):
            raise HTTPException(status_code=409,
                                detail=f"Match is {match.status}; "
                                       "it cannot start.")
        humans = _players(db, match, active_only=True)
        ready_count = sum(1 for p in humans if p.status == "ready")
        is_host = match.created_by == user.id
        if not is_host and not (ready_count * 2 > len(humans)):
            raise HTTPException(
                status_code=403,
                detail=("Only the host can start until a majority "
                        f"of humans are ready ({ready_count}/"
                        f"{len(humans)} ready). Nothing charged."))
        _begin_countdown(db, match,
                         "host" if is_host else "ready_majority")
        db.commit()
        return {"match": _match_out(db, user, match),
                "already_started": False, "credits_charged": 0}


@router.get("/matches/{code}")
@router.get("/match/{code}")
def get_match(code: str,
              since_version: int | None = Query(default=None, ge=0),
              since_seq: int = Query(default=0, ge=0),
              db: Session = Depends(get_db),
              user: m.User = Depends(get_current_user)):
    """Participants-only polling: roster (humans + labelled AI
    bots), countdown, and append-only events after since_seq.
    Lazy lobby/countdown/live transitions run here (no cron)."""
    match = _resolve_match(db, code, None)
    with _match_lock(db, match):
        _participant(db, user, match)
        if _refresh(db, match):
            db.commit()
        out = _match_out(db, user, match)
        events = (db.query(m.RoyaleMatchEvent).filter(
            m.RoyaleMatchEvent.match_id == match.id,
            m.RoyaleMatchEvent.seq > since_seq)
            .order_by(m.RoyaleMatchEvent.seq.asc()).limit(200).all())
        event_rows = []
        for row in events:
            actor = (row.payload or {}).get("user_id")
            if actor and str(actor) != str(user.id):
                try:
                    if is_blocked_either(db, user.id,
                                         uuid.UUID(str(actor))):
                        continue  # blocked stays invisible
                except (ValueError, TypeError):
                    pass
            event_rows.append({
                "seq": row.seq, "kind": row.kind,
                "payload": row.payload or {},
                "created_at": _iso(row.created_at)})
        unchanged = (since_version is not None
                     and since_version >= out["version"]
                     and since_seq >= out["last_seq"])
        return {"unchanged": unchanged, "version": out["version"],
                "status": out["status"],
                "countdown_seconds": out["countdown_seconds"],
                "start_at": out["start_at"],
                "server_now": _iso(_now()),
                "match": None if unchanged else out,
                "events": event_rows,
                "last_seq": out["last_seq"],
                "next_since_seq": (event_rows[-1]["seq"]
                                   if event_rows else since_seq)}


@router.post("/matches/{code}/heartbeat")
@router.post("/heartbeat")
def heartbeat(code: str | None = None,
              payload: dict | None = Body(default=None),
              db: Session = Depends(get_db),
              user: m.User = Depends(get_current_user)):
    match = _resolve_match(db, code, payload)
    with _match_lock(db, match):
        player = _participant(db, user, match)
        changed = _refresh(db, match)
        player.heartbeat_at = _now()
        db.commit()
        out = _match_out(db, user, match)
        return {"status": out["status"], "version": out["version"],
                "countdown_seconds": out["countdown_seconds"],
                "start_at": out["start_at"],
                "human_count": out["human_count"],
                "ready_count": out["ready_count"],
                "bot_count": out["bot_count"],
                "me": out["me"], "credits_charged": 0,
                "transitioned": changed}


@router.post("/matches/{code}/drop")
@router.post("/drop")
def drop(code: str | None = None,
         payload: dict | None = Body(default=None),
         db: Session = Depends(get_db),
         user: m.User = Depends(get_current_user)):
    """Drop into the match: 1 credit via the atomic idempotent
    spend (owner 0, replay never double-charges). Insufficient
    balance releases the seat uncharged with the honest 402."""
    payload = payload or {}
    _require_unlocked(db, user)
    match = _resolve_match(db, code, payload)
    with _match_lock(db, match):
        player = _participant(db, user, match)
        _refresh(db, match)
        if player.status in ("dropped", "finished") and player.charged:
            db.commit()
            return {"match": _match_out(db, user, match),
                    "credits_charged": 0, "charged_now": False,
                    "already_dropped": True}
        if player.status == "left":
            raise HTTPException(
                status_code=409,
                detail="Your seat was released — queue again. "
                       "Nothing was charged.")
        if match.status not in ("countdown", "live"):
            raise HTTPException(
                status_code=409,
                detail=f"Match is {match.status}; drop opens at "
                       "countdown. Nothing was charged.")
        try:
            receipt = credits.spend_idempotent(
                db, user, "royale_drop",
                f"royale-match:{match.id}",
                f"Magic Royale drop {match.code}")
        except HTTPException as exc:
            if exc.status_code == 402:
                # Insufficient: release the seat, uncharged.
                player = _participant(db, user, match)
                player.status = "left"
                player.charged = False
                _append_event(db, match, "left", {
                    "user_id": str(user.id),
                    "display_name": player.display_name,
                    "reason": "insufficient_credits_seat_released"})
                if not _players(db, match, active_only=True) \
                        and match.status in ("queue", "lobby",
                                             "countdown"):
                    match.status = "abandoned"
                _bump(match)
                db.commit()
            raise
        player = _participant(db, user, match)
        player.status = "dropped"
        player.charged = True
        player.heartbeat_at = _now()
        _append_event(db, match, "dropped", {
            "user_id": str(user.id),
            "display_name": player.display_name,
            "credits_charged": receipt["credits_charged"]})
        _bump(match)
        db.commit()
        return {"match": _match_out(db, user, match),
                "credits_charged": receipt["credits_charged"],
                "charged_now": receipt["charged_now"],
                "balance": receipt.get("balance"),
                "already_dropped": False}


@router.post("/matches/{code}/report")
@router.post("/report")
def report(code: str | None = None,
           payload: dict | None = Body(default=None),
           db: Session = Depends(get_db),
           user: m.User = Depends(get_current_user)):
    """Report placement/kills inside the live+15min window.
    Human placements are first-claim unique (conflict 409),
    kills cap at 23, placement 1 needs >=60s since start, and
    stars = max(2, 26-placement) + kills*3 claim once. A replay
    returns the original claim; stars are not credits."""
    payload = payload or {}
    match = _resolve_match(db, code, payload)
    with _match_lock(db, match):
        player = _participant(db, user, match)
        _refresh(db, match)
        existing_claim = (db.query(m.RoyaleRewardClaim).filter(
            m.RoyaleRewardClaim.user_id == user.id,
            m.RoyaleRewardClaim.match_id == match.id).first())
        if existing_claim is not None:
            db.commit()
            return {"match": _match_out(db, user, match),
                    "stars": existing_claim.stars,
                    "stars_awarded": existing_claim.stars,
                    "already_claimed": True, "credits_charged": 0}
        if player.status != "dropped":
            raise HTTPException(
                status_code=409,
                detail="Drop into the match before reporting a "
                       "placement. Nothing was charged.")
        if match.status != "live" or not match.start_at:
            raise HTTPException(
                status_code=409,
                detail=f"Match is {match.status}; placements "
                       "report while live (15-minute window).")
        elapsed = (_now() - _aware(match.start_at)).total_seconds()
        if elapsed > REPORT_WINDOW_SECONDS:
            raise HTTPException(
                status_code=409,
                detail="The 15-minute report window has closed.")
        try:
            placement = int(payload.get("placement"))
            kills = int(payload.get("kills", 0))
        except (TypeError, ValueError):
            raise HTTPException(
                status_code=422,
                detail="placement and kills must be numbers")
        if isinstance(payload.get("placement"), bool) \
                or isinstance(payload.get("kills", 0), bool):
            raise HTTPException(
                status_code=422,
                detail="placement and kills must be numbers")
        if not 1 <= placement <= MAX_HUMANS:
            raise HTTPException(
                status_code=422,
                detail=f"placement must be 1..{MAX_HUMANS}")
        if not 0 <= kills <= MAX_HUMANS - 1:
            raise HTTPException(
                status_code=422,
                detail=f"kills must be 0..{MAX_HUMANS - 1} "
                       "(23 other seats)")
        if placement == 1 and elapsed < WINNER_MIN_SECONDS:
            raise HTTPException(
                status_code=409,
                detail=("A win cannot be reported in the first "
                        f"{WINNER_MIN_SECONDS} seconds of the match."))
        conflict = (db.query(m.RoyaleMatchPlayer).filter(
            m.RoyaleMatchPlayer.match_id == match.id,
            m.RoyaleMatchPlayer.placement == placement,
            m.RoyaleMatchPlayer.user_id != user.id).first())
        if conflict is not None:
            raise HTTPException(
                status_code=409,
                detail=(f"Placement {placement} was already "
                        "claimed by another human — first claim "
                        "wins. Report your true placement."))
        stars = max(2, 26 - placement) + kills * 3
        player.status = "finished"
        player.placement = placement
        player.kills_reported = kills
        player.stars_awarded = stars
        player.heartbeat_at = _now()
        db.add(m.RoyaleRewardClaim(user_id=user.id,
                                   match_id=match.id, stars=stars))
        _append_event(db, match, "reported", {
            "user_id": str(user.id),
            "display_name": player.display_name,
            "placement": placement, "kills": kills,
            "stars": stars})
        humans = _players(db, match, active_only=True)
        if humans and all(p.status == "finished" for p in humans):
            match.status = "finished"
            match.finished_at = _now()
            _append_event(db, match, "finished",
                          {"reason": "all_humans_reported"})
        _bump(match)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            claim = (db.query(m.RoyaleRewardClaim).filter(
                m.RoyaleRewardClaim.user_id == user.id,
                m.RoyaleRewardClaim.match_id == match.id).first())
            if claim is not None:
                return {"match": _match_out(db, user, match),
                        "stars": claim.stars,
                        "stars_awarded": claim.stars,
                        "already_claimed": True,
                        "credits_charged": 0}
            raise HTTPException(
                status_code=409,
                detail="That placement was just claimed — first "
                       "claim wins.")
        return {"match": _match_out(db, user, match),
                "stars": stars, "stars_awarded": stars,
                "placement": placement, "kills": kills,
                "already_claimed": False, "credits_charged": 0}


@router.post("/matches/{code}/leave")
@router.post("/leave")
def leave(code: str | None = None,
          payload: dict | None = Body(default=None),
          db: Session = Depends(get_db),
          user: m.User = Depends(get_current_user)):
    """Leave free before drop (uncharged, always allowed even
    when locked). After drop it forfeits; the completed drop
    charge is final (no-refunds policy)."""
    payload = payload or {}
    match = _resolve_match(db, code, payload)
    with _match_lock(db, match):
        player = _participant(db, user, match)
        _refresh(db, match)
        if player.status == "left":
            db.commit()
            return {"status": "left", "credits_charged": 0,
                    "charged": bool(player.charged),
                    "match": _match_out(db, user, match)}
        if player.status == "finished":
            db.commit()
            return {"status": "finished", "credits_charged": 0,
                    "charged": bool(player.charged),
                    "match": _match_out(db, user, match)}
        was_charged = bool(player.charged)
        player.status = "left"
        player.heartbeat_at = _now()
        _append_event(db, match, "left", {
            "user_id": str(user.id),
            "display_name": player.display_name,
            "after_drop": was_charged})
        if not _players(db, match, active_only=True) \
                and match.status in ("queue", "lobby", "countdown"):
            match.status = "abandoned"
            _append_event(db, match, "abandoned",
                          {"reason": "all_humans_left"})
        _bump(match)
        db.commit()
        return {"status": "left", "credits_charged": 0,
                "charged": was_charged,
                "note": ("Left before drop — free, nothing charged."
                         if not was_charged else
                         "Forfeited after drop — the 1-credit drop "
                         "charge is final (no-refunds policy); "
                         "owner James paid 0."),
                "match": _match_out(db, user, match)}


@router.get("/stats")
def stats(db: Session = Depends(get_db),
          user: m.User = Depends(get_current_user)):
    """Server-truth Royale stats from player rows + star claims."""
    rows = (db.query(m.RoyaleMatchPlayer)
            .filter(m.RoyaleMatchPlayer.user_id == user.id).all())
    played = [p for p in rows if p.status in ("dropped", "finished")]
    finished = [p for p in rows if p.status == "finished"
                and p.placement is not None]
    stars = (db.query(func.coalesce(
        func.sum(m.RoyaleRewardClaim.stars), 0))
        .filter(m.RoyaleRewardClaim.user_id == user.id).scalar())
    return {
        "matches": len(played),
        "matches_played": len(played),
        "matches_queued": len(rows),
        "wins": sum(1 for p in finished if p.placement == 1),
        "stars": int(stars or 0),
        "kills": sum(int(p.kills_reported or 0) for p in finished),
        "best_placement": (min(p.placement for p in finished)
                           if finished else None),
        "note": ("Server truth from match player rows and "
                 "claim-once star rewards; AI bots never count "
                 "as human opponents in these stats."),
    }
