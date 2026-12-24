"""Worlds / stories / episodes / scenes — V4 §41 (world bible, story
pipeline, TV/episode production).

All rows are user-scoped: a user sees only their own worlds, stories,
episodes and scenes (404, never a leak, for another user's ids).
Pagination (``limit``/``offset``) + ``total`` on every list, and the
app-wide ``X-Correlation-Id`` middleware covers tracing.

- Worlds: ``world_maker`` feature; Starter is capped at 1 world
  (``plans.limits_for_tier``), Creator/trial/owner unlimited.
- Stories: ``story_studio`` feature. Advancing a stage (or revising
  content) appends an immutable ``story_versions`` row — prior
  versions are never overwritten or destroyed.
- Episodes: 15-minute pacing template by default (§41.4); duration /
  aspect / frame rate / resolution are explicit project settings, and
  a 15-minute target is NOT a promise that any provider renders one
  continuous 15-minute clip.
- Casting a character into a story (likeness use, §10.2/§41.3)
  requires the caster's active, unrevoked likeness consent
  (``core/consent.require_active_consent``) — revoked consent blocks.
"""

from __future__ import annotations

import datetime as dt
import json
import re
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import consent, credits, plans
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user
from db_models.worlds import (
    DEFAULT_PACING,
    EPISODE_STATUSES,
    SCENE_STATUSES,
    STORY_STAGES,
    STORY_STATUSES,
    WORLD_STATUSES,
)

router = APIRouter(prefix="/v1", tags=["worlds"])


# ------------------------------------------------------------------- schemas
class WorldIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str | None = None
    bible: dict[str, Any] | None = None
    status: str = "draft"


class WorldPatch(BaseModel):
    name: str | None = None
    description: str | None = None
    bible: dict[str, Any] | None = None
    status: str | None = None


class StoryIn(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    logline: str | None = None
    theme: str | None = None
    synopsis: str | None = None
    stage: str = "idea"
    content: dict[str, Any] | None = None
    status: str = "draft"


class StoryPatch(BaseModel):
    title: str | None = None
    logline: str | None = None
    theme: str | None = None
    synopsis: str | None = None
    stage: str | None = None
    content: dict[str, Any] | None = None
    status: str | None = None
    note: str | None = None  # recorded on the new version row


class EpisodeIn(BaseModel):
    number: int | None = Field(default=None, ge=1)
    title: str = Field(min_length=1, max_length=255)
    synopsis: str | None = None
    status: str = "draft"
    duration_minutes: int | None = Field(default=None, ge=1)
    pacing: dict[str, Any] | None = None


class EpisodePatch(BaseModel):
    number: int | None = Field(default=None, ge=1)
    title: str | None = None
    synopsis: str | None = None
    status: str | None = None
    duration_minutes: int | None = Field(default=None, ge=1)
    pacing: dict[str, Any] | None = None


class SceneIn(BaseModel):
    number: int | None = Field(default=None, ge=1)
    title: str | None = None
    description: str | None = None
    script_text: str | None = None
    status: str = "draft"


class ScenePatch(BaseModel):
    number: int | None = Field(default=None, ge=1)
    title: str | None = None
    description: str | None = None
    script_text: str | None = None
    status: str | None = None


class StoryCharacterIn(BaseModel):
    character_id: str = Field(min_length=1)
    role_in_story: str | None = None


class StoryLocationIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str | None = None
    world_id: str | None = None


class ContradictionCheckIn(BaseModel):
    draft_text: str | None = Field(default=None, max_length=20000)
    story_id: str | None = None
    title: str | None = Field(default=None, max_length=255)


# ------------------------------------------- rule-based contradiction check
# No model call, no gateway, no keys: wording is matched against the
# bible only. Stateless — the draft text is never stored in the DB.
_GEO_ANTONYMS: dict[str, list[str]] = {
    # bible climate -> draft climates that contradict it for the same place
    "desert": ["frozen", "tundra", "arctic", "ocean", "flooded"],
    "frozen": ["desert", "volcanic", "jungle", "scorching"],
    "tundra": ["desert", "volcanic", "jungle"],
    "arctic": ["desert", "volcanic", "jungle"],
    "ocean": ["desert", "arid"],
    "volcanic": ["frozen", "tundra", "arctic"],
    "jungle": ["desert", "frozen", "tundra", "arctic"],
}

# Capitalized tokens that are sentence glue, not entity names.
_ENTITY_STOPWORDS = {
    "the", "this", "that", "these", "those", "there", "here", "when",
    "where", "while", "with", "from", "into", "over", "under", "after",
    "before", "during", "because", "however", "and", "but", "for", "nor",
    "yet", "are", "was", "were", "has", "have", "had", "not", "never",
    "only", "first", "second", "every", "each", "all", "any", "some",
    "one", "two", "three",
}


def _bible_text(value: Any) -> str:
    """Flatten a bible value (str / list / dict / scalar) to plain text."""
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return " ".join(_bible_text(v) for v in value)
    if isinstance(value, dict):
        return " ".join(_bible_text(v) for v in value.values())
    return str(value)


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?\n])\s+", text.replace("\n", " "))
    return [p.strip() for p in parts if p.strip()]


