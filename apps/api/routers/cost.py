"""Cost router (§74) — usage metering, budgets, quotas.

All amounts are would-be STUB costs in cents from ``cost_records``; no real
provider charges exist. Regular users see only their own usage; the owner
may pass ``user_id`` to inspect any user.
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

import db_models as m

from core import gateway, plans
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user
from schemas.cost import BudgetIn, BudgetOut, QuotaStatusOut, UsageSummaryOut

router = APIRouter(prefix="/cost", tags=["cost"])


def _resolve_user(db: Session, current: m.User, user_id: str | None) -> m.User:
    if not user_id:
        return current
    if not plans.is_owner(current):
        raise HTTPException(status_code=403, detail="Only the owner can inspect another user's usage")
    try:
        target = db.get(m.User, as_uuid(user_id))
    except ValueError:
        target = None
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    return target


@router.get("/usage", response_model=UsageSummaryOut)
def get_usage(
    user_id: str | None = None,
    project_id: str | None = None,
    studio: str | None = None,
    days: int = Query(default=30, ge=1, le=365),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = _resolve_user(db, user, user_id)
    since = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)
    query = db.query(m.CostRecord).filter(
        m.CostRecord.user_id == target.id,
        m.CostRecord.created_at >= since,
    )
    if project_id:
        query = query.filter(m.CostRecord.project_id == project_id)
    if studio:
        query = query.filter(m.CostRecord.studio == studio)
    rows = query.all()
    total = sum(r.cost_cents for r in rows)
    by_provider: dict[str, int] = {}
    by_job_type: dict[str, int] = {}
    by_day: dict[str, int] = {}
    for r in rows:
        by_provider[r.provider] = by_provider.get(r.provider, 0) + r.cost_cents
        by_job_type[r.job_type] = by_job_type.get(r.job_type, 0) + r.cost_cents
        day = r.created_at.strftime("%Y-%m-%d")
        by_day[day] = by_day.get(day, 0) + r.cost_cents
    return UsageSummaryOut(
        total_cents=total, job_count=len(rows),
        by_provider=by_provider, by_job_type=by_job_type, by_day=by_day, days=days,
    )


@router.get("/budgets", response_model=list[BudgetOut])
def list_budgets(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    if plans.is_owner(user):
        query = db.query(m.BudgetPolicy)
    else:
        query = db.query(m.BudgetPolicy).filter(
            (m.BudgetPolicy.scope == "global")
            | ((m.BudgetPolicy.scope == "user") & (m.BudgetPolicy.scope_id == str(user.id)))
        )
    return query.filter(m.BudgetPolicy.is_active.is_(True)).order_by(m.BudgetPolicy.created_at.asc()).all()


@router.post("/budgets", response_model=BudgetOut, status_code=201)
def create_budget(payload: BudgetIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.scope not in ("user", "project", "global"):
        raise HTTPException(status_code=422, detail="scope must be user | project | global")
    if not plans.is_owner(user):
        # Regular users may only cap themselves.
        if payload.scope != "user" or payload.scope_id not in (None, str(user.id)):
            raise HTTPException(status_code=403, detail="Only the owner can create budgets for other scopes")
        payload.scope_id = str(user.id)
    row = m.BudgetPolicy(
        scope=payload.scope,
        scope_id=payload.scope_id,
        period=payload.period,
        cap_cents=payload.cap_cents,
        alert_threshold_pct=payload.alert_threshold_pct,
        is_active=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.get("/quotas", response_model=QuotaStatusOut)
def get_quotas(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    tier = plans.get_user_tier(db, user)
    limits = plans.limits_for_tier(tier)
    jobs_used = gateway.daily_job_count(db, user.id)
    cost_used = gateway.daily_cost_cents(db, user.id)
    cost_limit = limits.get("daily_cost_cents")
    today = dt.datetime.now(dt.timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    image_today = db.query(m.ProviderUsage).filter(
        m.ProviderUsage.user_id == user.id,
        m.ProviderUsage.job_type == "image",
        m.ProviderUsage.created_at >= today,
    ).count()
    music_today = db.query(m.ProviderUsage).filter(
        m.ProviderUsage.user_id == user.id,
        m.ProviderUsage.job_type == "music",
        m.ProviderUsage.created_at >= today,
    ).count()
    warned = db.query(m.QuotaEvent).filter(
        m.QuotaEvent.user_id == user.id,
        m.QuotaEvent.quota_type == "daily_cost",
        m.QuotaEvent.event == "warning",
        m.QuotaEvent.created_at >= today,
    ).first()
    return QuotaStatusOut(
        tier=tier,
        daily_jobs_used=jobs_used,
        daily_jobs_limit=limits.get("daily_jobs"),
        daily_cost_cents_used=cost_used,
        daily_cost_cents_limit=cost_limit,
        daily_cost_pct=(round(cost_used / cost_limit * 100, 1) if cost_limit else None),
        image_generations_today=image_today,
        music_generations_today=music_today,
        budget_warning=bool(warned),
    )
