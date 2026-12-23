"""V11 re-audit gap closures (Dec 19, 2026).

James re-uploaded the V11.0 blueprint and directed adding all of it
while keeping every existing key. Build 9 already implemented the V11
core; this router closes the genuinely missing, free-feasible pieces
found in the section-by-section re-audit, reusing existing tables
(no migration, no env changes, no keys touched):

- §23 Universe Library: one searchable index across the member's own
  characters, worlds, stories, projects, AI creations, wallpapers and
  posts, with counts, duplicate (creations/projects) and JSON export
  of a single asset. Tenant-isolated: only the caller's rows.
- §39 Social safety/collections: report content (real
  ModerationReport rows the owner moderation queue already reads),
  block/unblock/list blocked members, save/unsave posts, and named
  collections of saved items (stored in the member's own
  UserPreference JSON; no fake counts).
- Notifications (§19/§65): list own notifications, unread count,
  mark one/all read. The notifications table existed; the web page
  previously showed mock data.
- §61 Account data export: JSON export of the member's own profile,
  agents, memory, creations metadata, posts, characters, worlds,
  stories and subscription state. Never includes passwords, tokens,
  API keys or payment credentials.
- §65 Owner observability: real counts (users, jobs by status,
  moderation queue, audit events, notifications), provider
  configured-by-name only (never values), database table count.
  Owner-only, enforced server-side.

Honest limits stay honest: no GPU fleet, ASIC/pool, private-network
tunnels, real-time duplex voice or 15-minute rendered episodes are
claimed here; those remain provider/hardware-dependent (see
docs/V11-REAUDIT-DELTA.md).
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

import db_models as m

from core.config import settings
from core.deps import get_db
from core.security import get_current_user, require_owner

router = APIRouter(prefix="/v1", tags=["v11-gaps"])


def _iso(value) -> str | None:
    return value.isoformat() if isinstance(value, datetime) else None


def _uuid_or_404(value: str) -> uuid.UUID:
    try:
        return uuid.UUID(value)
    except (ValueError, AttributeError) as exc:
        raise HTTPException(status_code=404, detail="Not found") from exc


# ---------------------------------------------------------------------------
# §23 Universe Library
# ---------------------------------------------------------------------------

def _asset(kind: str, row, title: str, subtitle: str | None = None) -> dict:
    return {
        "kind": kind,
        "id": str(row.id),
        "title": title or "(untitled)",
        "subtitle": subtitle,
        "created_at": _iso(getattr(row, "created_at", None)),
        "updated_at": _iso(getattr(row, "updated_at", None)),
        "visibility": "private",
        "source": "your library",
    }


@router.get("/universe")
def universe_library(
    q: str | None = Query(default=None, max_length=200),
    kind: str | None = Query(default=None, max_length=40),
    limit: int = Query(default=60, ge=1, le=200),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Searchable index of everything the member owns (§23)."""
    items: list[dict] = []

    def add(kind_name, rows, title_of, subtitle_of=lambda r: None):
        if kind and kind != kind_name:
            return
        for row in rows:
            items.append(_asset(kind_name, row, title_of(row), subtitle_of(row)))

    add("character",
        db.query(m.Character).filter(m.Character.user_id == user.id)
        .order_by(m.Character.created_at.desc()).limit(limit).all(),
        lambda r: r.name, lambda r: getattr(r, "role", None))
    add("world",
        db.query(m.World).filter(m.World.user_id == user.id)
        .order_by(m.World.created_at.desc()).limit(limit).all(),
        lambda r: r.name, lambda r: getattr(r, "status", None))
    add("story",
        db.query(m.Story).filter(m.Story.user_id == user.id)
        .order_by(m.Story.created_at.desc()).limit(limit).all(),
        lambda r: r.title, lambda r: getattr(r, "logline", None))
    add("project",
        db.query(m.Project).filter(m.Project.user_id == user.id)
        .order_by(m.Project.created_at.desc()).limit(limit).all(),
        lambda r: r.title, lambda r: getattr(r, "kind", None))
    add("creation",
        db.query(m.AiCreation).filter(m.AiCreation.user_id == user.id)
        .order_by(m.AiCreation.created_at.desc()).limit(limit).all(),
        lambda r: r.title or r.prompt[:80], lambda r: f"{r.kind} · {r.provider}")
    if hasattr(m, "Wallpaper"):
        add("wallpaper",
            db.query(m.Wallpaper).filter(m.Wallpaper.user_id == user.id)
            .order_by(m.Wallpaper.created_at.desc()).limit(limit).all(),
            lambda r: getattr(r, "title", None) or "Wallpaper",
            lambda r: getattr(r, "provider", None))
    add("post",
        db.query(m.Post).filter(m.Post.author_id == user.id)
        .order_by(m.Post.created_at.desc()).limit(limit).all(),
        lambda r: (r.body or "")[:80],
        lambda r: "public" if r.is_public else "private")

    if q:
        needle = q.lower()
        items = [i for i in items
                 if needle in i["title"].lower()
                 or needle in (i["subtitle"] or "").lower()
                 or needle in i["kind"]]
    items.sort(key=lambda i: i["created_at"] or "", reverse=True)
    counts: dict[str, int] = {}
    for i in items:
        counts[i["kind"]] = counts.get(i["kind"], 0) + 1
    return {
        "items": items[:limit],
        "counts": counts,
        "total": len(items),
        "note": ("Your own assets only. Characters, worlds, stories, "
                 "projects, creations, wallpapers and posts in one "
                 "searchable Universe Library (V11 §23)."),
    }


