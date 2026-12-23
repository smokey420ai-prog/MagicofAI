"""Personal promoting assistant + agent team for James (owner direction
Dec 19, 2026): "make me a personal AI assistant that promotes the app
and website and personal AI agents that promote the app and website
automatically on all social media pages".

Team (owner-only, invisible to members):
- **Promo** — James's personal promoting assistant (lead). Generates
  campaigns and promo posts across angles, owns the approval queue.
- **Spark** — Content Agent. Drafts posts per angle/channel via the
  model gateway (real text with a provider key, honest stub otherwise).
- **Orbit** — Scheduler Agent. Spreads queued drafts over days/times.
- **Echo** — Engagement Agent. Drafts honest reply/engagement prompts
  for James to use; never fake engagement, bots, or spam.
- **Lens** — Analytics Agent. Reports real recorded numbers only.

"Automatic" means: the team continuously drafts and queues on schedule
(daily Vercel Cron tick + on-demand runs) and publishes ONLY drafts
James explicitly approved, ONLY to platforms he has linked himself via
OAuth/env tokens. Standing hard bounds, enforced here:
- Nothing published publicly without James's explicit approval (every
  draft carries a pending ApprovalItem; publish 409s until approved).
- No spending, no paid ads, no fake engagement/bots/spam.
- Unlinked platform = draft stays "ready to post" with a one-tap share
  link, honestly labelled "not linked". No accounts are created for
  James and no passwords are ever asked for.
- Copy is accurate: Starter $5 / Creator $10 / Pro $20 / Studio $50 / Universe $70 (everything),
  7-day free trial with 15,000 credits (same as Universe $70), monthly
  credits per tier, Buy Credits in-app, no-refund policy, cloud
  network only, owner free forever.

No new tables: drafts = PromotionalAsset rows (meta carries angle,
agent, schedule, queue status), approvals = ApprovalItem, autopilot
settings + last-run = SystemSetting JSON, publications = Publication.
"""

from __future__ import annotations

import datetime as dt
import json
import urllib.parse

import httpx
from fastapi import HTTPException
from sqlalchemy.orm import Session

import db_models as m

from core import promo_agent
from core.config import settings

# ------------------------------------------------------------------- facts
APP_NAME = "Magic of AI Multiverse"
SHARE_TITLE = "Magic of AI Multiverse — Wish Upon a Galaxy Star"
SHARE_TEXT = (
    "Magic of AI: 150+ Galaxy AI makers, Gody your wizard assistant, "
    "movies, stories, music, comics and characters from one prompt. "
    "7-day free trial with 15,000 credits, plans from $5/month. "
    "All in the cloud — no device needs to be connected."
)


def app_url() -> str:
    return (settings.PUBLIC_WEB_URL or "https://magic-of-ai-ai-open-world.vercel.app").rstrip("/")


# ------------------------------------------------------------------ angles
ANGLES: dict[str, dict] = {
    "makers": {
        "label": "AI Makers suite",
        "topic": "150+ AI makers in one Galaxy app — logos, movies, stories, music, comics, characters and more from one prompt",
        "hook": "One app. 150+ AI makers. ✨",
    },
    "credits_trial": {
        "label": "7-day trial + 15,000 credits",
        "topic": "7-day free trial with 15,000 credits — the same credits as the $70 Universe plan — to try every maker",
        "hook": "7 days free + 10,000 credits 🎁",
    },
    "tiers": {
        "label": "Plans $5/$10/$20/$50/$70/$100",
        "topic": "Simple plans: Starter $5, Creator $10, Pro $20, Studio $50, Universe $70 (everything) a month, each with monthly free credits, cancel anytime",
        "hook": "Plans from $5/month 💫",
    },
    "galaxy_design": {
        "label": "Galaxy design",
        "topic": "A living 3D galaxy inside the screen — moving planets around a sun, nebula glow, realistic cinematic design",
        "hook": "A galaxy that moves inside your screen 🌌",
    },
    "gody": {
        "label": "Gody the wizard assistant",
        "topic": "Meet Gody, the realistic wizard assistant who helps you create by chat and voice across every studio",
        "hook": "Meet Gody 🧙",
    },
    "cloud": {
        "label": "Cloud network, no device",
        "topic": "Everything runs in the cloud network — phone, tablet or computer, no device needs to be connected, ever",
        "hook": "All cloud. No device needed ☁️",
    },
    "buy_credits": {
        "label": "Buy Credits in-app",
        "topic": "Need more credits mid-month? Buy Credits right in the menu — ten packs from 500/$3 to 200,000/$300, added after verified payment",
        "hook": "Top up credits in-app 🪙",
    },
}

