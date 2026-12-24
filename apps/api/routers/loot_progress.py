"""Server-validated story loot + story progress (v41).

Replaces localStorage-only truth (StoryLootPanel/storyLootV36,
storyProgressV36) with server rows (migration 0024):

- POST /v1/loot/claim {planet_id, item_key, rarity?, equipped_to?}
  Claim-once per (user, planet, item_key); a replay returns the
  ORIGINAL claim (already_claimed=true), never a duplicate.
  item_key must be the canonical frontend loot id
  "<planet_id>|loot|<slot 0-5>" — the six seeded loot-table slots
  that actually exist per planet — so invented items are rejected
  (422) instead of minted. Planet id must resolve canonically
  (app-tool/movie/game/tv registry id, or a published james-*
  addition); anything else is 404. Rarity, when sent, must be in
  the storyLootV36 enum; the first claim's rarity is kept.
  Sanity cap: 200 NEW claims per user per UTC day -> 429 (replays
  never count and are never blocked by the cap).
- GET /v1/loot[?planet_id=] — own claims only.
- POST /v1/story/progress {planet_id, chapter, checkpoint}
  Monotonic lexicographic max-merge: progress never regresses
  (a lower chapter, or same chapter with a lower checkpoint, is
  ignored and the stored value returned); chapter capped at 13,
  checkpoint at 99 (422 beyond). Advancing a chapter may reset
  the checkpoint (new chapter, checkpoint 0 is progress).
- GET /v1/story/progress[?planet_id=] — own progress only.

Credits: claiming earned loot and recording progress are FREE for
everyone (pickup/equip/learn was already free; crafting/upgrading
keeps its existing 1-credit success-only server charge elsewhere).
Owner James follows the same rules at 0 credits — no special
bypass, no duplicate claims for him either. A locked account
(trial/subscription lapsed) gets 403 on writes, exactly like
credit spends; reads of own data stay available. Failed/blocked
writes charge nothing (nothing here ever charges).

HONEST LIMIT (for the manual/coordinator): the server validates
claim-once, canonical planet/item shape, rarity enum, the daily
cap and monotonic capped progress. It cannot prove client-side
gameplay completion — a crafted request can ask for a claim or
progress not earned in play, but it cannot duplicate it, exceed
the six real slots per planet, mass-claim, regress, or pass the
chapter cap. Exact 1,000,153 base planets unchanged.
"""
from __future__ import annotations

import datetime as dt
import re

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import db_models as m
from core import planet_registry as reg
from core import plans
from core import registry_additions as additions
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1", tags=["loot-progress"])

DAILY_CLAIM_CAP = 200
_ITEM_KEY_RE = re.compile(r"^(.+)\|loot\|([0-5])$")
_RARITY_PATTERN = "^(common|uncommon|rare|epic|legendary|mythic)$"
_HONEST_NOTE = (
    "Server-validated claim-once/monotonic progress. The server "
    "cannot prove client-side gameplay completion; it guarantees "
    "no duplicate claims, only the six real loot slots per planet, "
    "a daily claim cap, and progress that never regresses or "
    "passes chapter 13.")


def _canonical_planet_id(db: Session, raw: str) -> str:
    """Normalized planet id, or 404 if it does not resolve.

    Base registry ids are validated by range (no DB hit); only
    james-* published additions need a lookup. Flagship display
    slugs are NOT canonical ids — clients must send the registry
    id (e.g. app-tool-123), same as favorites/presence sync."""
    pid = (raw or "").strip().lower()
    if reg.parse_planet_id(pid) is not None:
        return pid
    if pid.startswith("james-") and additions.resolve_summary(db, pid):
        return pid
    raise HTTPException(status_code=404, detail="Planet not found")


def _require_not_locked(db: Session, user: m.User) -> None:
    if plans.is_owner(user):
        return
    if plans.get_user_tier(db, user) == "locked":
        raise HTTPException(status_code=403,
                            detail=plans.lock_message(db, user))


def _claim_out(row: m.LootClaim, already: bool) -> dict:
    return {
        "id": str(row.id),
        "planet_id": row.planet_id,
        "item_key": row.item_key,
        "rarity": row.rarity,
        "equipped_to": row.equipped_to,
        "claimed_at": row.created_at.isoformat()
        if row.created_at else None,
        "already_claimed": already,
        "credits_charged": 0,
        "note": "Earned-loot pickup/equip is free for everyone "
                "(owner James 0 credits, same claim-once rules). "
                + _HONEST_NOTE,
    }


def _find_claim(db: Session, user_id, planet_id: str,
                item_key: str) -> m.LootClaim | None:
    return (db.query(m.LootClaim)
            .filter(m.LootClaim.user_id == user_id,
                    m.LootClaim.planet_id == planet_id,
                    m.LootClaim.item_key == item_key).first())


class LootClaimIn(BaseModel):
    planet_id: str = Field(min_length=3, max_length=160)
    item_key: str = Field(min_length=3, max_length=200)
    rarity: str | None = Field(default=None, pattern=_RARITY_PATTERN)
    equipped_to: str = Field(default="avatar",
                             pattern="^(avatar|companion|stored)$")


