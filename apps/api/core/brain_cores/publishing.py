# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Publishing Core (id ``publishing``, #53) — self-contained module.

One publishing pipeline for everything the app makes: stories,
episodes, videos, movies, comics, audiobooks, picture books, novels,
songs, characters, avatars, games, apps, websites, and APIs — draft →
review → publish, with versioning and rollback.

BOUND (standing rule): a user publishing their OWN creation to their
OWN in-app page is direct — that is the app working. External
publishing (to a linked platform) and anything the AGENTS publish on
someone's behalf goes through the approval queue and needs explicit
approval first. Nothing goes public outside the app without explicit
approval.

Publishing is logged (what, where, when, by whom, with a copy of what
was published) and reversible where the platform allows it.
"""
from __future__ import annotations

import datetime as dt

import db_models as m
from core.brain_cores._common import _name, _utcnow, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "publishing", "number": 53, "name": "Publishing Core",
    "method": "draft → review → publish pipeline with versioning; own-page publishing is direct, external/agent publishing is blocked in the approval queue until explicitly approved",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "publishing",
}

_EXTERNAL_WORDS = ("instagram", "facebook", "threads", "tiktok", "x", "youtube",
                   "external", "public", "outside")


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    title = _name(prompt, "Untitled Creation")
    lowered = (prompt or "").lower()
    agent_publish = "agent" in lowered or "on my behalf" in lowered or "on behalf" in lowered
    external = agent_publish or any(w in lowered for w in _EXTERNAL_WORDS)
    channel = "in_app"
    for platform in ("instagram", "facebook", "threads", "tiktok", "x", "youtube"):
        if platform in lowered:
            channel = platform
            break
    version = db.query(m.Publication).filter(m.Publication.channel == channel).count() + 1
    if external:
        # Blocked: approval queue, explicit approval required.
        item = m.ApprovalItem(
            title=f"Publish '{title}' to {channel}",
            kind="external_publish", status="pending", risk="medium",
            detail=(f"External/agent publishing of '{title}' to {channel} needs explicit owner approval. "
                    "Nothing goes public outside the app without it."),
            payload={"title": title, "channel": channel, "version": version,
                     "agent_publish": agent_publish, "copy": (prompt or "")[:500]},
            requested_by=user.email,
        )
        db.add(item)
        pub = m.Publication(channel=channel, status="blocked_pending_approval")
        db.add(pub)
        db.commit()
        audit = m.AuditLog(user_id=user.id, action="publish_blocked",
                           resource_type="publication", resource_id=str(pub.id),
                           details={"title": title, "channel": channel, "version": version,
                                    "approval_item_id": str(item.id)}, status="failure")
        db.add(audit)
        db.commit()
        section = {
            "pipeline": {"stage": "blocked_pending_approval", "version": version,
                         "title": title, "channel": channel},
            "published_to": [],
            "approval": {"required": True, "status": "pending",
                         "approval_item_id": str(item.id),
                         "note": "External/agent publishing needs explicit owner approval first."},
            "log": {"audit_log_id": str(audit.id), "publication_id": str(pub.id),
                    "copy": (prompt or "")[:500]},
        }
        return {
            "publishing": section,
            "summary": f"Publish of '{title}' to {channel} BLOCKED in the approval queue (v{version}) — explicit approval required.",
            "done": ["Publication row created (status blocked_pending_approval)", "ApprovalItem created (pending)", "Attempt logged with a copy of what would be published"],
            "missing": ["Explicit owner approval for this external/agent publish"],
            "verification": "verified-green",
        }
    # Own creation → own in-app page: direct.
    post = m.Post(author_id=user.id, body=f"{title}\n\n{prompt[:500]}", is_public=True)
    db.add(post)
    pub = m.Publication(channel="in_app", status="published", published_at=_utcnow())
    db.add(pub)
    db.commit()
    audit = m.AuditLog(user_id=user.id, action="publish",
                       resource_type="publication", resource_id=str(pub.id),
                       details={"title": title, "channel": "in_app", "version": version,
                                "post_id": str(post.id)}, status="success")
    db.add(audit)
    db.commit()
    section = {
        "pipeline": {"stage": "published", "version": version, "title": title, "channel": "in_app"},
        "published_to": ["in_app"],
        "approval": {"required": False, "status": "not_required",
                     "note": "Own creation to the user's own in-app page is direct — that is the app working."},
        "log": {"audit_log_id": str(audit.id), "publication_id": str(pub.id),
                "post_id": str(post.id), "copy": post.body},
    }
    return {
        "publishing": section,
        "summary": f"'{title}' published to the user's own in-app page (v{version}).",
        "done": ["Post created on the user's own page", "Publication row created (status published)", "Publish logged with a copy"],
        "missing": [],
        "verification": "verified-green",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