def _check_contradictions(bible: dict, draft: str) -> list[dict]:
    """Rule-based check of a draft against a world's bible. Returns at
    most the caller's cap of contradictions, each with the bible
    sentence it came from and the draft excerpt that triggered it."""
    found: list[dict] = []
    seen: set[tuple[str, str, str, str]] = set()
    draft_sentences = _sentences(draft)

    def _add(kind: str, field: str, rule_text: str, evidence: str) -> None:
        key = (kind, field, rule_text.lower(), evidence.lower())
        if key in seen:
            return
        seen.add(key)
        found.append({"kind": kind, "field": field, "rule_text": rule_text,
                      "evidence": evidence, "severity": "possible"})

    # (a) Rule-violation phrasing: significant words from bible.rules
    #     negated or broken in the draft.
    rules_text = _bible_text((bible or {}).get("rules"))
    rule_sentences = _sentences(rules_text)
    rule_words = sorted({w for w in re.findall(r"[a-z]+", rules_text.lower()) if len(w) > 4})
    for word in rule_words:
        patterns = [f"no {word}", f"not {word}", f"never {word}", f"breaks {word}",
                    f"violates {word}", f"defies {word}", f"ignores {word}",
                    f"{word} is a lie", f"{word} is false", f"{word} is dead",
                    f"{word} is gone"]
        for sent in draft_sentences:
            if any(p in sent.lower() for p in patterns):
                rule_text = next((s for s in rule_sentences if word in s.lower()), rules_text)
                _add("rule_violation", "rules", rule_text, sent)
                break

    # (b) Faction/place-name consistency: explicit negation of a named
    #     entity the bible presents as active. Conservative: only the
    #     listed negation phrasings flag.
    entity_fields = ("factions", "geography", "history")
    names: dict[str, str] = {}  # lower -> display form
    for field in entity_fields:
        text = _bible_text((bible or {}).get(field))
        for tok in re.findall(r"\b[A-Z][a-z]{2,}\b", text):
            if tok.lower() not in _ENTITY_STOPWORDS:
                names.setdefault(tok.lower(), tok)
    for name_lower, name in names.items():
        patterns = [f"no {name_lower}", f"{name_lower} does not exist",
                    f"{name_lower} never existed", f"{name_lower} is gone",
                    f"{name_lower} are gone", f"{name_lower} is destroyed",
                    f"{name_lower} are destroyed"]
        for sent in draft_sentences:
            if any(p in sent.lower() for p in patterns):
                field = next((f for f in entity_fields
                              if name_lower in _bible_text((bible or {}).get(f)).lower()),
                             entity_fields[0])
                field_sents = _sentences(_bible_text((bible or {}).get(field)))
                rule_text = next((s for s in field_sents if name_lower in s.lower()),
                                 _bible_text((bible or {}).get(field)))
                _add("negated_entity", field, rule_text, sent)
                break

    # (c) Geography contradiction: bible climate vs an antonym climate
    #     asserted for a place in the draft.
    geo_text = _bible_text((bible or {}).get("geography"))
    geo_sentences = _sentences(geo_text)
    geo_lower = geo_text.lower()
    for keyword, antonyms in _GEO_ANTONYMS.items():
        if re.search(rf"\b{re.escape(keyword)}\b", geo_lower) is None:
            continue
        for ant in antonyms:
            for sent in draft_sentences:
                if re.search(rf"\b{re.escape(ant)}\b", sent.lower()):
                    rule_text = next(
                        (s for s in geo_sentences
                         if re.search(rf"\b{re.escape(keyword)}\b", s.lower())),
                        geo_text)
                    _add("geography", "geography", rule_text, sent)
                    break

    return found