@router.post("/universe/{kind}/{asset_id}/duplicate", status_code=201)
def universe_duplicate(
    kind: str,
    asset_id: str,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Duplicate an owned creation or project (§23)."""
    aid = _uuid_or_404(asset_id)
    if kind == "creation":
        row = db.query(m.AiCreation).filter(
            m.AiCreation.id == aid, m.AiCreation.user_id == user.id).first()
        if not row:
            raise HTTPException(status_code=404, detail="Creation not found")
        copy = m.AiCreation(
            user_id=user.id, kind=row.kind,
            title=((row.title or "Creation") + " (copy)")[:200],
            prompt=row.prompt, style=row.style, aspect=row.aspect,
            width=row.width, height=row.height, provider=row.provider,
            provider_url=row.provider_url, license=row.license,
            content_type=row.content_type, image_bytes=row.image_bytes,
            text_content=row.text_content,
            meta={**(row.meta or {}), "duplicated_from": str(row.id)},
        )
    elif kind == "project":
        row = db.query(m.Project).filter(
            m.Project.id == aid, m.Project.user_id == user.id).first()
        if not row:
            raise HTTPException(status_code=404, detail="Project not found")
        copy = m.Project(
            user_id=user.id, title=(row.title + " (copy)")[:255],
            kind=row.kind, status=row.status, brief=row.brief,
            story_text=row.story_text, character_sheet=row.character_sheet,
            image_ref=row.image_ref,
            meta={**(row.meta or {}), "duplicated_from": str(row.id)},
        )
    else:
        raise HTTPException(
            status_code=400,
            detail="Only creations and projects can be duplicated here.")
    db.add(copy)
    db.commit()
    db.refresh(copy)
    return {"kind": kind, "id": str(copy.id), "title": copy.title,
            "duplicated_from": asset_id}


@router.get("/universe/{kind}/{asset_id}/export")
def universe_export(
    kind: str,
    asset_id: str,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Export one owned asset as JSON (§23); bytes are not inlined."""
    aid = _uuid_or_404(asset_id)
    models = {
        "character": (m.Character, "user_id"),
        "world": (m.World, "user_id"),
        "story": (m.Story, "user_id"),
        "project": (m.Project, "user_id"),
        "creation": (m.AiCreation, "user_id"),
        "post": (m.Post, "author_id"),
    }
    if kind not in models:
        raise HTTPException(status_code=400, detail="Unknown asset kind")
    model, owner_field = models[kind]
    row = db.query(model).filter(
        model.id == aid, getattr(model, owner_field) == user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Asset not found")
    data = {}
    for col in row.__table__.columns:
        if col.name in ("image_bytes", "password_hash"):
            continue
        value = getattr(row, col.name)
        if isinstance(value, uuid.UUID):
            value = str(value)
        elif isinstance(value, datetime):
            value = value.isoformat()
        elif isinstance(value, (bytes, bytearray)):
            value = f"<{len(value)} bytes omitted>"
        data[col.name] = value
    return {"kind": kind, "exported_at": datetime.now(timezone.utc).isoformat(),
            "asset": data}


# ---------------------------------------------------------------------------
# Notifications (real rows; web page previously showed mock data)
# ---------------------------------------------------------------------------

@router.get("/notifications")
def list_notifications(
    unread_only: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Materialize follow / payment-failed / trial-ending /
    # marketplace-delivered notifications from real event rows
    # (deduped; see core.notifications.sync_member_events).
    from core import notifications as _notifications
    _notifications.sync_member_events(db, user)
    query = db.query(m.Notification).filter(m.Notification.user_id == user.id)
    if unread_only:
        query = query.filter(m.Notification.is_read.is_(False))
    total = query.count()
    rows = (query.order_by(m.Notification.created_at.desc())
            .offset(offset).limit(limit).all())
    unread = db.query(func.count(m.Notification.id)).filter(
        m.Notification.user_id == user.id,
        m.Notification.is_read.is_(False)).scalar() or 0
    return {
        "notifications": [{
            "id": str(r.id), "type": r.type, "title": r.title,
            "body": r.body, "is_read": bool(r.is_read),
            "created_at": _iso(r.created_at),
        } for r in rows],
        "unread": unread,
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.query(m.Notification).filter(
        m.Notification.id == _uuid_or_404(notification_id),
        m.Notification.user_id == user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Notification not found")
    row.is_read = True
    row.read_at = datetime.now(timezone.utc)
    db.commit()
    return {"id": str(row.id), "is_read": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updated = db.query(m.Notification).filter(
        m.Notification.user_id == user.id,
        m.Notification.is_read.is_(False)).update(
        {"is_read": True, "read_at": datetime.now(timezone.utc)},
        synchronize_session=False)
    db.commit()
    return {"marked_read": updated}


# ---------------------------------------------------------------------------
# §39 Social safety: reports, blocks, saves, collections
# ---------------------------------------------------------------------------

class ReportIn(BaseModel):
    target_type: str = Field(min_length=1, max_length=50)
    target_id: str = Field(min_length=1, max_length=255)
    reason: str = Field(min_length=1, max_length=2000)
    severity: str = Field(default="medium", max_length=20)


@router.post("/social/report", status_code=201)
def social_report(
    payload: ReportIn,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Report content into the owner moderation queue (§39)."""
    if payload.severity not in ("low", "medium", "high"):
        raise HTTPException(status_code=400, detail="Invalid severity")
    row = m.ModerationReport(
        target_type=payload.target_type, target_id=payload.target_id,
        reason=payload.reason, reporter=str(user.id),
        severity=payload.severity, status="open")
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": str(row.id), "status": row.status,
            "note": "Report filed for owner moderation review."}


@router.get("/social/reports/mine")
def my_reports(user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db),
               limit: int = Query(default=50, ge=1, le=100),
               offset: int = Query(default=0, ge=0)):
    query = (db.query(m.ModerationReport)
             .filter(m.ModerationReport.reporter == str(user.id)))
    total = query.count()
    rows = (query.order_by(m.ModerationReport.created_at.desc())
            .offset(offset).limit(limit).all())
    return {"reports": [{
        "id": str(r.id), "target_type": r.target_type,
        "target_id": r.target_id, "reason": r.reason,
        "severity": r.severity, "status": r.status,
        "created_at": _iso(r.created_at),
    } for r in rows], "total": total}


class AppealIn(BaseModel):
    reason: str = Field(min_length=1, max_length=2000)


@router.post("/social/reports/{report_id}/appeal", status_code=201)
def appeal_report(report_id: str, payload: AppealIn,
                  user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    """Appeal a moderation report: the reporter, or the author of
    the reported post/comment, may appeal once while it is open.
    The appeal lands in the same owner moderation queue."""
    report = db.get(m.ModerationReport, _uuid_or_404(report_id))
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    allowed = report.reporter == str(user.id)
    if not allowed and report.target_type in ("post", "comment"):
        try:
            target_id = uuid.UUID(str(report.target_id))
        except ValueError:
            target_id = None
        if target_id is not None:
            model = m.Post if report.target_type == "post" else m.Comment
            target = db.get(model, target_id)
            allowed = target is not None and target.author_id == user.id
    if not allowed:
        raise HTTPException(status_code=403,
                            detail="Only the reporter or the content "
                                   "author may appeal this report")
    existing = (db.query(m.ModerationReport)
                .filter(m.ModerationReport.target_type == "appeal",
                        m.ModerationReport.target_id == str(report.id),
                        m.ModerationReport.reporter == str(user.id),
                        m.ModerationReport.status.in_(
                            ("open", "pending", "appeal_open")))
                .first())
    if existing is not None:
        raise HTTPException(status_code=409,
                            detail="An open appeal already exists for "
                                   "this report")
    appeal = m.ModerationReport(
        target_type="appeal", target_id=str(report.id),
        reason=payload.reason, reporter=str(user.id),
        severity=report.severity or "medium", status="appeal_open")
    db.add(appeal)
    db.commit()
    db.refresh(appeal)
    return {"id": str(appeal.id), "appeal_of": str(report.id),
            "status": appeal.status,
            "note": "Appeal filed for owner moderation review."}


def _prefs(db: Session, user: m.User) -> m.UserPreference:
    row = db.query(m.UserPreference).filter(
        m.UserPreference.user_id == user.id).first()
    if not row:
        row = m.UserPreference(user_id=user.id, preferences={})
        db.add(row)
        db.commit()
        db.refresh(row)
    if not isinstance(row.preferences, dict):
        row.preferences = {}
    return row


def _save_prefs(db: Session, row: m.UserPreference, prefs: dict) -> None:
    # Reassign so SQLAlchemy sees the JSON change.
    row.preferences = dict(prefs)
    db.commit()


class BlockIn(BaseModel):
    user_id: str = Field(min_length=1, max_length=64)


@router.get("/social/blocks")
def list_blocks(user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    prefs = _prefs(db, user).preferences or {}
    return {"blocked_user_ids": prefs.get("blocked_user_ids", [])}


@router.post("/social/blocks", status_code=201)
def block_user(payload: BlockIn,
               user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    if payload.user_id == str(user.id):
        raise HTTPException(status_code=400, detail="You cannot block yourself")
    row = _prefs(db, user)
    prefs = dict(row.preferences or {})
    blocked = list(prefs.get("blocked_user_ids", []))
    if payload.user_id not in blocked:
        blocked.append(payload.user_id)
    prefs["blocked_user_ids"] = blocked
    _save_prefs(db, row, prefs)
    # Blocking severs the follow graph in both directions.
    from core import social_safety
    try:
        target_id = uuid.UUID(payload.user_id)
    except ValueError:
        target_id = None
    removed = 0
    if target_id is not None:
        removed = social_safety.remove_follows_both_ways(
            db, user.id, target_id)
        db.commit()
    return {"blocked_user_ids": blocked, "follows_removed": removed,
            "semantics": ("Personal block only: you two can no longer see, "
                          "hear or talk to each other. They are NOT kicked "
                          "off any server/planet and NOT banned/restricted "
                          "in the app or website; everyone else still sees "
                          "them normally. No notification was sent.")}


@router.delete("/social/blocks/{blocked_user_id}")
def unblock_user(blocked_user_id: str,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    row = _prefs(db, user)
    prefs = dict(row.preferences or {})
    blocked = [b for b in prefs.get("blocked_user_ids", [])
               if b != blocked_user_id]
    prefs["blocked_user_ids"] = blocked
    _save_prefs(db, row, prefs)
    return {"blocked_user_ids": blocked}


class SaveIn(BaseModel):
    post_id: str = Field(min_length=1, max_length=64)
    collection: str | None = Field(default=None, max_length=80)


@router.get("/social/saves")
def list_saves(user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    prefs = _prefs(db, user).preferences or {}
    return {"saves": prefs.get("saved_posts", []),
            "collections": prefs.get("collections", {})}


@router.post("/social/saves", status_code=201)
def save_post(payload: SaveIn,
              user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    post = db.query(m.Post).filter(
        m.Post.id == _uuid_or_404(payload.post_id)).first()
    from core import social_safety
    if not post or (not post.is_public and post.author_id != user.id) \
            or social_safety.is_blocked_either(db, user.id, post.author_id):
        raise HTTPException(status_code=404, detail="Post not found")
    row = _prefs(db, user)
    prefs = dict(row.preferences or {})
    saves = list(prefs.get("saved_posts", []))
    if payload.post_id not in saves:
        saves.append(payload.post_id)
    prefs["saved_posts"] = saves
    if payload.collection:
        collections = dict(prefs.get("collections", {}))
        members = list(collections.get(payload.collection, []))
        if payload.post_id not in members:
            members.append(payload.post_id)
        collections[payload.collection] = members
        prefs["collections"] = collections
    _save_prefs(db, row, prefs)
    return {"saves": saves, "collections": prefs.get("collections", {})}


@router.delete("/social/saves/{post_id}")
def unsave_post(post_id: str,
                user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    row = _prefs(db, user)
    prefs = dict(row.preferences or {})
    prefs["saved_posts"] = [s for s in prefs.get("saved_posts", [])
                            if s != post_id]
    collections = dict(prefs.get("collections", {}))
    for name in collections:
        collections[name] = [s for s in collections[name] if s != post_id]
    prefs["collections"] = collections
    _save_prefs(db, row, prefs)
    return {"saves": prefs["saved_posts"], "collections": collections}


# ---------------------------------------------------------------------------
# §61 Account data export (own data only, never secrets)
# ---------------------------------------------------------------------------

@router.get("/account/export")
def account_export(user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    """Export the member's own data as JSON (§61). No secrets, ever."""
    def rows(model, field="user_id", fields=(), limit=500):
        out = []
        query = db.query(model).filter(getattr(model, field) == user.id)
        for r in query.limit(limit).all():
            item = {}
            for f in fields:
                value = getattr(r, f, None)
                if isinstance(value, uuid.UUID):
                    value = str(value)
                elif isinstance(value, datetime):
                    value = value.isoformat()
                elif isinstance(value, (bytes, bytearray)):
                    value = f"<{len(value)} bytes omitted>"
                item[f] = value
            out.append(item)
        return out

    sub = db.query(m.Subscription).filter(
        m.Subscription.user_id == user.id).first() \
        if hasattr(m, "Subscription") else None
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "profile": {
            "id": str(user.id),
            "email": getattr(user, "email", None),
            "display_name": getattr(user, "display_name", None),
            "created_at": _iso(getattr(user, "created_at", None)),
        },
        "subscription": None if not sub else {
            "plan": getattr(sub, "plan", None),
            "status": getattr(sub, "status", None),
            "trial_ends_at": _iso(getattr(sub, "trial_ends_at", None)),
        },
        "agents": rows(m.MemberAgent, fields=(
            "id", "name", "template", "role", "description",
            "personality", "instructions", "skills", "status",
            "created_at")),
        "memory": rows(m.UserMemoryItem, fields=(
            "id", "category", "title", "content", "source", "scope",
            "pinned", "enabled", "created_at")),
        "characters": rows(m.Character, fields=(
            "id", "name", "role", "backstory", "created_at")),
        "worlds": rows(m.World, fields=(
            "id", "name", "description", "status", "created_at")),
        "stories": rows(m.Story, fields=(
            "id", "title", "logline", "theme", "synopsis", "created_at")),
        "projects": rows(m.Project, fields=(
            "id", "title", "kind", "status", "brief", "created_at")),
        "creations": rows(m.AiCreation, fields=(
            "id", "kind", "title", "prompt", "provider", "license",
            "text_content", "created_at")),
        "posts": rows(m.Post, field="author_id", fields=(
            "id", "body", "media_url", "is_public", "created_at")),
        "brain_learning": __import__(
            "core.activity_learning", fromlist=["x"]
        ).export_learning_data(db, user),
        "note": ("Your own data only. Passwords, tokens, API keys and "
                 "payment credentials are never included."),
    }


# ---------------------------------------------------------------------------
# §65 Owner observability (real counts; provider names only, never values)
# ---------------------------------------------------------------------------

_PROVIDER_SETTINGS = (
    "GEMINI_API_KEY", "OPENROUTER_API_KEY", "CLOUDFLARE_API_TOKEN",
    "COHERE_API_KEY", "TAVILY_API_KEY", "JINA_API_KEY", "SERPER_API_KEY",
    "ELEVENLABS_API_KEY", "AI_HORDE_API_KEY", "HF_TOKEN",
    "UNSPLASH_ACCESS_KEY", "JAMENDO_CLIENT_ID", "ASSEMBLYAI_API_KEY",
    "OPENWEATHER_API_KEY", "COINGECKO_API_KEY", "ALPHA_VANTAGE_API_KEY",
    "NEWS_API_KEY", "VOYAGE_API_KEY", "STRIPE_SECRET_KEY", "SMTP_HOST",
    "DATABASE_URL", "CRON_SECRET",
)


@router.get("/owner/observability")
def owner_observability(_owner: m.User = Depends(require_owner),
                        db: Session = Depends(get_db)):
    """Real platform counts for the owner (§65). Names only, no secrets."""
    def count(model, *filters):
        query = db.query(func.count(model.id))
        for f in filters:
            query = query.filter(f)
        return query.scalar() or 0

    jobs_by_status: dict[str, int] = {}
    if hasattr(m, "StudioJob"):
        for status_value, n in db.query(
                m.StudioJob.status, func.count(m.StudioJob.id)
        ).group_by(m.StudioJob.status).all():
            jobs_by_status[str(status_value)] = n
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "users": count(m.User),
        "posts": count(m.Post),
        "creations": count(m.AiCreation),
        "characters": count(m.Character),
        "worlds": count(m.World),
        "stories": count(m.Story),
        "member_agents": count(m.MemberAgent),
        "memory_items": count(m.UserMemoryItem),
        "notifications_unread": count(
            m.Notification, m.Notification.is_read.is_(False)),
        "moderation_open": count(
            m.ModerationReport,
            m.ModerationReport.status.in_(("open", "pending"))),
        "support_tickets": count(m.SupportTicket)
        if hasattr(m, "SupportTicket") else None,
        "audit_events": count(m.AuditLog) if hasattr(m, "AuditLog") else None,
        "studio_jobs_by_status": jobs_by_status,
        "providers_configured": {
            name: bool(getattr(settings, name, ""))
            for name in _PROVIDER_SETTINGS
        },
        "note": ("Counts are live database rows. Provider entries show "
                 "configured-or-not by name only; secret values are "
                 "never returned. Existing keys are untouched."),
    }
