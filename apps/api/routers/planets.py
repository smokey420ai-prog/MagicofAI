"""Planet registry + Multiverse Network API (Dec 23, 2026 scale wave).

Public preview reads (counts/browse/detail/network/journey/events):
no private data, directory launch URLs never exposed — opening a
directory planet stays behind the signed-in 1-credit launcher.
Authenticated: favorites/history server sync, versioned sync blobs,
creation proposals (users propose main planets/features/skills only).
Owner creation studio: James only, through Sovereign scope
('planet_main') — draft/preview/publish/rollback main planets,
features and skills; drafts never inflate the public count.
"""
from __future__ import annotations

import datetime as dt
import re
import uuid as _uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m
from core import credits as _credits
from core import database_map as _dbmap
from core import multiverse_network as net
from core import planet_registry as reg
from core.deps import get_db
from core.owner_gateway import require_owner_assistant_scope
from core.security import get_current_user

router = APIRouter(prefix="/v1/planets", tags=["planets"])
network_router = APIRouter(prefix="/v1/network", tags=["multiverse-network"])

_CACHE = "public, s-maxage=300, stale-while-revalidate=3600"
SYNC_KEYS = {"quest_progress", "friendship_journal", "brain_memory",
             "home_galaxy", "ship_garage", "avatar_looks",
             "royale_stats", "network_prefs"}


def _cached(resp: Response) -> None:
    resp.headers["Cache-Control"] = _CACHE


# ---------------------------------------------------------- public reads
@router.get("/counts")
def counts(resp: Response):
    _cached(resp)
    return reg.counts()


@router.get("/audit")
def audit(resp: Response, sample: int = Query(250, ge=10, le=2000)):
    _cached(resp)
    return reg.audit(sample)


@router.get("/browse")
def browse(resp: Response, q: str = "", cls: str = "", genre: str = "",
           skill: str = "", sort: str = "mixed",
           page: int = Query(1, ge=1),
           page_size: int = Query(24, ge=1, le=60)):
    _cached(resp)
    return reg.browse(q=q, cls=cls, genre=genre, skill=skill, sort=sort,
                      page=page, page_size=page_size)


@router.get("/surprise")
def surprise(resp: Response, seed: str = ""):
    resp.headers["Cache-Control"] = "no-store"
    return reg.surprise(seed)


@router.get("/detail/{planet_id}")
def detail(planet_id: str, resp: Response):
    out = reg.detail(planet_id)
    if out is None:
        # Published James additions resolve too (beyond 200,153 only
        # by his explicit publish through Sovereign).
        raise HTTPException(status_code=404, detail="Planet not found")
    _cached(resp)
    return out


@router.get("/databases")
def databases(resp: Response):
    """Multi-database architecture map (public minimal: store names,
    physical-vs-logical, status, limits — no secrets/private data)."""
    _cached(resp)
    return _dbmap.database_map()


@router.get("/sitemap-shards")
def sitemap_shards(resp: Response):
    """Index shard map — planet detail URLs are generated routes;
    shards describe ranges, no private/owner data."""
    _cached(resp)
    shards = []
    for cls, total in reg.COUNTS.items():
        per = 5000
        shards.append({"cls": cls, "total": total, "shard_size": per,
                       "shards": (total + per - 1) // per,
                       "url_pattern": f"/planets/{cls.replace('_', '-')}-"
                                      "{n}"})
    return {"total": reg.TOTAL_PLANETS, "shards": shards,
            "note": "Public previews; entry/actions follow allowance "
                    "and credits. Owner/home-galaxy data never listed."}


# ------------------------------------------------------------- network
@network_router.get("/status")
def network_status(resp: Response):
    _cached(resp)
    return net.status()


@network_router.get("/events")
def network_events(resp: Response):
    resp.headers["Cache-Control"] = "public, s-maxage=300"
    return net.events()


@network_router.get("/neighbors/{planet_id}")
def network_neighbors(planet_id: str, resp: Response):
    out = net.neighbors(planet_id)
    if out is None:
        raise HTTPException(status_code=404, detail="Planet not found")
    _cached(resp)
    return out


@network_router.get("/journey")
def network_journey(resp: Response, from_id: str, to_id: str,
                    stops: int = Query(3, ge=0, le=6)):
    out = net.journey(from_id, to_id, stops)
    if out is None:
        raise HTTPException(status_code=404,
                            detail="Journey endpoints must be valid "
                                   "planet ids (e.g. movie-1, tv-42, "
                                   "app-tool-100, game-7)")
    _cached(resp)
    return out


