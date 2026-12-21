"""Promoting Assistant + Promoting Agent — marketing/promotion workforce member.

Distinct persona from the wizard assistant: this agent only drafts and plans
promotion. It never posts anything publicly and never buys ads.

Approval gate (hard rule): every draft creates a pending ``ApprovalItem``
(kind ``promo_publish``). :func:`publish_draft` refuses — 409 — until the
owner approves that item via ``PATCH /owner/approvals/{id}``. Even after
approval, no external channel is connected, so publishing only records a
``Publication`` row; the response says plainly that nothing was posted to an
external service (``posted_externally: False``).

Drafting goes through the model gateway (``core.gateway.route_job``,
job_type ``draft``): real text when a provider key is configured, honestly
labelled ``[STUB]`` output otherwise. The gateway also writes the would-be
cost to the cost ledger.

Tier gates (server-side, enforced in the router via :func:`check_promo_cap`
and :func:`allowed_kinds_for_tier`):
- Starter ($5/mo): basic kinds only, 5 drafts/day.
- Creator ($10/mo) / trial: all kinds, 50 drafts/day, full calendar.
- Owner: everything, uncapped.
- Free (no plan/trial): no promo drafting (403).

No new tables: drafts live in ``promotional_assets`` (kind ``copy``,
text in ``meta``), campaigns in ``campaigns``, performance in
``campaign_performance`` / ``campaign_events``.
"""

from __future__ import annotations

import datetime as dt

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

import db_models as m

from core import gateway, plans

# ------------------------------------------------------------------- persona
PROMO_PERSONA: dict = {
    "id": "promoting-assistant",
    "name": "Promo",
    "title": "James's Personal Promoting Assistant",
    "role_key": "promoting_assistant",
    "specialty": "promotion & marketing",
    "tagline": "James's personal promoting assistant — leads the promo agent team (Spark, Orbit, Echo, Lens). Nothing goes public without your approval.",
    "greeting": (
        "Hi, I'm Promo, your promoting assistant. Tell me what to promote — "
        "a feature, a launch, a sale — and I'll draft the post, ad idea or "
        "announcement and plan when and where it goes out. Everything I draft "
        "waits for your approval before anything is published, and I never buy ads."
    ),
    "system_prompt": (
        "You are Promo, the Promoting Assistant for 'Magic of AI', an AI creator "
        "platform where anyone can make movies, stories, music, comics, games and "
        "characters with AI. You draft promotion copy: social posts, app-store copy, "
        "ad ideas, SEO titles and descriptions, launch announcements and outreach "
        "messages. Keep copy short, honest and specific — never invent features, "
        "prices, reviews or user counts. Prices are Starter $5/month, Creator "
        "$10/month, Pro $20/month, Studio $50/month, Universe $70/month "
        "(everything in the app + website, highest caps); 7-day free trial with "
        "15,000 credits (same as Universe $70); monthly credits per tier; Buy "
        "Credits in-app; no-refund policy; cloud network only; owner free "
        "forever. Never claim a post was "
        "published and never promise paid-ad spend."
    ),
    "capabilities": [
        "Draft social posts, app-store copy, ad ideas, SEO titles/descriptions",
        "Draft launch announcements and outreach messages",
        "Build a promotion calendar (what to post, where, when)",
        "Track campaign performance from real campaign data only",
        "Everything waits for owner approval before publishing",
    ],
    "works_with": "wizard-assistant",
    "note": "Drafts and plans only. No public posting and no paid ads without explicit owner approval outside this agent.",
}

DRAFT_KINDS = (
    "social_post",
    "app_store_copy",
    "ad_idea",
    "seo_title",
    "seo_description",
    "launch_announcement",
    "outreach",
    "campaign_brief",
)

#: Starter gets the basic kinds only; Creator/trial/owner get all kinds.
STARTER_KINDS = frozenset({"social_post", "seo_title", "seo_description"})

CHANNELS = ("x", "instagram", "facebook", "tiktok", "youtube", "whatsapp", "telegram",
            "reddit", "linkedin", "pinterest", "email", "app_store", "blog")

#: Drafts per day by tier (None = uncapped).
DRAFT_CAPS: dict[str, int | None] = {
    "starter": 5,
    "creator": 50,
    "pro": 100,
    "studio": 200,
    "universe": 400,
    "trial": 10,
    "owner": None,
    "free": 0,
}