# ---------------------------------------------------------------- platforms
# env = settings field that proves James linked the account himself.
# share = public share-intent URL template ({url},{text},{title}).
PLATFORMS: dict[str, dict] = {
    "facebook": {"label": "Facebook", "env": "FACEBOOK_PAGE_ACCESS_TOKEN",
                 "share": "https://www.facebook.com/sharer/sharer.php?u={url}",
                 "link_step": "Link your Facebook Page via Meta OAuth and set FACEBOOK_PAGE_ID + FACEBOOK_PAGE_ACCESS_TOKEN (KeyForge/env)."},
    "x": {"label": "X", "env": "X_ACCESS_TOKEN",
          "share": "https://twitter.com/intent/tweet?text={text}&url={url}",
          "link_step": "Link your X account via X OAuth and set X_ACCESS_TOKEN (KeyForge/env)."},
    "instagram": {"label": "Instagram", "env": "INSTAGRAM_ACCESS_TOKEN",
                  "share": None,
                  "link_step": "Instagram has no web share link; link via Meta OAuth (INSTAGRAM_ACCESS_TOKEN) or post the draft in the app."},
    "tiktok": {"label": "TikTok", "env": "TIKTOK_ACCESS_TOKEN",
               "share": None,
               "link_step": "Link via TikTok Content Posting API OAuth (TIKTOK_ACCESS_TOKEN). Unaudited apps can only post privately/to drafts until TikTok audits the app — labelled honestly. Unlinked = ready-to-upload package."},
    "youtube": {"label": "YouTube", "env": "YOUTUBE_ACCESS_TOKEN",
                "share": None,
                "link_step": "Link your YouTube channel via Google OAuth for YouTube Data API uploads (YOUTUBE_ACCESS_TOKEN). Unlinked = ready-to-upload Shorts/video package."},
    "whatsapp": {"label": "WhatsApp", "env": "WHATSAPP_ACCESS_TOKEN",
                 "share": "https://wa.me/?text={text}%20{url}",
                 "link_step": "Share link works now; automated posting needs WhatsApp Business API (WHATSAPP_ACCESS_TOKEN)."},
    "telegram": {"label": "Telegram", "env": "TELEGRAM_BOT_TOKEN",
                 "share": "https://t.me/share/url?url={url}&text={text}",
                 "link_step": "Create your own Telegram bot/channel and set TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID (KeyForge/env)."},
    "reddit": {"label": "Reddit", "env": "REDDIT_ACCESS_TOKEN",
               "share": "https://www.reddit.com/submit?url={url}&title={title}",
               "link_step": "Link your Reddit account via Reddit OAuth and set REDDIT_ACCESS_TOKEN (KeyForge/env)."},
    "linkedin": {"label": "LinkedIn", "env": "LINKEDIN_ACCESS_TOKEN",
                 "share": "https://www.linkedin.com/sharing/share-offsite/?url={url}",
                 "link_step": "Link your LinkedIn account/Page via LinkedIn OAuth and set LINKEDIN_ACCESS_TOKEN (KeyForge/env)."},
    "pinterest": {"label": "Pinterest", "env": "PINTEREST_ACCESS_TOKEN",
                  "share": "https://pinterest.com/pin/create/button/?url={url}&description={text}",
                  "link_step": "Link your Pinterest account via Pinterest OAuth and set PINTEREST_ACCESS_TOKEN (KeyForge/env)."},
    "email": {"label": "Email", "env": None,
              "share": "mailto:?subject={title}&body={text}%0A%0A{url}",
              "link_step": "Email share link works now; no account linking needed."},
    "blog": {"label": "Blog / web", "env": None,
             "share": None,
             "link_step": "Copy the draft and post it on your blog/site."},
}

#: Platforms with a real posting adapter once linked + approved.
POSTING_ADAPTERS = ("telegram", "facebook")


def platform_linked(platform: str) -> bool:
    info = PLATFORMS.get(platform)
    if not info or not info.get("env"):
        return False
    if platform == "telegram":
        return bool(settings.TELEGRAM_BOT_TOKEN and settings.TELEGRAM_CHAT_ID)
    if platform == "facebook":
        return bool(settings.FACEBOOK_PAGE_ACCESS_TOKEN and settings.FACEBOOK_PAGE_ID)
    return bool(getattr(settings, info["env"], ""))


def share_url(platform: str, url: str | None = None, text: str | None = None,
              title: str | None = None) -> str | None:
    info = PLATFORMS.get(platform)
    if not info or not info.get("share"):
        return None
    return info["share"].format(
        url=urllib.parse.quote(url or app_url(), safe=""),
        text=urllib.parse.quote(text or SHARE_TEXT, safe=""),
        title=urllib.parse.quote(title or SHARE_TITLE, safe=""),
    )