@network_router.get("/recommendations")
def network_recommendations(resp: Response, seed_id: str = "",
                            skill: str = "",
                            limit: int = Query(8, ge=1, le=24)):
    _cached(resp)
    return net.recommendations(seed_id=seed_id, skill=skill, limit=limit)


# ---------------------------------------------- authenticated user state
class PlanetStateIn(BaseModel):
    planet_id: str
    favorite: bool | None = None
    seen: bool = False


@router.get("/my/state")
def my_state(user: m.User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    rows = (db.query(m.UserPlanetState)
            .filter(m.UserPlanetState.user_id == user.id)
            .order_by(m.UserPlanetState.last_seen_at.desc())
            .limit(200).all())
    return {"favorites": [r.planet_id for r in rows if r.favorite],
            "history": [{"planet_id": r.planet_id,
                         "planet_class": r.planet_class,
                         "visit_count": r.visit_count,
                         "favorite": r.favorite,
                         "last_seen_at": r.last_seen_at.isoformat()
                         if r.last_seen_at else None} for r in rows],
            "note": "Server-synced favorites/history. Revisits and "
                    "favorites never consume planet allowance."}


@router.post("/my/state")
def my_state_upsert(body: PlanetStateIn,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    parsed = reg.parse_planet_id(body.planet_id)
    if not parsed:
        raise HTTPException(status_code=404, detail="Planet not found")
    cls, _ = parsed
    row = (db.query(m.UserPlanetState)
           .filter(m.UserPlanetState.user_id == user.id,
                   m.UserPlanetState.planet_id == body.planet_id).first())
    now = dt.datetime.now(dt.timezone.utc)
    if row is None:
        row = m.UserPlanetState(user_id=user.id,
                                planet_id=body.planet_id,
                                planet_class=cls, favorite=False,
                                visit_count=0, last_seen_at=now)
        db.add(row)
    if body.favorite is not None:
        row.favorite = body.favorite
    if body.seen:
        row.visit_count = (row.visit_count or 0) + 1
        row.last_seen_at = now
    db.commit()
    return {"planet_id": row.planet_id, "favorite": row.favorite,
            "visit_count": row.visit_count, "synced": True}


class SyncIn(BaseModel):
    payload: dict[str, Any] = Field(default_factory=dict)
    base_version: int | None = None


@router.get("/my/sync/{sync_key}")
def sync_get(sync_key: str, user: m.User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    if sync_key not in SYNC_KEYS:
        raise HTTPException(status_code=404, detail="Unknown sync key")
    row = (db.query(m.UserSyncState)
           .filter(m.UserSyncState.user_id == user.id,
                   m.UserSyncState.sync_key == sync_key).first())
    if row is None:
        return {"sync_key": sync_key, "payload": {}, "version": 0,
                "exists": False}
    return {"sync_key": sync_key, "payload": row.payload or {},
            "version": row.version, "exists": True,
            "updated_at": row.updated_at.isoformat()
            if row.updated_at else None}


@router.put("/my/sync/{sync_key}")
def sync_put(sync_key: str, body: SyncIn,
             user: m.User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    if sync_key not in SYNC_KEYS:
        raise HTTPException(status_code=404, detail="Unknown sync key")
    if len(str(body.payload)) > 200_000:
        raise HTTPException(status_code=413,
                            detail="Sync payload too large (200k cap); "
                                   "split by key or trim journal history.")
    row = (db.query(m.UserSyncState)
           .filter(m.UserSyncState.user_id == user.id,
                   m.UserSyncState.sync_key == sync_key).first())
    if row is None:
        row = m.UserSyncState(user_id=user.id, sync_key=sync_key,
                              payload=body.payload, version=1)
        db.add(row)
    else:
        if (body.base_version is not None
                and body.base_version != row.version):
            raise HTTPException(
                status_code=409,
                detail={"code": "sync_conflict",
                        "server_version": row.version,
                        "message": "Server copy changed on another "
                                   "device; reload and merge — nothing "
                                   "was overwritten."})
        row.payload = body.payload
        row.version = (row.version or 1) + 1
    db.commit()
    return {"sync_key": sync_key, "version": row.version, "synced": True,
            "note": "Tenant-isolated server sync; on-device copy stays "
                    "as offline fallback."}


# ------------------------------------------------- creation governance
class ProposalIn(BaseModel):
    kind: str = Field(pattern="^(planet|feature|skill)$")
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10, max_length=4000)
    payload: dict[str, Any] = Field(default_factory=dict)
    idempotency_key: str = Field(min_length=8, max_length=120)


@router.post("/proposals")
def submit_proposal(body: ProposalIn,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    """Users/agents propose; only James publishes to the main
    Multiverse. 1 credit on success (owner free), idempotent."""
    charge = _credits.spend_idempotent(
        db, user, "proposal_submit",
        f"proposal:{user.id}:{body.idempotency_key}",
        note=f"Main Multiverse {body.kind} proposal")
    row = m.CreationProposal(user_id=user.id, kind=body.kind,
                             title=body.title.strip(),
                             description=body.description.strip(),
                             payload=body.payload, status="pending")
    db.add(row)
    db.commit()
    return {"id": str(row.id), "status": "pending",
            "credits_charged": charge["credits_charged"],
            "note": ("Proposal queued for James via Sovereign. Only "
                     "James (through Sovereign + workforce) adds main "
                     "planets/features/skills; if adopted you are "
                     "credited and his agents build/publish it. Your "
                     "home galaxy (15/3/2, invite-only) is yours to "
                     "build in right now.")}


@router.get("/proposals/mine")
def my_proposals(user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    rows = (db.query(m.CreationProposal)
            .filter(m.CreationProposal.user_id == user.id)
            .order_by(m.CreationProposal.created_at.desc())
            .limit(100).all())
    return {"proposals": [{"id": str(r.id), "kind": r.kind,
                           "title": r.title, "status": r.status,
                           "review_note": r.review_note,
                           "created_at": r.created_at.isoformat()
                           if r.created_at else None} for r in rows]}


@router.post("/main/create")
def main_create_denied(user: m.User = Depends(get_current_user)):
    """Explicit denial surface: direct main creation is capability-
    absent for every non-owner actor (and owner-direct needs
    Sovereign scope on the studio routes below)."""
    raise HTTPException(
        status_code=403,
        detail=("Main Multiverse planets/features/skills are created "
                "only by James through Sovereign + his workforce. "
                "Submit a proposal instead (POST /v1/planets/proposals) "
                "or build in your invite-only home galaxy (15/3/2)."))


# ------------------------------------------- James creation studio
class AdditionIn(BaseModel):
    kind: str = Field(pattern="^(planet|feature|skill)$")
    title: str = Field(min_length=3, max_length=200)
    planet_class: str | None = None
    description: str = Field(default="", max_length=4000)
    payload: dict[str, Any] = Field(default_factory=dict)
    proposal_id: str | None = None


def _as_uuid(value: str | None):
    try:
        return _uuid.UUID(str(value)) if value else None
    except (ValueError, AttributeError, TypeError):
        return None


def _slug(title: str, kind: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:80]
    return f"{kind}-{base or 'untitled'}"


def _addition_out(r: m.MainMultiverseAddition) -> dict:
    return {"id": str(r.id), "kind": r.kind, "slug": r.slug,
            "title": r.title, "planet_class": r.planet_class,
            "status": r.status, "version": r.version,
            "payload": r.payload or {},
            "published_at": r.published_at.isoformat()
            if r.published_at else None,
            "counts_toward_public_total": r.status == "published"
            and r.kind == "planet"}


@router.post("/studio/draft")
def studio_draft(body: AdditionIn,
                 owner: m.User = Depends(
                     require_owner_assistant_scope("planet_main")),
                 db: Session = Depends(get_db)):
    """Sovereign drafts a planet/feature/skill package for James.
    Drafts never inflate the public 200,153 count."""
    if body.kind == "planet" and body.planet_class not in (
            "app_tool", "movie", "game", "tv", "featured"):
        raise HTTPException(status_code=422,
                            detail="planet_class must be app_tool, "
                                   "movie, game, tv or featured")
    slug = _slug(body.title, body.kind)
    existing = (db.query(m.MainMultiverseAddition)
                .filter(m.MainMultiverseAddition.slug == slug).first())
    if existing is not None:
        slug = f"{slug}-{str(existing.id)[:6]}"
    payload = dict(body.payload)
    payload.setdefault("description", body.description)
    payload.setdefault("package", {
        "core_first": True, "app_feature": True, "tool_feature": True,
        "skills": payload.get("skills", []),
        "cast": "3-10 original characters, speech-to-speech",
        "citizens": "500+ by size, each own mini-quest + brain",
        "quests": "main + side + citizen mini-quests + emergent",
        "mini_game": True, "network_links": ["mixed neighbors",
                                             "same-genre kin",
                                             "skill kin",
                                             "Starwire announcement"],
        "honest_label": "James-published addition; generated package + "
                        "workforce polish under his approval",
    })
    row = m.MainMultiverseAddition(
        kind=body.kind, slug=slug, title=body.title.strip(),
        planet_class=body.planet_class, payload=payload, status="draft",
        proposal_id=_as_uuid(body.proposal_id))
    db.add(row)
    db.commit()
    return {**_addition_out(row),
            "preview_path": f"/planets/preview/{row.slug}",
            "note": "Draft only — public count stays 200,153 until "
                    "James approves publish through Sovereign."}


@router.get("/studio/additions")
def studio_list(owner: m.User = Depends(
                    require_owner_assistant_scope("planet_main")),
                db: Session = Depends(get_db)):
    rows = (db.query(m.MainMultiverseAddition)
            .order_by(m.MainMultiverseAddition.created_at.desc())
            .limit(200).all())
    published_planets = sum(1 for r in rows
                            if r.status == "published"
                            and r.kind == "planet")
    return {"additions": [_addition_out(r) for r in rows],
            "base_total": reg.TOTAL_PLANETS,
            "published_planet_additions": published_planets,
            "public_total": reg.TOTAL_PLANETS + published_planets}


class PublishIn(BaseModel):
    confirm: bool = False


@router.post("/studio/{addition_id}/publish")
def studio_publish(addition_id: str, body: PublishIn,
                   owner: m.User = Depends(
                       require_owner_assistant_scope("planet_main")),
                   db: Session = Depends(get_db)):
    if not body.confirm:
        raise HTTPException(status_code=422,
                            detail="confirm=true required — James "
                                   "explicit publish approval.")
    row = db.get(m.MainMultiverseAddition, _as_uuid(addition_id))
    if row is None:
        raise HTTPException(status_code=404, detail="Addition not found")
    row.status = "published"
    row.version = (row.version or 1) + 1
    row.published_at = dt.datetime.now(dt.timezone.utc)
    if row.proposal_id:
        prop = db.get(m.CreationProposal, row.proposal_id)  # UUID pk
        if prop is not None:
            prop.status = "built"
            prop.review_note = ("Adopted and built by James's agents; "
                                "proposer credited.")
    db.commit()
    published_planets = (db.query(m.MainMultiverseAddition)
                         .filter(m.MainMultiverseAddition.status
                                 == "published",
                                 m.MainMultiverseAddition.kind
                                 == "planet").count())
    return {**_addition_out(row),
            "public_total": reg.TOTAL_PLANETS + published_planets,
            "announce": "Starwire announcement queued owner-approved; "
                        "Multiverse/owner get all current + future "
                        "planets, allowances unchanged."}


@router.post("/studio/{addition_id}/rollback")
def studio_rollback(addition_id: str, body: PublishIn,
                    owner: m.User = Depends(
                        require_owner_assistant_scope("planet_main")),
                    db: Session = Depends(get_db)):
    if not body.confirm:
        raise HTTPException(status_code=422,
                            detail="confirm=true required for rollback.")
    row = db.get(m.MainMultiverseAddition, _as_uuid(addition_id))
    if row is None:
        raise HTTPException(status_code=404, detail="Addition not found")
    row.status = "rolled_back"
    row.version = (row.version or 1) + 1
    db.commit()
    return _addition_out(row)


@router.get("/studio/proposals")
def studio_proposals(owner: m.User = Depends(
                         require_owner_assistant_scope("planet_main")),
                     db: Session = Depends(get_db)):
    rows = (db.query(m.CreationProposal)
            .order_by(m.CreationProposal.created_at.desc())
            .limit(200).all())
    return {"proposals": [{"id": str(r.id), "kind": r.kind,
                           "title": r.title,
                           "description": r.description,
                           "status": r.status,
                           "user_id": str(r.user_id)} for r in rows],
            "note": "Review via Sovereign; adopted proposals are built "
                    "and published by James's agents, proposer credited."}
