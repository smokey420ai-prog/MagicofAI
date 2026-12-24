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
from core import registry_additions as additions
from core.social_safety import hidden_author_ids, is_blocked_either
from core.deps import get_db
from core.owner_gateway import require_owner_assistant_scope
from core.security import get_current_user

router = APIRouter(prefix="/v1/planets", tags=["planets"])
network_router = APIRouter(prefix="/v1/network", tags=["multiverse-network"])

_CACHE = "public, s-maxage=300, stale-while-revalidate=3600"
_FRESH_CACHE = "public, s-maxage=30, stale-while-revalidate=120"
SYNC_KEYS = {"quest_progress", "friendship_journal", "brain_memory",
             "home_galaxy", "ship_garage", "avatar_looks",
             "royale_stats", "network_prefs", "settings",
             "starquest_save", "open_universe", "companion_world",
             "studio_projects", "search_collections"}


def _cached(resp: Response) -> None:
    resp.headers["Cache-Control"] = _CACHE


# ---------------------------------------------------------- public reads
@router.get("/counts")
def counts(resp: Response, db: Session = Depends(get_db)):
    resp.headers["Cache-Control"] = _FRESH_CACHE
    return additions.dynamic_counts(db)


@router.get("/audit")
def audit(resp: Response, sample: int = Query(250, ge=10, le=2000),
          db: Session = Depends(get_db)):
    _cached(resp)
    return additions.audit(db, sample)


@router.get("/browse")
def browse(resp: Response, q: str = "", cls: str = "", genre: str = "",
           skill: str = "", sort: str = "mixed",
           page: int = Query(1, ge=1),
           page_size: int = Query(24, ge=1, le=60),
           db: Session = Depends(get_db)):
    _cached(resp)
    return additions.browse(db, q=q, cls=cls, genre=genre, skill=skill,
                            sort=sort, page=page, page_size=page_size)


@router.get("/surprise")
def surprise(resp: Response, seed: str = "",
             db: Session = Depends(get_db)):
    resp.headers["Cache-Control"] = "no-store"
    return additions.surprise(db, seed)


@router.get("/detail/{planet_id}")
def detail(planet_id: str, resp: Response,
           db: Session = Depends(get_db)):
    out = additions.detail(db, planet_id)
    if out is None:
        raise HTTPException(status_code=404, detail="Planet not found")
    _cached(resp)
    return out


@router.get("/databases")
def databases(resp: Response, db: Session = Depends(get_db)):
    """Multi-database architecture map (public minimal: store names,
    physical-vs-logical, status, limits — no secrets/private data)."""
    _cached(resp)
    out = _dbmap.database_map()
    counts = additions.dynamic_counts(db)
    out["registry"] = {
        "base_total": counts["base_total"],
        "public_total": counts["public_total"],
        "by_class": counts["by_class"],
        "james_published_additions": counts["james_published_additions"],
        "presence": "live heartbeat (45s TTL) + moderated planet/party/guild chat; ghost AI-citizen fallback labelled when no other real explorers are present",
    }
    return out


@router.get("/taxonomy")
def taxonomy(resp: Response, db: Session = Depends(get_db)):
    """66 base skills + James-published skills/features only."""
    _cached(resp)
    return additions.taxonomy(db)


@router.get("/starwire-additions")
def starwire_additions(resp: Response, db: Session = Depends(get_db)):
    """Published James planets/features/skills for Starwire screens."""
    resp.headers["Cache-Control"] = _FRESH_CACHE
    items = additions.starwire_additions(db)
    return {"items": items, "total": len(items),
            "note": "Only James-published additions; drafts/proposals/private home galaxies never appear."}


@router.get("/sitemap-shards")
def sitemap_shards(resp: Response, db: Session = Depends(get_db)):
    """Dynamic sitemap shard map including James-published planets."""
    _cached(resp)
    return additions.sitemap_shards(db)