def platforms_out() -> list[dict]:
    out = []
    for key, info in PLATFORMS.items():
        linked = platform_linked(key)
        out.append({
            "platform": key,
            "label": info["label"],
            "linked": linked,
            "status": "linked" if linked else "not linked",
            "can_auto_post": bool(linked and key in POSTING_ADAPTERS),
            "share_url": share_url(key),
            "link_step": None if linked else info["link_step"],
        })
    return out


def share_config() -> dict:
    """Public share payload for the app/website share buttons."""
    return {
        "app_name": APP_NAME,
        "url": app_url(),
        "title": SHARE_TITLE,
        "text": SHARE_TEXT,
        "platforms": [
            {"platform": k, "label": v["label"], "share_url": share_url(k)}
            for k, v in PLATFORMS.items() if v.get("share")
        ],
    }


# -------------------------------------------------------------------- team
TEAM: list[dict] = [
    {"id": "promo", "name": "Promo", "role": "Personal Promoting Assistant (lead)",
     "job": "James's personal assistant for promotion: campaigns, angles, approval queue, results.",
     "automatic": "Drafts campaigns/posts on schedule; never publishes without James's approval."},
    {"id": "spark", "name": "Spark", "role": "Content Agent",
     "job": "Writes promo posts per angle and platform through the cloud model gateway.",
     "automatic": "Drafts continuously into the queue."},
    {"id": "orbit", "name": "Orbit", "role": "Scheduler Agent",
     "job": "Spreads queued drafts across days/times and publishes due, approved drafts to linked platforms.",
     "automatic": "Schedules automatically; publishing needs approval + a linked account."},
    {"id": "echo", "name": "Echo", "role": "Engagement Agent",
     "job": "Drafts honest replies and engagement prompts for James to use. No fake engagement, bots, or spam.",
     "automatic": "Drafts only — James sends anything himself."},
    {"id": "lens", "name": "Lens", "role": "Analytics Agent",
     "job": "Tracks queue, approvals, publications, and real campaign performance. Never invents numbers.",
     "automatic": "Reports real recorded data only."},
]

# ---------------------------------------------------------------- autopilot
AUTOPILOT_KEY = "promo_autopilot"
DEFAULT_AUTOPILOT: dict = {
    "enabled": True,
    "auto_draft": True,
    "posts_per_run": 4,
    "interval_hours": 24,
    "channels": ["facebook", "x", "instagram", "tiktok", "youtube", "whatsapp", "telegram", "reddit", "linkedin"],
    "angles": list(ANGLES),
    "approval_mode": "always",  # every draft needs James's explicit approval
    "last_run_at": None,
}


def get_autopilot(db: Session) -> dict:
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == AUTOPILOT_KEY).first()
    cfg = dict(DEFAULT_AUTOPILOT)
    if row and row.value:
        try:
            stored = json.loads(row.value) if isinstance(row.value, str) else row.value
            if isinstance(stored, dict):
                cfg.update({k: v for k, v in stored.items() if k in DEFAULT_AUTOPILOT})
        except (ValueError, TypeError):
            pass
    return cfg


def set_autopilot(db: Session, updates: dict) -> dict:
    cfg = get_autopilot(db)
    for key, value in (updates or {}).items():
        if key in DEFAULT_AUTOPILOT and key != "last_run_at":
            cfg[key] = value
    if cfg.get("approval_mode") != "always":
        # Standing hard bound: approval can never be switched off here.
        cfg["approval_mode"] = "always"
    cfg["posts_per_run"] = max(1, min(int(cfg.get("posts_per_run") or 4), 10))
    cfg["interval_hours"] = max(1, min(int(cfg.get("interval_hours") or 24), 24 * 7))
    cfg["channels"] = [c for c in cfg.get("channels", []) if c in PLATFORMS] or DEFAULT_AUTOPILOT["channels"]
    cfg["angles"] = [a for a in cfg.get("angles", []) if a in ANGLES] or list(ANGLES)
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == AUTOPILOT_KEY).first()
    if row is None:
        row = m.SystemSetting(key=AUTOPILOT_KEY, value=json.dumps(cfg),
                              description="Promo agent team autopilot (approval always required)")
        db.add(row)
    else:
        row.value = json.dumps(cfg)
    db.commit()
    return cfg


def _stamp_last_run(db: Session) -> None:
    cfg = get_autopilot(db)
    cfg["last_run_at"] = _utcnow().isoformat()
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == AUTOPILOT_KEY).first()
    if row is None:
        db.add(m.SystemSetting(key=AUTOPILOT_KEY, value=json.dumps(cfg),
                               description="Promo agent team autopilot (approval always required)"))
    else:
        row.value = json.dumps(cfg)
    db.commit()


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


# -------------------------------------------------------------------- queue
def publish_state(meta: dict) -> str:
    """Honest publish state: only a real external post counts as
    posted. A share-link / ready-to-post draft is NOT published
    (legacy rows with published=True but no external post read as
    ready_to_post, never posted)."""
    if meta.get("posted_externally"):
        return "posted_externally"
    if meta.get("publish_state") == "ready_to_post" or meta.get("published"):
        return "ready_to_post"
    return "not_published"