# --------------------------------------------------------------- serializers
def _world_out(w: m.World) -> dict:
    return {"id": str(w.id), "name": w.name, "description": w.description,
            "bible": w.bible or {}, "status": w.status,
            "canon_version": w.canon_version,
            "created_at": w.created_at.isoformat() if w.created_at else None,
            "updated_at": w.updated_at.isoformat() if w.updated_at else None}


def _story_out(s: m.Story) -> dict:
    return {"id": str(s.id), "world_id": str(s.world_id) if s.world_id else None,
            "title": s.title, "logline": s.logline, "theme": s.theme,
            "synopsis": s.synopsis, "stage": s.stage,
            "current_version": s.current_version, "content": s.content or {},
            "status": s.status,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "updated_at": s.updated_at.isoformat() if s.updated_at else None}


def _episode_out(e: m.Episode) -> dict:
    return {"id": str(e.id), "story_id": str(e.story_id),
            "number": e.number, "title": e.title, "synopsis": e.synopsis,
            "status": e.status, "duration_minutes": e.duration_minutes,
            "pacing": e.pacing or dict(DEFAULT_PACING),
            "created_at": e.created_at.isoformat() if e.created_at else None,
            "updated_at": e.updated_at.isoformat() if e.updated_at else None}


def _scene_out(s: m.Scene) -> dict:
    return {"id": str(s.id), "episode_id": str(s.episode_id),
            "number": s.number, "title": s.title, "description": s.description,
            "script_text": s.script_text, "status": s.status,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "updated_at": s.updated_at.isoformat() if s.updated_at else None}


def _page(items: list[dict], total: int, limit: int, offset: int) -> dict:
    return {"items": items, "total": total, "limit": limit, "offset": offset}


def _get_or_404(db: Session, model, row_id: str, user: m.User, label: str):
    try:
        rid = as_uuid(row_id)
    except ValueError:
        raise HTTPException(status_code=404, detail=f"{label} not found")
    row = db.query(model).filter(model.id == rid, model.user_id == user.id).first()
    if row is None:
        raise HTTPException(status_code=404, detail=f"{label} not found")
    return row


def _next_number(db: Session, model, filter_col, filter_val: Any) -> int:
    last = (db.query(model).filter(filter_col == filter_val)
            .order_by(model.number.desc()).first())
    return (last.number + 1) if last else 1


# -------------------------------------------------------------------- worlds
@router.post("/worlds", status_code=status.HTTP_201_CREATED)
def create_world(payload: WorldIn, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    plans.require_feature(db, user, "world_maker")
    if payload.status not in WORLD_STATUSES:
        raise HTTPException(status_code=422, detail=f"status must be one of {WORLD_STATUSES}")
    tier = plans.get_user_tier(db, user)
    limit = plans.limits_for_tier(tier).get("worlds")
    if limit is not None:
        count = db.query(m.World).filter(m.World.user_id == user.id).count()
        if count >= limit:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"World limit reached ({count}/{limit} on the {tier} plan). "
                       "Upgrade to Creator ($10/mo) for unlimited worlds.")
    # Credits-everywhere (Dec 23, 2026): creating a world costs
    # credits ("world", shown in UI, tier-discounted, owner 0).
    # Precheck first; charge written with the world row on success —
    # locked/insufficient are blocked uncharged.
    credits.precheck(db, user, "world")
    world = m.World(user_id=user.id, name=payload.name, description=payload.description,
                    bible=payload.bible or {}, status=payload.status, canon_version=1)
    db.add(world)
    db.flush()
    credits.spend(db, user, "world")  # commits world + ledger together
    db.refresh(world)
    return _world_out(world)


@router.get("/worlds")
def list_worlds(limit: int = Query(default=20, ge=1, le=100), offset: int = Query(default=0, ge=0),
                user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "world_maker")
    q = db.query(m.World).filter(m.World.user_id == user.id)
    total = q.count()
    rows = q.order_by(m.World.created_at.desc()).offset(offset).limit(limit).all()
    return _page([_world_out(w) for w in rows], total, limit, offset)


