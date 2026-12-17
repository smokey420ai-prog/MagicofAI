"""Promoting Assistant router — drafts, campaigns, calendar, performance.

Approval gate: drafting creates a pending ``ApprovalItem`` (kind
``promo_publish``); ``POST /promo/drafts/{id}/publish`` returns 409 until
the owner approves it. Nothing is posted publicly and no paid ads are ever
bought — this agent only drafts and plans.

OWNER-ONLY (owner decision Dec 7, 2026): agents are invisible to
everyone except the owner. Every endpoint here requires ``require_owner``
(403 for non-owners). The owner is uncapped on kinds, drafts/day and
calendar weeks (see ``core.promo_agent`` caps for tier ``owner``).
Campaign create/control is owner-only (§52.1 campaign manager).
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import plans, promo_agent
from core.deps import get_db
from core.ids import as_uuid
from core.security import require_owner

router = APIRouter(prefix="/promo", tags=["promo"])


class DraftIn(BaseModel):
    kind: str = Field(default="social_post")
    topic: str = Field(min_length=1, max_length=500)
    channel: str | None = None
    audience: str | None = None
    tone: str | None = None
    campaign_id: str | None = None


class CalendarIn(BaseModel):
    weeks: int = Field(default=1, ge=1, le=12)
    start_date: str | None = None  # YYYY-MM-DD
    themes: list[str] | None = None
    campaign_id: str | None = None


class CampaignIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    budget_cents: int = Field(default=0, ge=0)
    starts_at: str | None = None
    ends_at: str | None = None
    meta: dict | None = None


class CampaignUpdate(BaseModel):
    status: str | None = None  # draft|approved|paused|stopped|completed
    budget_cents: int | None = None
    name: str | None = None


def _uuid_or_404(raw: str):
    try:
        return as_uuid(raw)
    except ValueError:
        raise HTTPException(status_code=404, detail="Not found")


# ------------------------------------------------------------------ persona
@router.get("/persona")
def persona(owner: m.User = Depends(require_owner)):
    """The Promoting Assistant's persona card — a distinct agent the user
    can talk to, separate from the wizard assistant."""
    return promo_agent.PROMO_PERSONA


@router.get("/capabilities")
def capabilities(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    tier = plans.get_user_tier(db, owner)
    return {
        "persona": promo_agent.PROMO_PERSONA,
        "tier": tier,
        "allowed_kinds": promo_agent.allowed_kinds_for_tier(tier),
        "drafts_per_day": promo_agent.draft_cap_for_tier(tier),
        "drafts_today": promo_agent.drafts_today(db, owner),
        "max_calendar_weeks": promo_agent.CALENDAR_WEEKS.get(tier, 0),
        "channels": list(promo_agent.CHANNELS),
        "approval_gate": "Every draft needs owner approval (ApprovalItem kind=promo_publish) before it can be published. No paid ads are ever bought.",
    }


# ------------------------------------------------------------------- drafts
@router.post("/drafts", status_code=201)
def create_draft(payload: DraftIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return promo_agent.draft_promo(
        db, owner, kind=payload.kind, topic=payload.topic, channel=payload.channel,
        audience=payload.audience, tone=payload.tone, campaign_id=payload.campaign_id,
    )


@router.get("/drafts")
def list_drafts(
    limit: int = Query(default=20, ge=1, le=100),
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    return promo_agent.list_drafts(db, owner, limit=limit)


@router.get("/drafts/{draft_id}")
def get_draft(draft_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    asset = promo_agent.get_draft(db, owner, _uuid_or_404(draft_id))
    if not asset:
        raise HTTPException(status_code=404, detail="Draft not found")
    return promo_agent.draft_out(db, asset)


@router.post("/drafts/{draft_id}/publish")
def publish_draft(draft_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Publish a draft. Blocked (409) until its approval item is approved
    by the owner at PATCH /owner/approvals/{id}."""
    return promo_agent.publish_draft(db, owner, _uuid_or_404(draft_id))


# ----------------------------------------------------------------- calendar
@router.post("/calendar")
def plan_calendar(payload: CalendarIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    start = None
    if payload.start_date:
        try:
            start = dt.date.fromisoformat(payload.start_date)
        except ValueError:
            raise HTTPException(status_code=422, detail="start_date must be YYYY-MM-DD")
    return promo_agent.build_calendar(
        db, owner, weeks=payload.weeks, start_date=start,
        themes=payload.themes, campaign_id=payload.campaign_id,
    )


# ---------------------------------------------------------------- campaigns
@router.post("/campaigns", status_code=201)
def create_campaign(payload: CampaignIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    def _parse(raw: str | None):
        if not raw:
            return None
        try:
            return dt.datetime.fromisoformat(raw.replace("Z", "+00:00"))
        except ValueError:
            raise HTTPException(status_code=422, detail="starts_at/ends_at must be ISO datetimes")
    campaign = m.Campaign(
        name=payload.name, status="draft", budget_cents=payload.budget_cents,
        spent_cents=0, owner_id=owner.id, starts_at=_parse(payload.starts_at),
        ends_at=_parse(payload.ends_at), meta=payload.meta,
    )
    db.add(campaign)
    db.flush()  # assign campaign.id before linking the approval row
    db.add(m.CampaignApproval(campaign_id=campaign.id, status="pending"))
    db.commit()
    db.refresh(campaign)
    return promo_agent.campaign_out(db, campaign)


@router.get("/campaigns")
def list_campaigns(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    rows = db.query(m.Campaign).order_by(m.Campaign.created_at.desc()).all()
    return [promo_agent.campaign_out(db, c) for c in rows]


@router.get("/campaigns/{campaign_id}")
def get_campaign(campaign_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    campaign = db.get(m.Campaign, _uuid_or_404(campaign_id))
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return promo_agent.campaign_out(db, campaign)


@router.patch("/campaigns/{campaign_id}")
def update_campaign(
    campaign_id: str, payload: CampaignUpdate,
    owner: m.User = Depends(require_owner), db: Session = Depends(get_db),
):
    campaign = db.get(m.Campaign, _uuid_or_404(campaign_id))
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    if payload.status is not None:
        if payload.status not in ("draft", "approved", "paused", "stopped", "completed"):
            raise HTTPException(status_code=422, detail="invalid status")
        campaign.status = payload.status
    if payload.budget_cents is not None:
        if payload.budget_cents < 0:
            raise HTTPException(status_code=422, detail="budget_cents must be >= 0")
        campaign.budget_cents = payload.budget_cents
    if payload.name is not None:
        campaign.name = payload.name
    db.commit()
    db.refresh(campaign)
    return promo_agent.campaign_out(db, campaign)


@router.get("/performance")
def performance(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Overall campaign performance — real recorded data only, never invented."""
    return promo_agent.overall_performance(db)