def _queue_status(asset: m.PromotionalAsset, approval: m.ApprovalItem | None) -> str:
    meta = asset.meta or {}
    state = publish_state(meta)
    if state == "posted_externally":
        return "posted"
    if state == "ready_to_post":
        return "ready_to_post"
    if approval and approval.status == "rejected":
        return "rejected"
    if approval and approval.status == "approved":
        return "approved_ready"
    return "awaiting_approval"


def queue_out(db: Session, asset: m.PromotionalAsset) -> dict:
    meta = asset.meta or {}
    base = promo_agent.draft_out(db, asset)
    approval = promo_agent.approval_for_asset(db, str(asset.id))
    channel = meta.get("channel")
    return {
        **base,
        "angle": meta.get("angle"),
        "agent": meta.get("agent", "promo"),
        "scheduled_for": meta.get("scheduled_for"),
        "queue_status": _queue_status(asset, approval),
        "platform": channel,
        "platform_linked": platform_linked(channel) if channel else False,
        "platform_status": ("linked" if channel and platform_linked(channel) else "not linked"),
        "share_url": share_url(channel, text=(meta.get("text") or SHARE_TEXT)[:240]) if channel else None,
        "ad_format": meta.get("ad_format"),
        "app_link": meta.get("app_link"),
        "website_link": meta.get("website_link"),
        "image_creation_id": meta.get("image_creation_id"),
        "image_url": (f"/v1/makers/creations/{meta['image_creation_id']}/image"
                      if meta.get("image_creation_id") else meta.get("image_url")),
        "image_provider": meta.get("image_provider"),
        "image_error": meta.get("image_error"),
        "storyboard": meta.get("storyboard"),
        "render_status": meta.get("render_status"),
        "ad_spend_cents": 0,
        "upload_package": _upload_package(meta) if channel in ("tiktok", "youtube") else None,
        "posted_externally": bool(meta.get("posted_externally", False)),
        "publish_state": publish_state(meta),
        "published": bool(meta.get("posted_externally", False)),
        "external_ref": meta.get("external_ref"),
    }


def list_queue(db: Session, owner: m.User, limit: int = 50) -> list[dict]:
    rows = (db.query(m.PromotionalAsset)
            .filter(m.PromotionalAsset.kind == "copy")
            .order_by(m.PromotionalAsset.created_at.desc())
            .limit(500).all())
    return [queue_out(db, r) for r in rows[:limit]]


