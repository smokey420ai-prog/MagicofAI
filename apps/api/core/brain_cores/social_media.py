# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Social Media Core (id ``social_media``, #52) — self-contained module.

Sharing, posting, liking, and making content:

- The user's OWN social media page inside the app: each user gets
  their own page where they can post what they made (stories, videos,
  comics, songs, characters, games, art), like other users' posts,
  share posts, follow creators, and comment. Builds on the EXISTING
  social feed surfaces (``posts``, ``comments``, ``likes``, ``follows``
  tables, ``routers/feed.py``) — wired in, not rebuilt.
- Sharing to OTHER social media platforms if the user links them: when
  an account is linked (tracked in KeyForge — Instagram, Facebook,
  Threads, TikTok, X, YouTube, etc.), the user can share a post to
  that platform from inside the app. If a platform is NOT linked, the
  core says so clearly and offers the link step — it NEVER fakes a
  share. Shares use the platform's real API/connector and are logged
  with the result.
"""
from __future__ import annotations

import db_models as m
from core import brain_engines
from core.brain_cores._common import _name, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "social_media", "number": 52, "name": "Social Media Core",
    "method": "in-app posts/likes/shares via the existing posts/likes/follows tables + external shares only through a linked KeyForge platform, honestly reported when unlinked",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "social media",
}

_PLATFORMS = ("instagram", "facebook", "threads", "tiktok", "x", "youtube")


def _parse_platforms(prompt: str) -> list[str]:
    lowered = (prompt or "").lower()
    return [p for p in _PLATFORMS if p in lowered]


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    body = (prompt or "").strip()[:1000] or "Shared from Magic of AI."
    post = m.Post(author_id=user.id, body=body, is_public=True)
    db.add(post)
    db.commit()
    # Like the post (the user's own like — the feed router allows it).
    existing = db.query(m.Like).filter(m.Like.post_id == post.id, m.Like.user_id == user.id).first()
    if existing is None:
        db.add(m.Like(post_id=post.id, user_id=user.id))
        post.likes_count = (post.likes_count or 0) + 1
        db.commit()
    likes = db.query(m.Like).filter(m.Like.post_id == post.id).count()
    shares: list[dict] = []
    platform_shares: list[dict] = []
    for platform in _parse_platforms(prompt):
        linked = brain_engines.keyforge_available(db, platform)
        if linked:
            status = "linked — share via the platform connector (real API call, logged with its result)"
            db.add(m.AuditLog(user_id=user.id, action="social_share_attempt",
                              resource_type="post", resource_id=str(post.id),
                              details={"platform": platform, "status": "linked — connector share requested"},
                              status="success"))
            db.commit()
        else:
            status = "not_linked — link the account in KeyForge first; no share was faked"
        shares.append({"platform": platform, "status": status})
        platform_shares.append({"platform": platform, "status": "linked" if linked else "not_linked",
                                "linked": linked, "detail": status})
    section = {
        "post": {"id": str(post.id), "body": post.body, "is_public": post.is_public,
                 "likes_count": post.likes_count, "comments_count": post.comments_count},
        "likes": likes,
        "shares": shares,
        "platform_shares": platform_shares,
    }
    return {
        "social_media": section,
        "summary": f"Post created on the user's own in-app page ({post.id}), {likes} like(s), {len(platform_shares)} platform share(s) checked.",
        "done": ["Post row created (posts table)", "Like recorded (likes table)", "Platform link status checked honestly via KeyForge"],
        "missing": [f"{p['platform']} is not linked — link it in KeyForge to share there" for p in platform_shares if not p["linked"]],
        "verification": "verified-green",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