#: Max calendar weeks a tier may plan in one call.
CALENDAR_WEEKS: dict[str, int] = {"starter": 1, "creator": 4, "pro": 8, "studio": 12, "universe": 16, "trial": 2, "owner": 12, "free": 0}

_KIND_LABELS = {
    "social_post": "Social post",
    "app_store_copy": "App-store copy",
    "ad_idea": "Ad idea",
    "seo_title": "SEO title",
    "seo_description": "SEO description",
    "launch_announcement": "Launch announcement",
    "outreach": "Outreach message",
    "campaign_brief": "Campaign brief",
}


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _today_start() -> dt.datetime:
    return _utcnow().replace(hour=0, minute=0, second=0, microsecond=0)


# -------------------------------------------------------------- tier gating
def allowed_kinds_for_tier(tier: str) -> list[str]:
    if tier in ("creator", "pro", "studio", "universe", "trial", "owner"):
        return list(DRAFT_KINDS)
    if tier == "starter":
        return sorted(STARTER_KINDS)
    return []


def draft_cap_for_tier(tier: str) -> int | None:
    return DRAFT_CAPS.get(tier, 0)


def drafts_today(db: Session, user: m.User) -> int:
    """Drafts this user created today (PromotionalAsset rows, kind=copy)."""
    rows = (
        db.query(m.PromotionalAsset)
        .filter(
            m.PromotionalAsset.kind == "copy",
            m.PromotionalAsset.created_at >= _today_start(),
        )
        .all()
    )
    return sum(1 for r in rows if (r.meta or {}).get("user_id") == str(user.id))


def check_promo_cap(db: Session, user: m.User, kind: str) -> str:
    """Enforce tier gate + kind gate + daily cap. Returns the tier. Raises 403/429."""
    tier = plans.get_user_tier(db, user)
    if tier == "free":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Promo drafting needs a plan — start the 7-day free trial or pick Starter ($5/mo).",
        )
    if kind not in allowed_kinds_for_tier(tier):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Draft kind '{kind}' needs the Creator plan ($10/mo). Starter covers: {', '.join(sorted(STARTER_KINDS))}.",
        )
    cap = draft_cap_for_tier(tier)
    if cap is not None and drafts_today(db, user) >= cap:
        raise HTTPException(
            status_code=429,
            detail=f"Daily promo-draft cap reached ({cap}/day on {tier}). Creator ($10/mo) raises it to 50/day.",
        )
    return tier


# ------------------------------------------------------------------ drafting
def _draft_prompt(kind: str, topic: str, channel: str | None, audience: str | None,
                  tone: str | None) -> str:
    label = _KIND_LABELS.get(kind, kind)
    prompt = f"Write a {_KIND_LABELS.get(kind, kind).lower()} for Magic of AI about: {topic}."
    if channel:
        prompt += f" Channel: {channel}."
    if audience:
        prompt += f" Audience: {audience}."
    if tone:
        prompt += f" Tone: {tone}."
    if kind == "seo_title":
        prompt += " Reply with a single title under 60 characters."
    elif kind == "seo_description":
        prompt += " Reply with a single meta description under 160 characters."
    elif kind == "social_post":
        prompt += " Keep it under 280 characters, with at most 3 hashtags."
    elif kind == "app_store_copy":
        prompt += " Include a one-line tagline plus three short feature bullets."
    return prompt