def decide_draft(db: Session, owner: m.User, asset_id, decision: str) -> dict:
    """James approves/rejects a queued draft (explicit approval gate)."""
    if decision not in ("approved", "rejected"):
        raise HTTPException(status_code=422, detail="decision must be approved or rejected")
    asset = promo_agent.get_draft(db, owner, asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Draft not found")
    approval = promo_agent.approval_for_asset(db, str(asset.id))
    if not approval:
        raise HTTPException(status_code=409, detail="No approval item for this draft")
    approval.status = decision
    approval.decided_by = owner.email
    approval.decided_at = _utcnow()
    db.add(m.AuditLog(user_id=owner.id, action=f"promo.draft_{decision}",
                      resource_type="promotional_asset", resource_id=str(asset.id),
                      status="success",
                      details={"approval_item_id": str(approval.id),
                               "channel": (asset.meta or {}).get("channel")}))
    db.commit()
    return queue_out(db, asset)


def schedule_draft(db: Session, owner: m.User, asset_id, when: dt.datetime) -> dict:
    asset = promo_agent.get_draft(db, owner, asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Draft not found")
    meta = dict(asset.meta or {})
    meta["scheduled_for"] = when.astimezone(dt.timezone.utc).isoformat()
    meta["agent"] = "orbit"
    asset.meta = meta
    db.commit()
    return queue_out(db, asset)


# ----------------------------------------------------------------- posting
def _post_telegram(text: str) -> str:
    resp = httpx.post(
        f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/sendMessage",
        json={"chat_id": settings.TELEGRAM_CHAT_ID,
              "text": f"{text}\n\n{app_url()}"},
        timeout=20,
    )
    resp.raise_for_status()
    data = resp.json()
    return str((data.get("result") or {}).get("message_id") or "telegram")


def _post_facebook(text: str) -> str:
    resp = httpx.post(
        f"https://graph.facebook.com/v21.0/{settings.FACEBOOK_PAGE_ID}/feed",
        data={"message": text, "link": app_url(),
              "access_token": settings.FACEBOOK_PAGE_ACCESS_TOKEN},
        timeout=20,
    )
    resp.raise_for_status()
    return str(resp.json().get("id") or "facebook")


_POSTERS = {"telegram": _post_telegram, "facebook": _post_facebook}


def publish(db: Session, owner: m.User, asset_id) -> dict:
    """Publish an APPROVED draft.

    Linked platform with an adapter (Telegram/Facebook) -> real post.
    Anything else -> honest "ready to post" with a one-tap share link;
    nothing is claimed posted. Unapproved -> 409, always.
    """
    asset = promo_agent.get_draft(db, owner, asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Draft not found")
    approval = promo_agent.approval_for_asset(db, str(asset.id))
    if not approval or approval.status != "approved":
        raise HTTPException(
            status_code=409,
            detail=("Publishing is blocked: James has not approved this draft yet. "
                    "Approve it in the promo approval queue first — nothing posts "
                    "publicly without explicit approval."),
        )
    meta = dict(asset.meta or {})
    channel = meta.get("channel") or "blog"
    text = (meta.get("text") or "").strip()
    # Idempotent: never post twice, never re-mark a ready-to-post
    # draft. A ready draft may still post later if its channel
    # becomes linked with a real poster.
    state = publish_state(meta)
    if state == "posted_externally":
        return {**queue_out(db, asset),
                "note": "Already posted externally — not posted again."}
    if state == "ready_to_post" and not (
            channel in _POSTERS and platform_linked(channel)):
        return {**queue_out(db, asset),
                "note": "Already ready to post with its share link — "
                        "not marked published until it is actually "
                        "posted externally."}
    posted_externally = False
    external_ref = None
    note = None
    if channel in _POSTERS and platform_linked(channel):
        try:
            external_ref = _POSTERS[channel](text)
            posted_externally = True
            note = f"Posted to your linked {PLATFORMS[channel]['label']} account."
        except Exception as exc:  # honest failure, draft stays ready
            raise HTTPException(
                status_code=502,
                detail=f"{PLATFORMS[channel]['label']} posting failed ({type(exc).__name__}); "
                       "nothing was posted. Check the linked account token in KeyForge/env.",
            )
    elif channel in ("tiktok", "youtube"):
        note = _upload_package(meta)["note"] + " Draft approved and ready to upload."
    elif platform_linked(channel):
        note = (f"{PLATFORMS.get(channel, {}).get('label', channel)} is linked, but automated "
                "posting for it is not wired yet — draft is ready to post with the share link.")
    else:
        note = (f"{PLATFORMS.get(channel, {}).get('label', channel)} is not linked — draft is "
                "ready to post. Use the share link, or link the account (KeyForge/env) "
                "so approved drafts can post automatically.")
    publication = m.Publication(
        campaign_id=asset.campaign_id, channel=channel,
        external_ref=external_ref,
        status="published" if posted_externally else "ready_to_post",
        published_at=_utcnow() if posted_externally else None,
    )
    db.add(publication)
    # Share-link drafts are ready_to_post, NOT published: published /
    # published_at are set only on a real external post.
    meta["publish_state"] = ("posted_externally" if posted_externally
                             else "ready_to_post")
    meta["published"] = posted_externally
    meta["posted_externally"] = posted_externally
    meta["external_ref"] = external_ref
    if posted_externally:
        meta["published_at"] = _utcnow().isoformat()
    else:
        meta.pop("published_at", None)
        meta["ready_to_post_at"] = _utcnow().isoformat()
    asset.meta = meta
    db.add(m.AuditLog(
        user_id=owner.id,
        action=("promo.posted_externally" if posted_externally
                else "promo.ready_to_post"),
                      resource_type="promotional_asset", resource_id=str(asset.id),
                      status="success",
                      details={"channel": channel, "posted_externally": posted_externally,
                               "approval_item_id": str(approval.id)}))
    db.commit()
    return {**queue_out(db, asset), "publication_id": str(publication.id), "note": note}


# ---------------------------------------------------------------- team run
def run_team(db: Session, owner: m.User, count: int | None = None,
             channels: list[str] | None = None, angles: list[str] | None = None,
             campaign_id: str | None = None) -> dict:
    """Spark drafts + Orbit schedules + Echo engagement draft + Lens report.

    Every draft lands in the approval queue. Nothing is published here.
    """
    cfg = get_autopilot(db)
    n = max(1, min(int(count or cfg["posts_per_run"]), 10))
    chans = [c for c in (channels or cfg["channels"]) if c in PLATFORMS] or cfg["channels"]
    angs = [a for a in (angles or cfg["angles"]) if a in ANGLES] or list(ANGLES)
    # Rotate angles by day so autopilot does not repeat the same set daily.
    offset = _utcnow().timetuple().tm_yday % len(angs)
    angs = angs[offset:] + angs[:offset]
    created: list[dict] = []
    base = _utcnow().replace(minute=0, second=0, microsecond=0) + dt.timedelta(hours=1)
    for i in range(n):
        angle = angs[i % len(angs)]
        channel = chans[i % len(chans)]
        draft = promo_agent.draft_promo(
            db, owner, kind="social_post", topic=ANGLES[angle]["topic"],
            channel=channel if channel in promo_agent.CHANNELS else None,
            audience="creators, families, small businesses",
            tone="excited, honest, galaxy-themed",
            campaign_id=campaign_id,
        )
        asset = promo_agent.get_draft(db, owner, draft["id"])
        meta = dict(asset.meta or {})
        meta.update({
            "angle": angle,
            "agent": "spark",
            "channel": channel,  # full platform name even if draft channel was capped
            "scheduled_for": (base + dt.timedelta(hours=6 * i)).isoformat(),
            "scheduled_by": "orbit",
        })
        asset.meta = meta
        db.commit()
        created.append(queue_out(db, asset))
    # Echo: one honest engagement draft (James sends it himself).
    echo = promo_agent.draft_promo(
        db, owner, kind="outreach",
        topic="honest reply templates for people asking what Magic of AI is — invite them to the 7-day free trial, no spam, no fake claims",
        channel=None, audience="people replying to Magic of AI posts",
        tone="friendly and honest", campaign_id=campaign_id,
    )
    echo_asset = promo_agent.get_draft(db, owner, echo["id"])
    emeta = dict(echo_asset.meta or {})
    emeta.update({"angle": "engagement", "agent": "echo"})
    echo_asset.meta = emeta
    db.commit()
    # Spark also makes one ad per run (image post / video ad alternating).
    ad_format = "video_ad" if _utcnow().timetuple().tm_yday % 2 else "image_post"
    ad = create_ad(db, owner, ad_format=ad_format, angle=angs[0],
                   channel=chans[0], campaign_id=campaign_id)
    _stamp_last_run(db)
    return {
        "ad_created": ad,
        "ran_at": _utcnow().isoformat(),
        "agents": [a["name"] for a in TEAM],
        "drafts_created": len(created),
        "drafts": created,
        "engagement_draft": queue_out(db, echo_asset),
        "analytics": analytics(db),
        "approval_required": True,
        "note": ("Team drafted and scheduled into your approval queue. Nothing was "
                 "published — approve drafts to post them (linked platforms post "
                 "automatically; unlinked ones give you a one-tap share link)."),
    }


def generate_campaign(db: Session, owner: m.User, name: str | None = None,
                      angles: list[str] | None = None,
                      channels: list[str] | None = None) -> dict:
    """Promo (lead assistant) builds a campaign + a draft per angle."""
    campaign = m.Campaign(
        name=name or f"Magic of AI promo — {_utcnow().date().isoformat()}",
        status="draft", budget_cents=0, spent_cents=0, owner_id=owner.id,
        meta={"angles": angles or list(ANGLES), "created_by": "promo",
              "paid_spend_cents": 0,
              "note": "Organic only. No paid ads. Every post needs James's approval."},
    )
    db.add(campaign)
    db.flush()
    db.add(m.CampaignApproval(campaign_id=campaign.id, status="pending"))
    db.commit()
    db.refresh(campaign)
    angs = [a for a in (angles or list(ANGLES)) if a in ANGLES]
    run = run_team(db, owner, count=min(len(angs), 10), channels=channels,
                   angles=angs, campaign_id=str(campaign.id))
    return {"campaign": promo_agent.campaign_out(db, campaign), **run}


def analytics(db: Session) -> dict:
    rows = (db.query(m.PromotionalAsset)
            .filter(m.PromotionalAsset.kind == "copy").all())
    counts: dict[str, int] = {}
    for r in rows:
        status = _queue_status(r, promo_agent.approval_for_asset(db, str(r.id)))
        counts[status] = counts.get(status, 0) + 1
    perf = promo_agent.overall_performance(db)
    return {
        "agent": "lens",
        "queue_counts": counts,
        "platforms_linked": [p["platform"] for p in platforms_out() if p["linked"]],
        "platforms_not_linked": [p["platform"] for p in platforms_out() if not p["linked"]],
        "performance": perf,
        "note": ("Real recorded data only. Impressions/clicks appear only when a "
                 "linked platform or tracking supplies them — never invented."),
    }


def team_out(db: Session) -> dict:
    cfg = get_autopilot(db)
    return {
        "assistant": promo_agent.PROMO_PERSONA,
        "team": TEAM,
        "angles": [{"id": k, **v} for k, v in ANGLES.items()],
        "platforms": platforms_out(),
        "autopilot": cfg,
        "analytics": analytics(db),
        "bounds": [
            "Nothing publishes publicly without James's explicit approval.",
            "No spending and no paid ads.",
            "No fake engagement, bots, or spam.",
            "Only accounts James linked himself (OAuth/env) can auto-post; unlinked = ready-to-post drafts with share links.",
            "No social accounts are created for James; no passwords are asked for.",
        ],
    }


def autopilot_tick(db: Session, owner: m.User) -> dict:
    """Cron entry: draft a fresh batch when due; publish due APPROVED
    drafts to linked platforms only. Never publishes unapproved work."""
    cfg = get_autopilot(db)
    if not cfg.get("enabled"):
        return {"ok": True, "ran": False, "reason": "autopilot_disabled"}
    now = _utcnow()
    last = cfg.get("last_run_at")
    due = True
    if last:
        try:
            last_dt = dt.datetime.fromisoformat(str(last).replace("Z", "+00:00"))
            if last_dt.tzinfo is None:
                last_dt = last_dt.replace(tzinfo=dt.timezone.utc)
            due = (now - last_dt) >= dt.timedelta(hours=int(cfg["interval_hours"]))
        except ValueError:
            due = True
    result: dict = {"ok": True, "ran": False, "published": [], "ready_to_post": []}
    if due and cfg.get("auto_draft"):
        run = run_team(db, owner)
        result.update({"ran": True, "drafts_created": run["drafts_created"]})
    # Publish due approved drafts (explicit approval already given).
    for item in list_queue(db, owner, limit=100):
        if item["queue_status"] != "approved_ready":
            continue
        when = item.get("scheduled_for")
        if when:
            try:
                when_dt = dt.datetime.fromisoformat(str(when).replace("Z", "+00:00"))
                if when_dt.tzinfo is None:
                    when_dt = when_dt.replace(tzinfo=dt.timezone.utc)
                if when_dt > now:
                    continue
            except ValueError:
                pass
        published = publish(db, owner, item["id"])
        key = "published" if published["posted_externally"] else "ready_to_post"
        result[key].append({"id": item["id"], "platform": item["platform"],
                            "posted_externally": published["posted_externally"]})
    result["note"] = ("Autopilot drafts + queues automatically; publishing still "
                      "requires James's explicit approval per draft and a linked account.")
    return result


# --------------------------------------------------------------------- ads
AD_FORMATS = ("image_post", "video_ad")


def _ad_links_block() -> str:
    return (f"\n\n📱 App: {app_url()}"
            f"\n🌐 Website: {app_url()}"
            "\n7-day free trial with 15,000 credits · Plans $5/$10/$20/$50/$70/$100 · All sales final (no-refund policy)")


def _storyboard(angle: str) -> list[dict]:
    hook = ANGLES[angle]["hook"]
    topic = ANGLES[angle]["topic"]
    return [
        {"scene": 1, "seconds": "0-3", "visual": "Living 3D galaxy, planets orbiting a glowing sun, camera pushes in",
         "voiceover": hook, "on_screen_text": "Magic of AI"},
        {"scene": 2, "seconds": "3-8", "visual": "Gody the wizard waves his glowing orb staff; maker tiles light up",
         "voiceover": topic, "on_screen_text": "150+ AI makers"},
        {"scene": 3, "seconds": "8-13", "visual": "Quick cuts: movie scene, character sheet, song, comic page being created",
         "voiceover": "Movies, stories, music, comics and characters — from one prompt.",
         "on_screen_text": "Create anything with AI"},
        {"scene": 4, "seconds": "13-18", "visual": "Phone and laptop side by side, same galaxy app, cloud glow",
         "voiceover": "All in the cloud. No device needs to be connected, ever.",
         "on_screen_text": "Cloud network only"},
        {"scene": 5, "seconds": "18-25", "visual": "Wizard logo lockup over nebula, links appear",
         "voiceover": "Start your 7-day free trial with 15,000 credits today.",
         "on_screen_text": f"App + website: {app_url()}"},
    ]


def create_ad(db: Session, owner: m.User, ad_format: str = "image_post",
              angle: str = "makers", channel: str | None = "facebook",
              campaign_id: str | None = None) -> dict:
    """Spark creates an ad (image post or video ad) for app + website.

    Image ads: real generated image via the existing makers image path
    (Pollinations/AI Horde) + ad copy; image failure is labelled
    honestly and the copy draft still queues. Video ads: full script +
    storyboard; rendering is honestly "storyboard_only" until a real
    persistent video render path exists — never claimed rendered.
    Every ad carries the app link and website link, costs $0, and
    waits in the approval queue like every promo draft.
    """
    if ad_format not in AD_FORMATS:
        raise HTTPException(status_code=422, detail=f"ad_format must be one of {list(AD_FORMATS)}")
    if angle not in ANGLES:
        raise HTTPException(status_code=422, detail=f"angle must be one of {list(ANGLES)}")
    if channel and channel not in PLATFORMS:
        raise HTTPException(status_code=422, detail=f"channel must be one of {list(PLATFORMS)}")
    topic = (f"{'video ad script with voiceover lines' if ad_format == 'video_ad' else 'ad post copy'} "
             f"for Magic of AI app and website: {ANGLES[angle]['topic']}. "
             "Include the call to action: start the 7-day free trial with 15,000 credits.")
    draft = promo_agent.draft_promo(
        db, owner, kind="ad_idea", topic=topic,
        channel=channel if channel in promo_agent.CHANNELS else None,
        audience="creators, families, small businesses",
        tone="excited, honest, galaxy-themed", campaign_id=campaign_id,
    )
    asset = promo_agent.get_draft(db, owner, draft["id"])
    meta = dict(asset.meta or {})
    meta.update({
        "angle": angle, "agent": "spark", "channel": channel,
        "ad_format": ad_format,
        "app_link": app_url(), "website_link": app_url(),
        "ad_spend_cents": 0,
        "upload_package": _upload_package(meta) if channel in ("tiktok", "youtube") else None,
        "text": (meta.get("text") or "").rstrip() + _ad_links_block(),
    })
    if ad_format == "image_post":
        try:
            from core import makers as _makers
            creation = _makers.generate_image(
                db, owner, kind="flyer",
                prompt=(f"Magic of AI advertisement: realistic cinematic wizard with glowing orb staff, "
                        f"living galaxy with planets orbiting a sun, {ANGLES[angle]['label']}, epic violet and cyan"),
                title=f"Magic of AI ad — {ANGLES[angle]['label']}",
                meta={"promo_asset_id": str(asset.id), "angle": angle},
            )
            meta["image_creation_id"] = str(creation.id)
            meta["image_provider"] = creation.provider
            meta["image_url"] = creation.provider_url
            meta["render_status"] = "image_generated"
        except Exception as exc:  # honest label, copy still queues
            meta["image_error"] = f"Image generation failed ({type(exc).__name__}); ad copy is ready, retry image later."
            meta["render_status"] = "image_failed"
    else:
        meta["storyboard"] = _storyboard(angle)
        meta["render_status"] = "storyboard_only"
        meta["render_note"] = ("Script + storyboard ready. Persistent video rendering is a known "
                               "limit — render in the TV/Movie studio makers; never claimed rendered.")
    asset.meta = meta
    # Approval item title/detail should say AD clearly for the button queue.
    approval = promo_agent.approval_for_asset(db, str(asset.id))
    if approval:
        approval.title = f"Approve ad ({ad_format.replace('_', ' ')}): {ANGLES[angle]['label']} — {channel or 'no channel'}"
        approval.detail = ("Promo agent team created this ad for the app and website (both links in the copy). "
                           "Approve to allow publishing; reject to discard. $0 ad spend — no paid campaign.")
        payload = dict(approval.payload or {})
        payload.update({"ad_format": ad_format, "angle": angle, "agent": "spark",
                        "app_link": app_url(), "website_link": app_url()})
        approval.payload = payload
    db.commit()
    return queue_out(db, asset)


def _upload_package(meta: dict) -> dict:
    """Ready-to-upload package for TikTok / YouTube (Shorts/video).

    Official-API posting needs James's linked account (TikTok Content
    Posting API / YouTube Data API OAuth) AND a rendered video file.
    Video ads are storyboard-only until rendering exists, and TikTok
    unaudited apps post privately/draft-only — so this package is the
    honest deliverable: title, caption/description, hashtags, links.
    """
    channel = meta.get("channel")
    angle = meta.get("angle") or "makers"
    hook = ANGLES.get(angle, {}).get("hook", "Magic of AI")
    hashtags = "#MagicOfAI #AI #GalaxyAI #AICreator #FreeTrial"
    caption = f"{hook} {(meta.get('text') or '').strip()[:300]} {hashtags}"
    return {
        "platform": channel,
        "title": f"{hook} | Magic of AI"[:100],
        "caption": caption,
        "description": (meta.get("text") or SHARE_TEXT) + _ad_links_block(),
        "hashtags": hashtags.split(),
        "app_link": app_url(),
        "website_link": app_url(),
        "storyboard": meta.get("storyboard"),
        "video_file_ready": bool(meta.get("video_file_url")),
        "status": "ready_to_upload",
        "note": (
            "TikTok: unaudited Content Posting API apps post privately/to drafts only until TikTok audits the app. "
            "Link your account (TIKTOK_ACCESS_TOKEN) and approve here first; until a rendered video file exists, upload the package manually."
            if channel == "tiktok" else
            "YouTube: uploads use the YouTube Data API with your linked channel (YOUTUBE_ACCESS_TOKEN) and need a rendered video file. "
            "Approve here first; until rendering exists, upload the Shorts/video package manually."
        ),
    }