@router.get("/worlds/{world_id}")
def get_world(world_id: str, user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    return _world_out(_get_or_404(db, m.World, world_id, user, "World"))


@router.patch("/worlds/{world_id}")
def update_world(world_id: str, payload: WorldPatch, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    plans.require_feature(db, user, "world_maker")
    world = _get_or_404(db, m.World, world_id, user, "World")
    data = payload.model_dump(exclude_unset=True)
    if "status" in data and data["status"] not in WORLD_STATUSES:
        raise HTTPException(status_code=422, detail=f"status must be one of {WORLD_STATUSES}")
    bible_changed = "bible" in data and data["bible"] != (world.bible or {})
    for key, value in data.items():
        setattr(world, key, value)
    if bible_changed:
        # Canon change: the bible is versioned, never silently rewritten.
        world.canon_version = (world.canon_version or 1) + 1
    world.updated_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(world)
    return _world_out(world)


@router.delete("/worlds/{world_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_world(world_id: str, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    world = _get_or_404(db, m.World, world_id, user, "World")
    db.delete(world)
    db.commit()
    return None


@router.post("/worlds/{world_id}/contradictions")
def check_world_contradictions(world_id: str, payload: ContradictionCheckIn,
                               user: m.User = Depends(get_current_user),
                               db: Session = Depends(get_db)):
    """Rule-based contradiction check of a draft against a world's bible.

    No model call, no gateway, no keys — wording is matched against the
    bible only. Stateless: the draft text is never stored. If ``story_id``
    is given and no draft text is supplied, the story's synopsis +
    logline + theme + stringified content is checked instead. A story
    from another world (or another user) is a 404, never a leak.
    """
    plans.require_feature(db, user, "world_maker")
    world = _get_or_404(db, m.World, world_id, user, "World")
    story = None
    if payload.story_id:
        story = _get_or_404(db, m.Story, payload.story_id, user, "Story")
        if str(story.world_id) != str(world.id):
            raise HTTPException(status_code=404, detail="Story not found")
    draft = (payload.draft_text or "").strip()
    if not draft and story is not None:
        parts = [story.synopsis, story.logline, story.theme,
                 json.dumps(story.content or {}, default=str)]
        draft = " ".join(p for p in parts if p).strip()
    if not draft:
        raise HTTPException(
            status_code=422,
            detail="draft_text is required (or a story_id whose story has text to check)")
    if len(draft) > 20000:
        raise HTTPException(status_code=422, detail="draft_text must be at most 20000 characters")
    credits.precheck(db, user, "canon_check")
    contradictions = _check_contradictions(world.bible or {}, draft)[:25]
    credits.spend(db, user, "canon_check")  # success only; owner 0
    note = ("Rule-based check only — it matches wording against the bible, it is not a model "
            "reading the story and it cannot catch subtle or implied contradictions.")
    if not contradictions:
        note += " No contradictions found by the rule-based check."
    return {"world_id": str(world.id), "world_name": world.name,
            "canon_version": world.canon_version,
            "story_id": str(story.id) if story is not None else None,
            "method": "rule-based",
            "checked_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "contradictions": contradictions, "count": len(contradictions), "note": note}


# ------------------------------------------------------------------- stories
@router.post("/worlds/{world_id}/stories", status_code=status.HTTP_201_CREATED)
def create_story(world_id: str, payload: StoryIn, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    plans.require_feature(db, user, "story_studio")
    world = _get_or_404(db, m.World, world_id, user, "World")
    if payload.stage not in STORY_STAGES:
        raise HTTPException(status_code=422, detail=f"stage must be one of {STORY_STAGES}")
    if payload.status not in STORY_STATUSES:
        raise HTTPException(status_code=422, detail=f"status must be one of {STORY_STATUSES}")
    credits.precheck(db, user, "story_create")
    story = m.Story(user_id=user.id, world_id=world.id, title=payload.title,
                    logline=payload.logline, theme=payload.theme, synopsis=payload.synopsis,
                    stage=payload.stage, current_version=1,
                    content=payload.content or {}, status=payload.status)
    db.add(story)
    db.flush()
    # Version 1 is the creation snapshot — history starts complete.
    db.add(m.StoryVersion(story_id=story.id, version=1, stage=story.stage,
                          content=story.content, note="created"))
    db.flush()
    credits.spend(db, user, "story_create")  # commits story + ledger
    db.refresh(story)
    return _story_out(story)


@router.get("/worlds/{world_id}/stories")
def list_world_stories(world_id: str, limit: int = Query(default=20, ge=1, le=100),
                       offset: int = Query(default=0, ge=0),
                       user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "story_studio")
    world = _get_or_404(db, m.World, world_id, user, "World")
    q = db.query(m.Story).filter(m.Story.world_id == world.id, m.Story.user_id == user.id)
    total = q.count()
    rows = q.order_by(m.Story.created_at.desc()).offset(offset).limit(limit).all()
    return _page([_story_out(s) for s in rows], total, limit, offset)


@router.get("/stories/{story_id}")
def get_story(story_id: str, user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    return _story_out(_get_or_404(db, m.Story, story_id, user, "Story"))


@router.patch("/stories/{story_id}")
def update_story(story_id: str, payload: StoryPatch, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    plans.require_feature(db, user, "story_studio")
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    data = payload.model_dump(exclude_unset=True)
    if "stage" in data and data["stage"] not in STORY_STAGES:
        raise HTTPException(status_code=422, detail=f"stage must be one of {STORY_STAGES}")
    if "status" in data and data["status"] not in STORY_STATUSES:
        raise HTTPException(status_code=422, detail=f"status must be one of {STORY_STATUSES}")
    note = data.pop("note", None)
    stage_changed = "stage" in data and data["stage"] != story.stage
    content_changed = "content" in data and data["content"] != (story.content or {})
    for key, value in data.items():
        setattr(story, key, value)
    if stage_changed or content_changed:
        # Revisable per stage WITHOUT destroying prior versions: append a
        # new immutable version row; the old rows stay readable forever.
        story.current_version = (story.current_version or 1) + 1
        db.add(m.StoryVersion(story_id=story.id, version=story.current_version,
                              stage=story.stage, content=story.content,
                              note=note or ("stage -> " + story.stage if stage_changed
                                            else "content revised")))
    story.updated_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(story)
    return _story_out(story)


@router.delete("/stories/{story_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_story(story_id: str, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    db.delete(story)
    db.commit()
    return None


@router.get("/stories/{story_id}/versions")
def list_story_versions(story_id: str, limit: int = Query(default=50, ge=1, le=100),
                        offset: int = Query(default=0, ge=0),
                        user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    q = db.query(m.StoryVersion).filter(m.StoryVersion.story_id == story.id)
    total = q.count()
    rows = q.order_by(m.StoryVersion.version.asc()).offset(offset).limit(limit).all()
    return _page([{"id": str(v.id), "story_id": str(v.story_id), "version": v.version,
                   "stage": v.stage, "content": v.content or {}, "note": v.note,
                   "created_at": v.created_at.isoformat() if v.created_at else None}
                  for v in rows], total, limit, offset)


# ------------------------------------------------------- story characters
@router.post("/stories/{story_id}/characters", status_code=status.HTTP_201_CREATED)
def link_story_character(story_id: str, payload: StoryCharacterIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Cast a character into a story. Likeness use (§10.2/§41.3): the
    caster must hold active, unrevoked likeness consent — revoked
    consent blocks the link. The character must be the user's own, or
    a public roster character (shared catalog, owner-seeded)."""
    plans.require_feature(db, user, "story_studio")
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    consent.require_active_consent(db, user, "likeness")
    try:
        cid = as_uuid(payload.character_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Character not found")
    char = db.query(m.Character).filter(m.Character.id == cid).first()
    if char is None:
        raise HTTPException(status_code=404, detail="Character not found")
    is_own = char.user_id == user.id
    appearance = char.appearance or {}
    is_roster = bool(appearance.get("roster_id")) and char.is_public
    if not (is_own or is_roster):
        raise HTTPException(status_code=404, detail="Character not found")
    existing = db.query(m.StoryCharacter).filter(
        m.StoryCharacter.story_id == story.id,
        m.StoryCharacter.character_id == char.id).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="Character is already cast in this story")
    credits.precheck(db, user, "story_link")
    link = m.StoryCharacter(story_id=story.id, character_id=char.id,
                            role_in_story=payload.role_in_story)
    db.add(link)
    db.flush()
    credits.spend(db, user, "story_link")
    db.refresh(link)
    return {"id": str(link.id), "story_id": str(link.story_id),
            "character_id": str(link.character_id),
            "character_name": char.name, "role_in_story": link.role_in_story,
            "consent": "likeness consent verified (active, unrevoked)"}


@router.get("/stories/{story_id}/characters")
def list_story_characters(story_id: str, user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    rows = (db.query(m.StoryCharacter, m.Character)
            .join(m.Character, m.Character.id == m.StoryCharacter.character_id)
            .filter(m.StoryCharacter.story_id == story.id)
            .order_by(m.StoryCharacter.created_at).all())
    return [{"id": str(link.id), "character_id": str(char.id), "character_name": char.name,
             "role": char.role, "role_in_story": link.role_in_story}
            for link, char in rows]


@router.delete("/stories/{story_id}/characters/{character_id}",
               status_code=status.HTTP_204_NO_CONTENT)
def unlink_story_character(story_id: str, character_id: str,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    try:
        cid = as_uuid(character_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Character link not found")
    link = db.query(m.StoryCharacter).filter(
        m.StoryCharacter.story_id == story.id,
        m.StoryCharacter.character_id == cid).first()
    if link is None:
        raise HTTPException(status_code=404, detail="Character link not found")
    db.delete(link)
    db.commit()
    return None


# -------------------------------------------------------- story locations
@router.post("/stories/{story_id}/locations", status_code=status.HTTP_201_CREATED)
def add_story_location(story_id: str, payload: StoryLocationIn,
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    plans.require_feature(db, user, "story_studio")
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    world_id = None
    if payload.world_id:
        world = _get_or_404(db, m.World, payload.world_id, user, "World")
        world_id = world.id
    existing = db.query(m.StoryLocation).filter(
        m.StoryLocation.story_id == story.id,
        m.StoryLocation.name == payload.name).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail=f"Location '{payload.name}' already exists in this story")
    credits.precheck(db, user, "story_link")
    loc = m.StoryLocation(story_id=story.id, world_id=world_id, name=payload.name,
                          description=payload.description)
    db.add(loc)
    db.flush()
    credits.spend(db, user, "story_link")
    db.refresh(loc)
    return {"id": str(loc.id), "story_id": str(loc.story_id),
            "world_id": str(loc.world_id) if loc.world_id else None,
            "name": loc.name, "description": loc.description}


@router.get("/stories/{story_id}/locations")
def list_story_locations(story_id: str, user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    rows = (db.query(m.StoryLocation).filter(m.StoryLocation.story_id == story.id)
            .order_by(m.StoryLocation.created_at).all())
    return [{"id": str(r.id), "world_id": str(r.world_id) if r.world_id else None,
             "name": r.name, "description": r.description} for r in rows]


@router.delete("/stories/{story_id}/locations/{location_id}",
               status_code=status.HTTP_204_NO_CONTENT)
def delete_story_location(story_id: str, location_id: str,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    try:
        lid = as_uuid(location_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Location not found")
    loc = db.query(m.StoryLocation).filter(
        m.StoryLocation.story_id == story.id, m.StoryLocation.id == lid).first()
    if loc is None:
        raise HTTPException(status_code=404, detail="Location not found")
    db.delete(loc)
    db.commit()
    return None


# ----------------------------------------------------------------- episodes
@router.post("/stories/{story_id}/episodes", status_code=status.HTTP_201_CREATED)
def create_episode(story_id: str, payload: EpisodeIn, user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    plans.require_feature(db, user, "story_studio")
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    if payload.status not in EPISODE_STATUSES:
        raise HTTPException(status_code=422, detail=f"status must be one of {EPISODE_STATUSES}")
    number = payload.number or _next_number(db, m.Episode, m.Episode.story_id, story.id)
    if db.query(m.Episode).filter(m.Episode.story_id == story.id,
                                  m.Episode.number == number).first() is not None:
        raise HTTPException(status_code=409, detail=f"Episode number {number} already exists")
    credits.precheck(db, user, "episode_create")
    ep = m.Episode(story_id=story.id, user_id=user.id, number=number, title=payload.title,
                   synopsis=payload.synopsis, status=payload.status,
                   duration_minutes=payload.duration_minutes or 15,
                   pacing=payload.pacing or dict(DEFAULT_PACING))
    db.add(ep)
    db.flush()
    credits.spend(db, user, "episode_create")
    db.refresh(ep)
    return _episode_out(ep)


@router.get("/stories/{story_id}/episodes")
def list_episodes(story_id: str, limit: int = Query(default=20, ge=1, le=100),
                  offset: int = Query(default=0, ge=0),
                  user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    story = _get_or_404(db, m.Story, story_id, user, "Story")
    q = db.query(m.Episode).filter(m.Episode.story_id == story.id)
    total = q.count()
    rows = q.order_by(m.Episode.number.asc()).offset(offset).limit(limit).all()
    return _page([_episode_out(e) for e in rows], total, limit, offset)


@router.get("/episodes/{episode_id}")
def get_episode(episode_id: str, user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    return _episode_out(_get_or_404(db, m.Episode, episode_id, user, "Episode"))


@router.patch("/episodes/{episode_id}")
def update_episode(episode_id: str, payload: EpisodePatch,
                   user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "story_studio")
    ep = _get_or_404(db, m.Episode, episode_id, user, "Episode")
    data = payload.model_dump(exclude_unset=True)
    if "status" in data and data["status"] not in EPISODE_STATUSES:
        raise HTTPException(status_code=422, detail=f"status must be one of {EPISODE_STATUSES}")
    if "number" in data and data["number"] != ep.number:
        clash = db.query(m.Episode).filter(
            m.Episode.story_id == ep.story_id, m.Episode.number == data["number"],
            m.Episode.id != ep.id).first()
        if clash is not None:
            raise HTTPException(status_code=409, detail=f"Episode number {data['number']} already exists")
    for key, value in data.items():
        setattr(ep, key, value)
    ep.updated_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(ep)
    return _episode_out(ep)


@router.delete("/episodes/{episode_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_episode(episode_id: str, user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    ep = _get_or_404(db, m.Episode, episode_id, user, "Episode")
    db.delete(ep)
    db.commit()
    return None


# ------------------------------------------------------------------- scenes
@router.post("/episodes/{episode_id}/scenes", status_code=status.HTTP_201_CREATED)
def create_scene(episode_id: str, payload: SceneIn, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    plans.require_feature(db, user, "story_studio")
    ep = _get_or_404(db, m.Episode, episode_id, user, "Episode")
    if payload.status not in SCENE_STATUSES:
        raise HTTPException(status_code=422, detail=f"status must be one of {SCENE_STATUSES}")
    number = payload.number or _next_number(db, m.Scene, m.Scene.episode_id, ep.id)
    if db.query(m.Scene).filter(m.Scene.episode_id == ep.id,
                                m.Scene.number == number).first() is not None:
        raise HTTPException(status_code=409, detail=f"Scene number {number} already exists")
    credits.precheck(db, user, "scene_create")
    scene = m.Scene(episode_id=ep.id, user_id=user.id, number=number, title=payload.title,
                    description=payload.description, script_text=payload.script_text,
                    status=payload.status)
    db.add(scene)
    db.flush()
    credits.spend(db, user, "scene_create")
    db.refresh(scene)
    return _scene_out(scene)


@router.get("/episodes/{episode_id}/scenes")
def list_scenes(episode_id: str, limit: int = Query(default=20, ge=1, le=100),
                offset: int = Query(default=0, ge=0),
                user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    ep = _get_or_404(db, m.Episode, episode_id, user, "Episode")
    q = db.query(m.Scene).filter(m.Scene.episode_id == ep.id)
    total = q.count()
    rows = q.order_by(m.Scene.number.asc()).offset(offset).limit(limit).all()
    return _page([_scene_out(s) for s in rows], total, limit, offset)


@router.get("/scenes/{scene_id}")
def get_scene(scene_id: str, user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    return _scene_out(_get_or_404(db, m.Scene, scene_id, user, "Scene"))


@router.patch("/scenes/{scene_id}")
def update_scene(scene_id: str, payload: ScenePatch, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    plans.require_feature(db, user, "story_studio")
    scene = _get_or_404(db, m.Scene, scene_id, user, "Scene")
    data = payload.model_dump(exclude_unset=True)
    if "status" in data and data["status"] not in SCENE_STATUSES:
        raise HTTPException(status_code=422, detail=f"status must be one of {SCENE_STATUSES}")
    if "number" in data and data["number"] != scene.number:
        clash = db.query(m.Scene).filter(
            m.Scene.episode_id == scene.episode_id, m.Scene.number == data["number"],
            m.Scene.id != scene.id).first()
        if clash is not None:
            raise HTTPException(status_code=409, detail=f"Scene number {data['number']} already exists")
    for key, value in data.items():
        setattr(scene, key, value)
    scene.updated_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(scene)
    return _scene_out(scene)


@router.delete("/scenes/{scene_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scene(scene_id: str, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    scene = _get_or_404(db, m.Scene, scene_id, user, "Scene")
    db.delete(scene)
    db.commit()
    return None