def draft_promo(
    db: Session,
    user: m.User,
    kind: str,
    topic: str,
    channel: str | None = None,
    audience: str | None = None,
    tone: str | None = None,
    campaign_id: str | None = None,
) -> dict:
    """Draft promotion copy via the gateway; store + create a pending approval.

    Returns the draft with ``approval_item_id`` and ``publish_blocked: True``.
    Raises 403/429 from :func:`check_promo_cap`, 422 for a bad kind/channel.
    """
    if kind not in DRAFT_KINDS:
        raise HTTPException(status_code=422, detail=f"kind must be one of {list(DRAFT_KINDS)}")
    if channel and channel not in CHANNELS:
        raise HTTPException(status_code=422, detail=f"channel must be one of {list(CHANNELS)}")
    tier = check_promo_cap(db, user, kind)

    campaign_uuid = None
    if campaign_id:
        try:
            from core.ids import as_uuid

            campaign_uuid = as_uuid(campaign_id)
        except ValueError:
            raise HTTPException(status_code=404, detail="Campaign not found")
        if not db.get(m.Campaign, campaign_uuid):
            raise HTTPException(status_code=404, detail="Campaign not found")

    prompt = _draft_prompt(kind, topic, channel, audience, tone)
    try:
        result = gateway.route_job(db, user, job_type="draft", tier="standard", prompt=prompt)
    except gateway.GatewayError as exc:
        raise gateway.to_http_error(exc)
    text = str(result.get("output") or "").strip()
    stub = bool(result.get("stub", True))

    asset = m.PromotionalAsset(
        campaign_id=campaign_uuid,
        kind="copy",
        name=f"{_KIND_LABELS[kind]}: {topic[:80]}",
        url=None,
        meta={
            "draft_kind": kind,
            "channel": channel,
            "topic": topic,
            "audience": audience,
            "tone": tone,
            "text": text,
            "stub": stub,
            "provider": result.get("provider"),
            "model": result.get("model"),
            "cost_cents": result.get("cost_cents", 0),
            "user_id": str(user.id),
            "tier": tier,
            "published": False,
        },
    )
    db.add(asset)
    db.flush()

    approval = m.ApprovalItem(
        title=f"Publish promo: {_KIND_LABELS[kind]} — {topic[:60]}",
        kind="promo_publish",
        status="pending",
        risk="low",
        detail=(
            f"Promoting Assistant drafted a {_KIND_LABELS[kind].lower()} "
            f"({('channel ' + channel) if channel else 'no channel yet'}). "
            "Approve to allow publishing; nothing is posted until you approve."
        ),
        payload={
            "asset_id": str(asset.id),
            "draft_kind": kind,
            "channel": channel,
            "campaign_id": str(campaign_uuid) if campaign_uuid else None,
        },
        requested_by=user.email,
    )
    db.add(approval)
    db.commit()
    db.refresh(asset)
    db.refresh(approval)
    from . import approvals as _approvals
    _approvals.notify_owner(db, f"Approval needed: {approval.title}",
                            "Promo draft is waiting on the approval board; "
                            "nothing is posted until you approve.")
    return draft_out(db, asset, approval_id=str(approval.id))


def draft_out(db: Session, asset: m.PromotionalAsset, approval_id: str | None = None) -> dict:
    meta = asset.meta or {}
    approval_obj: m.ApprovalItem | None = None
    if approval_id:
        try:
            from core.ids import as_uuid

            approval_obj = db.get(m.ApprovalItem, as_uuid(approval_id))
        except ValueError:
            approval_obj = None
    if approval_obj is None:
        approval_obj = approval_for_asset(db, str(asset.id))
        approval_id = str(approval_obj.id) if approval_obj else None
    return {
        "id": str(asset.id),
        "kind": meta.get("draft_kind"),
        "channel": meta.get("channel"),
        "topic": meta.get("topic"),
        "text": meta.get("text"),
        "stub": bool(meta.get("stub", True)),
        "provider": meta.get("provider"),
        "model": meta.get("model"),
        "cost_cents": meta.get("cost_cents", 0),
        "campaign_id": str(asset.campaign_id) if asset.campaign_id else None,
        # Only a real external post is "published"; share-link
        # drafts are ready_to_post (see promo_team.publish_state).
        "published": bool(meta.get("posted_externally", False)),
        "posted_externally": bool(meta.get("posted_externally", False)),
        "publish_state": ("posted_externally"
                          if meta.get("posted_externally")
                          else "ready_to_post"
                          if meta.get("publish_state") == "ready_to_post"
                          or meta.get("published")
                          else "not_published"),
        "approval_item_id": approval_id,
        "approval_status": approval_obj.status if approval_obj else None,
        "publish_blocked": not (approval_obj and approval_obj.status == "approved"),
        "created_at": asset.created_at.isoformat() if asset.created_at else None,
    }


def list_drafts(db: Session, user: m.User, limit: int = 50) -> list[dict]:
    rows = (
        db.query(m.PromotionalAsset)
        .filter(m.PromotionalAsset.kind == "copy")
        .order_by(m.PromotionalAsset.created_at.desc())
        .limit(500)
        .all()
    )
    mine = [r for r in rows if (r.meta or {}).get("user_id") == str(user.id)]
    if plans.is_owner(user):
        mine = rows  # owner sees every draft
    return [draft_out(db, r) for r in mine[:limit]]


def get_draft(db: Session, user: m.User, asset_id) -> m.PromotionalAsset | None:
    from core.ids import as_uuid
    try:
        asset = db.get(m.PromotionalAsset, as_uuid(asset_id))
    except ValueError:
        return None
    if not asset or asset.kind != "copy":
        return None
    if not plans.is_owner(user) and (asset.meta or {}).get("user_id") != str(user.id):
        return None
    return asset