@router.get("/sitemap.xml")
def sitemap_index(db: Session = Depends(get_db)):
    return Response(content=additions.sitemap_index_xml(db),
                    media_type="application/xml",
                    headers={"Cache-Control": _CACHE})


@router.get("/sitemap/{shard_id}.xml")
def sitemap_shard(shard_id: str, db: Session = Depends(get_db)):
    xml = additions.sitemap_shard_xml(db, shard_id)
    if xml is None:
        raise HTTPException(status_code=404, detail="Sitemap shard not found")
    return Response(content=xml, media_type="application/xml",
                    headers={"Cache-Control": _CACHE})


# ------------------------------------------------------------- network
@network_router.get("/status")
def network_status(resp: Response, db: Session = Depends(get_db)):
    _cached(resp)
    return net.status(db)


@network_router.get("/events")
def network_events(resp: Response, db: Session = Depends(get_db)):
    resp.headers["Cache-Control"] = "public, s-maxage=300"
    return net.events(db)


@network_router.get("/neighbors/{planet_id}")
def network_neighbors(planet_id: str, resp: Response,
                      db: Session = Depends(get_db)):
    out = net.neighbors(planet_id, db=db)
    if out is None:
        raise HTTPException(status_code=404, detail="Planet not found")
    _cached(resp)
    return out


@network_router.get("/journey")
def network_journey(resp: Response, from_id: str, to_id: str,
                    stops: int = Query(3, ge=0, le=6),
                    db: Session = Depends(get_db)):
    out = net.journey(from_id, to_id, stops, db=db)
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
                            limit: int = Query(8, ge=1, le=24),
                            db: Session = Depends(get_db)):
    _cached(resp)
    return net.recommendations(seed_id=seed_id, skill=skill, limit=limit,
                               db=db)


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
    summary = additions.resolve_summary(db, body.planet_id)
    if not summary:
        raise HTTPException(status_code=404, detail="Planet not found")
    cls = parsed[0] if parsed else summary["cls"]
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


@router.get("/my/sync-export")
def sync_export(user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    rows = (db.query(m.UserSyncState)
            .filter(m.UserSyncState.user_id == user.id).all())
    return {"exported_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "sync": {r.sync_key: {"payload": r.payload or {},
                                  "version": r.version,
                                  "updated_at": r.updated_at.isoformat()
                                  if r.updated_at else None}
                     for r in rows},
            "note": "Your synced Multiverse state only; no other user data."}