@router.post("/loot/claim")
def loot_claim(body: LootClaimIn,
               user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    _require_not_locked(db, user)
    planet_id = _canonical_planet_id(db, body.planet_id)
    item_key = body.item_key.strip().lower()
    match = _ITEM_KEY_RE.match(item_key)
    if match is None or match.group(1) != planet_id:
        raise HTTPException(
            status_code=422,
            detail="item_key must be the canonical loot id "
                   "'<planet_id>|loot|<slot 0-5>' for this planet; "
                   "invented items are not claimable. Nothing "
                   "was claimed or charged.")
    existing = _find_claim(db, user.id, planet_id, item_key)
    if existing is not None:
        return _claim_out(existing, already=True)
    # Daily sanity cap on NEW claims only (replays above bypass it).
    day_start = dt.datetime.now(dt.timezone.utc).replace(
        hour=0, minute=0, second=0, microsecond=0)
    today = (db.query(func.count(m.LootClaim.id))
             .filter(m.LootClaim.user_id == user.id,
                     m.LootClaim.created_at >= day_start).scalar()) or 0
    if today >= DAILY_CLAIM_CAP:
        raise HTTPException(
            status_code=429,
            detail=f"Daily loot claim cap reached "
                   f"({DAILY_CLAIM_CAP} new claims/day). Already-"
                   f"claimed loot stays yours; try again tomorrow. "
                   f"Nothing was charged.")
    row = m.LootClaim(user_id=user.id, planet_id=planet_id,
                      item_key=item_key,
                      rarity=body.rarity or "common",
                      equipped_to=body.equipped_to)
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        # Concurrent identical claim won the unique constraint:
        # replay semantics — return the original, never duplicate.
        db.rollback()
        winner = _find_claim(db, user.id, planet_id, item_key)
        if winner is not None:
            return _claim_out(winner, already=True)
        raise
    db.refresh(row)
    return _claim_out(row, already=False)


@router.get("/loot")
def loot_list(planet_id: str = "",
              limit: int = Query(500, ge=1, le=500),
              user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    q = db.query(m.LootClaim).filter(m.LootClaim.user_id == user.id)
    if planet_id.strip():
        q = q.filter(m.LootClaim.planet_id
                     == _canonical_planet_id(db, planet_id))
    rows = q.order_by(m.LootClaim.created_at.desc()).limit(limit).all()
    return {"claims": [_claim_out(r, already=True) for r in rows],
            "count": len(rows),
            "daily_new_claim_cap": DAILY_CLAIM_CAP,
            "credits_charged": 0,
            "note": "Your server-validated loot claims only. "
                    + _HONEST_NOTE}


class StoryProgressIn(BaseModel):
    planet_id: str = Field(min_length=3, max_length=160)
    chapter: int = Field(ge=0, le=m.MAX_STORY_CHAPTER)
    checkpoint: int = Field(default=0, ge=0,
                            le=m.MAX_STORY_CHECKPOINT)


def _progress_out(row: m.StoryProgress, accepted: bool) -> dict:
    return {
        "planet_id": row.planet_id,
        "chapter": row.chapter,
        "checkpoint": row.checkpoint,
        "max_chapter": m.MAX_STORY_CHAPTER,
        "version": row.version,
        "accepted": accepted,
        "regressed_ignored": not accepted,
        "updated_at": row.updated_at.isoformat()
        if row.updated_at else None,
        "credits_charged": 0,
        "note": "Monotonic server progress: never regresses, "
                "chapter capped at 13. Recording/resuming progress "
                "is free for everyone (owner James 0 credits); "
                "story actions themselves keep their shown credit "
                "costs. " + _HONEST_NOTE,
    }


def _merge_progress(db: Session, user: m.User, planet_id: str,
                    chapter: int, checkpoint: int):
    """Lexicographic max-merge; returns (row, accepted)."""
    row = (db.query(m.StoryProgress)
           .filter(m.StoryProgress.user_id == user.id,
                   m.StoryProgress.planet_id == planet_id).first())
    if row is None:
        row = m.StoryProgress(user_id=user.id, planet_id=planet_id,
                              chapter=chapter, checkpoint=checkpoint,
                              version=1)
        db.add(row)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            return _merge_progress(db, user, planet_id,
                                   chapter, checkpoint)
        db.refresh(row)
        return row, True
    if (chapter, checkpoint) > (row.chapter, row.checkpoint):
        row.chapter = chapter
        row.checkpoint = checkpoint
        row.version = (row.version or 1) + 1
        db.commit()
        db.refresh(row)
        return row, True
    return row, (chapter, checkpoint) == (row.chapter, row.checkpoint)


@router.post("/story/progress")
def story_progress_post(body: StoryProgressIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    _require_not_locked(db, user)
    planet_id = _canonical_planet_id(db, body.planet_id)
    row, accepted = _merge_progress(db, user, planet_id,
                                    body.chapter, body.checkpoint)
    return _progress_out(row, accepted)


@router.get("/story/progress")
def story_progress_get(planet_id: str = "",
                       limit: int = Query(500, ge=1, le=500),
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    q = (db.query(m.StoryProgress)
         .filter(m.StoryProgress.user_id == user.id))
    if planet_id.strip():
        q = q.filter(m.StoryProgress.planet_id
                     == _canonical_planet_id(db, planet_id))
    rows = (q.order_by(m.StoryProgress.updated_at.desc())
            .limit(limit).all())
    return {"progress": [_progress_out(r, accepted=True) for r in rows],
            "count": len(rows),
            "max_chapter": m.MAX_STORY_CHAPTER,
            "credits_charged": 0,
            "note": "Your monotonic server story progress only. "
                    + _HONEST_NOTE}