def approval_for_asset(db: Session, asset_id: str) -> m.ApprovalItem | None:
    items = (
        db.query(m.ApprovalItem)
        .filter(m.ApprovalItem.kind == "promo_publish")
        .order_by(m.ApprovalItem.created_at.desc())
        .all()
    )
    for item in items:
        if (item.payload or {}).get("asset_id") == asset_id:
            return item
    return None


def publish_draft(db: Session, user: m.User, asset_id) -> dict:
    """Publish a draft — ONLY if its approval item is approved.

    No external channel is connected, so this records a ``Publication`` row
    and marks the draft published; it does not post anywhere externally.
    Returns 409 while the approval is still pending/rejected.
    """
    asset = get_draft(db, user, asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Draft not found")
    approval = approval_for_asset(db, str(asset.id))
    if not approval or approval.status != "approved":
        raise HTTPException(
            status_code=409,
            detail=(
                "Publishing is blocked: this draft has not been approved yet. "
                f"Approval item {approval.id if approval else 'missing'} is "
                f"{approval.status if approval else 'missing'} — approve it at "
                "PATCH /owner/approvals/{id} first."
            ),
        )
    meta = dict(asset.meta or {})
    channel = meta.get("channel") or "web"
    publication = m.Publication(
        campaign_id=asset.campaign_id,
        channel=channel,
        external_ref=None,
        status="published",
        published_at=_utcnow(),
    )
    db.add(publication)
    meta["published"] = True
    meta["published_at"] = _utcnow().isoformat()
    asset.meta = meta
    db.add(
        m.AuditLog(
            user_id=user.id,
            action="promo.published",
            resource_type="promotional_asset",
            resource_id=str(asset.id),
            status="success",
            details={"channel": channel, "approval_item_id": str(approval.id)},
        )
    )
    db.commit()
    db.refresh(publication)
    return {
        **draft_out(db, asset),
        "publication_id": str(publication.id),
        "posted_externally": False,
        "note": (
            "Recorded as published in Magic of AI only. No social/email/app-store "
            "channel is connected, so nothing was posted to any external service."
        ),
    }


# ------------------------------------------------------------------ campaigns
def campaign_out(db: Session, campaign: m.Campaign) -> dict:
    perf = campaign_performance(db, campaign.id)
    return {
        "id": str(campaign.id),
        "name": campaign.name,
        "status": campaign.status,
        "budget_cents": campaign.budget_cents,
        "spent_cents": campaign.spent_cents,
        "starts_at": campaign.starts_at.isoformat() if campaign.starts_at else None,
        "ends_at": campaign.ends_at.isoformat() if campaign.ends_at else None,
        "meta": campaign.meta,
        "created_at": campaign.created_at.isoformat() if campaign.created_at else None,
        "performance": perf,
    }


def campaign_performance(db: Session, campaign_id) -> dict:
    """Aggregate real performance rows only — zeros when no data exists."""
    rows = (
        db.query(m.CampaignPerformance)
        .filter(m.CampaignPerformance.campaign_id == campaign_id)
        .order_by(m.CampaignPerformance.date.asc())
        .all()
    )
    totals = {
        "impressions": sum(r.impressions for r in rows),
        "clicks": sum(r.clicks for r in rows),
        "registrations": sum(r.registrations for r in rows),
        "trial_starts": sum(r.trial_starts for r in rows),
        "paid_conversions": sum(r.paid_conversions for r in rows),
        "spend_cents": sum(r.spend_cents for r in rows),
        "revenue_cents": sum(r.revenue_cents for r in rows),
    }
    clicks = totals["clicks"]
    totals["ctr_pct"] = round(100.0 * clicks / totals["impressions"], 2) if totals["impressions"] else 0.0
    totals["conversion_rate_pct"] = (
        round(100.0 * totals["paid_conversions"] / clicks, 2) if clicks else 0.0
    )
    totals["cost_per_acquisition_cents"] = (
        round(totals["spend_cents"] / totals["paid_conversions"])
        if totals["paid_conversions"]
        else None
    )
    return {
        **totals,
        "days_recorded": len(rows),
        "has_data": len(rows) > 0,
        "note": (
            "Real campaign data only."
            if rows
            else "No performance data recorded yet — metrics appear only when real analytics or a connected provider supplies them; nothing is invented."
        ),
        "by_day": [
            {
                "date": str(r.date),
                "impressions": r.impressions,
                "clicks": r.clicks,
                "registrations": r.registrations,
                "trial_starts": r.trial_starts,
                "paid_conversions": r.paid_conversions,
                "spend_cents": r.spend_cents,
                "revenue_cents": r.revenue_cents,
            }
            for r in rows
        ],
    }


def overall_performance(db: Session) -> dict:
    campaigns = db.query(m.Campaign).order_by(m.Campaign.created_at.desc()).all()
    totals = {"impressions": 0, "clicks": 0, "registrations": 0, "trial_starts": 0,
              "paid_conversions": 0, "spend_cents": 0, "revenue_cents": 0}
    for c in campaigns:
        perf = campaign_performance(db, c.id)
        for key in totals:
            totals[key] += perf[key]
    totals["ctr_pct"] = round(100.0 * totals["clicks"] / totals["impressions"], 2) if totals["impressions"] else 0.0
    totals["conversion_rate_pct"] = (
        round(100.0 * totals["paid_conversions"] / totals["clicks"], 2) if totals["clicks"] else 0.0
    )
    return {
        **totals,
        "campaigns": len(campaigns),
        "has_data": any(totals[k] for k in ("impressions", "clicks", "registrations", "paid_conversions")),
    }


# ------------------------------------------------------------------ calendar
_CALENDAR_SLOTS: list[tuple[int, str, str]] = [
    # (weekday Mon=0, channel, draft kind)
    (0, "x", "social_post"),
    (1, "instagram", "social_post"),
    (2, "tiktok", "social_post"),
    (3, "blog", "seo_title"),
    (4, "youtube", "launch_announcement"),
    (5, "facebook", "social_post"),
    (6, "email", "outreach"),
]

_DEFAULT_THEMES = [
    "Create a movie with AI in minutes",
    "Turn a story idea into a character sheet",
    "Make music, comics and games — no experience needed",
    "Your characters, your worlds, your stories",
    "From idea to finished video with Magic of AI",
    "Try free for 7 days — Starter $5/mo, Creator $10/mo, Pro $20/mo, Studio $50/mo, Universe $70/mo (everything)",
]


def build_calendar(
    db: Session,
    user: m.User,
    weeks: int = 1,
    start_date: dt.date | None = None,
    themes: list[str] | None = None,
    campaign_id: str | None = None,
) -> dict:
    """Deterministic promotion calendar (template slots, not AI-generated).

    Starter: max 1 week; trial: 2; Creator: 4; owner: 12. No spend is ever
    scheduled — every slot is organic copy; paid ads are out of scope.
    """
    tier = plans.get_user_tier(db, user)
    max_weeks = CALENDAR_WEEKS.get(tier, 0)
    if max_weeks == 0:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Promotion planning needs a plan — start the 7-day free trial or pick Starter ($5/mo).",
        )
    weeks = max(1, min(int(weeks), max_weeks))
    base = start_date or _utcnow().date()
    # Start on the Monday of the base week.
    monday = base - dt.timedelta(days=base.weekday())
    theme_list = [t for t in (themes or []) if t.strip()] or _DEFAULT_THEMES
    entries: list[dict] = []
    for week in range(weeks):
        for weekday, channel, kind in _CALENDAR_SLOTS:
            day = monday + dt.timedelta(days=week * 7 + weekday)
            theme = theme_list[(week * len(_CALENDAR_SLOTS) + weekday) % len(theme_list)]
            entries.append({
                "date": day.isoformat(),
                "weekday": day.strftime("%A"),
                "channel": channel,
                "kind": kind,
                "topic": theme,
                "status": "planned",
                "note": "Draft first, owner approves, then publish — nothing posts automatically.",
            })
    result: dict = {
        "weeks": weeks,
        "tier": tier,
        "starts_on": monday.isoformat(),
        "entries": entries,
        "channels": sorted({e["channel"] for e in entries}),
        "paid_spend_cents": 0,
        "note": "Organic-only calendar. No paid ads are scheduled or bought by this agent.",
    }
    if campaign_id:
        try:
            from core.ids import as_uuid

            campaign = db.get(m.Campaign, as_uuid(campaign_id))
        except ValueError:
            campaign = None
        if campaign and (plans.is_owner(user) or campaign.owner_id == user.id):
            meta = dict(campaign.meta or {})
            meta["calendar"] = entries
            campaign.meta = meta
            db.commit()
            result["campaign_id"] = str(campaign.id)
            result["saved_to_campaign"] = True
    return result