@router.delete("/my/sync/{sync_key}")
def sync_delete(sync_key: str, user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    if sync_key not in SYNC_KEYS:
        raise HTTPException(status_code=404, detail="Unknown sync key")
    row = (db.query(m.UserSyncState)
           .filter(m.UserSyncState.user_id == user.id,
                   m.UserSyncState.sync_key == sync_key).first())
    if row is not None:
        db.delete(row)
        db.commit()
    return {"sync_key": sync_key, "deleted": row is not None,
            "note": "Server copy deleted; on-device fallback remains yours to clear."}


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
    counts = additions.dynamic_counts(db)
    return {"additions": [_addition_out(r) for r in rows],
            "base_total": reg.TOTAL_PLANETS,
            "published_planet_additions":
                counts["james_published_additions"]["planets"],
            "published_feature_additions":
                counts["james_published_additions"]["features"],
            "published_skill_additions":
                counts["james_published_additions"]["skills"],
            "skills_total": counts["skills_total"],
            "public_total": counts["total"]}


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
    additions.invalidate_counts_cache()
    counts = additions.dynamic_counts(db)
    return {**_addition_out(row),
            "public_total": counts["total"],
            "skills_total": counts["skills_total"],
            "detail_path": (f"/planets/james-{row.slug}"
                            if row.kind == "planet" else "/network"),
            "announce": "Published into registry/search/detail/network/"
                        "Starwire/sitemap; Multiverse/owner get all "
                        "current + future planets, allowances unchanged."}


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
    additions.invalidate_counts_cache()
    counts = additions.dynamic_counts(db)
    return {**_addition_out(row), "public_total": counts["total"],
            "skills_total": counts["skills_total"],
            "note": "Rolled back from registry/search/detail/network/Starwire/sitemap."}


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



# ------------------------------------------- live presence + planet chat
PRESENCE_TTL_SECONDS = 45
PRESENCE_CAPACITY = 50
PRESENCE_SHARDS = 20
_EMOTES = {"", "👋", "⭐", "🚀", "🎉", "💜", "🪐", "🎵", "🛡️"}
_CHAT_BLOCK_PATTERNS = [
    re.compile(r"\b(?:kill yourself|kys)\b", re.I),
    re.compile(r"\b(?:send|share).{0,24}\b(?:password|passkey|api key|credit card)\b", re.I),
    re.compile(r"https?://[^\s]+", re.I),
    re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b"),
    re.compile(r"\b(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}\b"),
]


class PresenceIn(BaseModel):
    display_name: str = Field(default="", max_length=120)
    avatar_label: str = Field(default="👤 Explorer", max_length=120)
    status_text: str = Field(default="Exploring", max_length=160)
    emote: str = Field(default="", max_length=40)
    party_code: str = Field(default="", max_length=40)
    guild_name: str = Field(default="", max_length=80)
    visible: bool = True
    voice_opt_in: bool = False


class PlanetChatIn(BaseModel):
    channel: str = Field(default="proximity",
                         pattern="^(proximity|party|guild)$")
    body: str = Field(min_length=1, max_length=500)
    emote: str = Field(default="", max_length=40)
    party_code: str = Field(default="", max_length=40)
    guild_name: str = Field(default="", max_length=80)
    visible: bool = True  # appear-offline choice if chat creates presence


class PresenceReportIn(BaseModel):
    message_id: str | None = None
    reported_user_id: str | None = None
    reason: str = Field(min_length=3, max_length=1000)


def _presence_now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _clean_label(value: str, fallback: str, limit: int) -> str:
    cleaned = re.sub(r"\s+", " ", (value or "")).strip()[:limit]
    return cleaned or fallback


def _clean_code(value: str, limit: int = 40) -> str:
    return re.sub(r"[^A-Za-z0-9_-]+", "-", (value or "").strip())[:limit].strip("-")


def _require_planet(db: Session, planet_id: str) -> dict:
    summary = additions.resolve_summary(db, planet_id)
    if not summary:
        raise HTTPException(status_code=404, detail="Planet not found")
    return summary


def _active_presence(db: Session, planet_id: str):
    cutoff = _presence_now() - dt.timedelta(seconds=PRESENCE_TTL_SECONDS)
    return (db.query(m.PlanetPresence)
            .filter(m.PlanetPresence.planet_id == planet_id,
                    m.PlanetPresence.last_seen_at >= cutoff)
            .order_by(m.PlanetPresence.last_seen_at.desc()).all())


def _choose_instance(db: Session, planet_id: str,
                     existing: m.PlanetPresence | None) -> str:
    if existing is not None:
        return existing.instance_id
    active = _active_presence(db, planet_id)
    counts: dict[str, int] = {}
    for row in active:
        if row.visible:
            counts[row.instance_id] = counts.get(row.instance_id, 0) + 1
    for shard in range(1, PRESENCE_SHARDS + 1):
        instance = f"{planet_id}:instance-{shard}"
        if counts.get(instance, 0) < PRESENCE_CAPACITY:
            return instance
    # All named shards full: overflow instance keeps service honest
    # rather than pretending capacity is infinite.
    return f"{planet_id}:overflow-{len(active) // PRESENCE_CAPACITY + 1}"


def _presence_out(row: m.PlanetPresence, viewer_id,
                  viewer_party: str = "") -> dict:
    is_you = str(row.user_id) == str(viewer_id)
    # Party codes are join secrets: only you and current party members
    # may see yours; the rest of the instance just sees "in a party".
    party_visible = is_you or (viewer_party and row.party_code
                               and viewer_party.lower() == row.party_code.lower())
    return {
        "user_id": str(row.user_id),
        "display_name": row.display_name,
        "avatar_label": row.avatar_label,
        "status_text": row.status_text,
        "emote": row.emote,
        "party_code": row.party_code if party_visible else "",
        "in_party": bool(row.party_code),
        "guild_name": row.guild_name,
        "voice_opt_in": row.voice_opt_in,
        "is_you": is_you,
        "badge": "👤 real user",
        "last_seen_at": row.last_seen_at.isoformat()
        if row.last_seen_at else None,
    }


def _chat_scope(planet_id: str, instance_id: str, channel: str,
                party_code: str = "", guild_name: str = "") -> str:
    if channel == "party":
        code = _clean_code(party_code)
        if not code:
            raise HTTPException(status_code=422,
                                detail="Party code required for party chat")
        return f"party:{code.lower()}"
    if channel == "guild":
        guild = _clean_code(guild_name, 80)
        if not guild:
            raise HTTPException(status_code=422,
                                detail="Guild name required for guild chat")
        return f"guild:{guild.lower()}"
    return f"planet:{planet_id}:{instance_id}"


def _visible_chat(db: Session, viewer: m.User, scopes: list[str],
                  limit: int = 60) -> list[dict]:
    if not scopes:
        return []
    cutoff = _presence_now() - dt.timedelta(hours=6)
    rows = (db.query(m.PlanetChatMessage)
            .filter(m.PlanetChatMessage.scope.in_(scopes),
                    m.PlanetChatMessage.created_at >= cutoff)
            .order_by(m.PlanetChatMessage.created_at.desc())
            .limit(limit * 2).all())
    hidden = {str(x) for x in hidden_author_ids(db, viewer.id)}
    out = []
    for row in reversed(rows):
        if str(row.user_id) in hidden:
            continue
        out.append({
            "id": str(row.id), "user_id": str(row.user_id),
            "display_name": row.display_name, "channel": row.channel,
            "body": row.body, "emote": row.emote,
            "is_you": str(row.user_id) == str(viewer.id),
            "badge": "👤 real user",
            "created_at": row.created_at.isoformat()
            if row.created_at else None,
        })
    return out[-limit:]


def _presence_payload(db: Session, viewer: m.User, planet_id: str,
                      own: m.PlanetPresence | None) -> dict:
    active = _active_presence(db, planet_id)
    hidden = {str(x) for x in hidden_author_ids(db, viewer.id)}
    instance_id = own.instance_id if own else f"{planet_id}:instance-1"
    peers = [r for r in active
             if r.instance_id == instance_id and r.visible
             and str(r.user_id) not in hidden]
    scopes = [_chat_scope(planet_id, instance_id, "proximity")]
    if own and own.party_code:
        scopes.append(_chat_scope(planet_id, instance_id, "party",
                                  own.party_code))
    if own and own.guild_name:
        scopes.append(_chat_scope(planet_id, instance_id, "guild",
                                  guild_name=own.guild_name))
    return {
        "mode": "live_heartbeat",
        "planet_id": planet_id,
        "instance_id": instance_id,
        "capacity": PRESENCE_CAPACITY,
        "ttl_seconds": PRESENCE_TTL_SECONDS,
        "real_users_here": len(peers),
        "peers": [_presence_out(r, viewer.id,
                                own.party_code if own else "")
                  for r in peers],
        "you": _presence_out(own, viewer.id,
                             own.party_code if own else "") if own else None,
        "messages": _visible_chat(db, viewer, scopes),
        "ai_citizens": {
            "badge": "🤖 AI citizens",
            "note": ("Planet citizens are generated AI characters with "
                     "their own brains/quests; they are never counted "
                     "as real users."),
        },
        "ghost_fallback": {
            "active": len(peers) <= 1,
            "note": ("If no other real explorers are here, ghost/AI "
                     "citizen life remains clearly labelled — real "
                     "users are never faked."),
        },
        "safety": ("Personal block = mutual invisibility/silence only; "
                   "nobody is kicked or banned. Stranger voice off; "
                   "party voice opt-in only. Appear-offline hides you "
                   "from peers."),
        "chat_cost": ("Presence, proximity/party/guild text chat, emotes, "
                      "block and report are included safety/social "
                      "features; planet entry/actions/quests/travel "
                      "follow allowance + credits shown first."),
    }


@router.post("/presence/{planet_id}/heartbeat")
def presence_heartbeat(planet_id: str, body: PresenceIn,
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    planet_id = planet_id.strip().lower()
    _require_planet(db, planet_id)
    row = (db.query(m.PlanetPresence)
           .filter(m.PlanetPresence.user_id == user.id,
                   m.PlanetPresence.planet_id == planet_id).first())
    now = _presence_now()
    # Display name comes from the account, never the client payload,
    # so presence nameplates cannot impersonate another explorer.
    display = _clean_label(user.display_name or user.name
                           or user.username
                           or (user.email or "").split("@")[0]
                           or "Explorer", "Explorer", 120)
    if row is None:
        row = m.PlanetPresence(
            user_id=user.id, planet_id=planet_id,
            instance_id=_choose_instance(db, planet_id, None),
            display_name=display, last_seen_at=now)
        db.add(row)
    row.display_name = display
    row.avatar_label = _clean_label(body.avatar_label, "👤 Explorer", 120)
    row.status_text = _clean_label(body.status_text, "Exploring", 160)
    row.emote = body.emote if body.emote in _EMOTES else ""
    row.party_code = _clean_code(body.party_code)
    row.guild_name = _clean_label(body.guild_name, "", 80)
    row.visible = bool(body.visible)
    # Voice is party-only opt-in; no party code means voice stays off.
    row.voice_opt_in = bool(body.voice_opt_in and row.party_code)
    row.last_seen_at = now
    db.commit()
    db.refresh(row)
    return _presence_payload(db, user, planet_id, row)


@router.get("/presence/{planet_id}")
def presence_get(planet_id: str,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    planet_id = planet_id.strip().lower()
    _require_planet(db, planet_id)
    own = (db.query(m.PlanetPresence)
           .filter(m.PlanetPresence.user_id == user.id,
                   m.PlanetPresence.planet_id == planet_id).first())
    return _presence_payload(db, user, planet_id, own)


@router.post("/presence/{planet_id}/chat")
def presence_chat(planet_id: str, body: PlanetChatIn,
                  user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    planet_id = planet_id.strip().lower()
    _require_planet(db, planet_id)
    text = re.sub(r"\s+", " ", body.body).strip()
    if not text:
        raise HTTPException(status_code=422, detail="Message is empty")
    if any(p.search(text) for p in _CHAT_BLOCK_PATTERNS):
        raise HTTPException(
            status_code=422,
            detail=("Message blocked by safety filter: no links, emails, "
                    "phone numbers, passwords/keys, or self-harm "
                    "encouragement in planet chat. Nothing was sent."))
    if len(set(text.lower())) <= 2 and len(text) > 24:
        raise HTTPException(status_code=422,
                            detail="Message looks like spam; nothing was sent.")
    own = (db.query(m.PlanetPresence)
           .filter(m.PlanetPresence.user_id == user.id,
                   m.PlanetPresence.planet_id == planet_id).first())
    if own is None:
        own = m.PlanetPresence(
            user_id=user.id, planet_id=planet_id,
            instance_id=_choose_instance(db, planet_id, None),
            display_name=_clean_label(user.display_name or user.name
                                      or user.username
                                      or (user.email or "").split("@")[0]
                                      or "Explorer", "Explorer", 120),
            party_code=_clean_code(body.party_code),
            guild_name=_clean_label(body.guild_name, "", 80),
            visible=bool(body.visible),
            last_seen_at=_presence_now())
        db.add(own)
        db.flush()
    party_code = _clean_code(body.party_code) or own.party_code
    guild_name = _clean_label(body.guild_name, "", 80) or own.guild_name
    if body.channel == "party" and party_code != own.party_code:
        raise HTTPException(status_code=403,
                            detail="Join that party code in presence before party chat")
    if body.channel == "guild" and guild_name.lower() != own.guild_name.lower():
        raise HTTPException(status_code=403,
                            detail="Set that guild in presence before guild chat")
    scope = _chat_scope(planet_id, own.instance_id, body.channel,
                        party_code, guild_name)
    cutoff = _presence_now() - dt.timedelta(minutes=1)
    recent = (db.query(m.PlanetChatMessage)
              .filter(m.PlanetChatMessage.user_id == user.id,
                      m.PlanetChatMessage.created_at >= cutoff).count())
    if recent >= 12:
        raise HTTPException(status_code=429,
                            detail="Chat rate limit: wait a moment before sending more.")
    duplicate = (db.query(m.PlanetChatMessage)
                 .filter(m.PlanetChatMessage.user_id == user.id,
                         m.PlanetChatMessage.scope == scope,
                         m.PlanetChatMessage.body == text,
                         m.PlanetChatMessage.created_at
                         >= _presence_now() - dt.timedelta(seconds=30)).first())
    if duplicate is not None:
        raise HTTPException(status_code=409,
                            detail="Duplicate message blocked; nothing was sent twice.")
    own.last_seen_at = _presence_now()
    msg = m.PlanetChatMessage(
        user_id=user.id, planet_id=planet_id, scope=scope,
        channel=body.channel, display_name=own.display_name, body=text,
        emote=body.emote if body.emote in _EMOTES else "")
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return {"message": {
                "id": str(msg.id), "user_id": str(user.id),
                "display_name": msg.display_name, "channel": msg.channel,
                "body": msg.body, "emote": msg.emote, "is_you": True,
                "badge": "👤 real user",
                "created_at": msg.created_at.isoformat()
                if msg.created_at else None},
            "presence": _presence_payload(db, user, planet_id, own)}


@router.post("/presence/{planet_id}/leave")
def presence_leave(planet_id: str,
                   user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    planet_id = planet_id.strip().lower()
    row = (db.query(m.PlanetPresence)
           .filter(m.PlanetPresence.user_id == user.id,
                   m.PlanetPresence.planet_id == planet_id).first())
    if row is not None:
        row.visible = False
        row.last_seen_at = _presence_now() - dt.timedelta(
            seconds=PRESENCE_TTL_SECONDS + 1)
        db.commit()
    return {"planet_id": planet_id, "left": True,
            "note": "Presence expired immediately; account/planet access unchanged."}


@router.post("/presence/{planet_id}/report")
def presence_report(planet_id: str, body: PresenceReportIn,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    planet_id = planet_id.strip().lower()
    _require_planet(db, planet_id)
    target_id = body.message_id or body.reported_user_id or planet_id
    if body.message_id:
        msg = db.get(m.PlanetChatMessage, _as_uuid(body.message_id))
        if msg is None or msg.planet_id != planet_id:
            raise HTTPException(status_code=404, detail="Message not found")
        if str(msg.user_id) == str(user.id):
            raise HTTPException(status_code=422,
                                detail="You cannot report your own message")
    report = m.ModerationReport(
        target_type="planet_chat" if body.message_id else "planet_user",
        target_id=str(target_id), reason=body.reason.strip(),
        reporter=str(user.id), severity="medium", status="open")
    db.add(report)
    db.commit()
    return {"reported": True, "report_id": str(report.id),
            "note": ("Report queued for moderation review. Reporting is "
                     "free; personal block remains instant mutual "
                     "invisibility and does not kick/ban anyone.")}
