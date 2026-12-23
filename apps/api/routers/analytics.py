"""Analytics & insights router.

- GET /analytics/usage?days=30 — jobs by studio, completions/failures
- GET /analytics/costs?days=30 — cost ledger totals
- GET /analytics/earnings — subscription MRR + ledger projection (owner)
- GET /analytics/insights?days=30 — "what's working"
- GET /analytics/dashboard — all of the above in one payload

Scope: regular users see their own data; the owner (scope=all) sees
platform-wide numbers. Starter: own data, 30 days (analytics_basic).
Creator: own data, up to 90 days + projections (analytics_full).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy.orm import Session

import db_models as m

from core import analytics, plans
from core.deps import get_db
from core.owner_gateway import require_owner_assistant_scope, verify_scope_token
from core.security import get_current_user

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _scope(db: Session, user: m.User, scope: str,
           scope_token: str | None = None) -> m.User | None:
    """Resolve the data scope: a user object = own data, None = platform-wide.
    Platform-wide (all users / earnings / costs) is owner-assistant-only
    (James, Dec 23, 2026): requires the Sovereign scope token."""
    if scope == "all":
        plans.require_feature(db, user, "analytics_platform")
        if user.role != "owner" or not verify_scope_token(scope_token, user, "finance"):
            raise HTTPException(
                status_code=403,
                detail="Platform analytics are owner-assistant-only: ask Sovereign and confirm the step-up.")
        return None
    if scope != "me":
        raise HTTPException(status_code=422, detail="scope must be 'me' or 'all'")
    return user


def _days(db: Session, user: m.User, requested: int) -> int:
    if plans.has_feature(db, user, "analytics_full"):
        return max(1, min(requested, 90))
    plans.require_feature(db, user, "analytics_basic")
    return max(1, min(requested, 30))


@router.get("/usage")
def usage(
    days: int = Query(default=30, ge=1, le=90),
    scope: str = "me",
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
    x_owner_assistant_scope: str | None = Header(default=None),
):
    return analytics.usage_summary(db, _scope(db, user, scope, x_owner_assistant_scope), days=_days(db, user, days))


@router.get("/costs")
def costs(
    days: int = Query(default=30, ge=1, le=90),
    scope: str = "me",
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
    x_owner_assistant_scope: str | None = Header(default=None),
):
    return analytics.cost_summary(db, _scope(db, user, scope, x_owner_assistant_scope), days=_days(db, user, days))


@router.get("/earnings")
def earnings(user: m.User = Depends(require_owner_assistant_scope("finance")), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "analytics_platform")
    return analytics.earnings_projection(db)


@router.get("/insights")
def insights(
    days: int = Query(default=30, ge=1, le=90),
    scope: str = "me",
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
    x_owner_assistant_scope: str | None = Header(default=None),
):
    return analytics.insights(db, _scope(db, user, scope, x_owner_assistant_scope), days=_days(db, user, days))


@router.get("/dashboard")
def dashboard(
    days: int = Query(default=30, ge=1, le=90),
    scope: str = "me",
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
    x_owner_assistant_scope: str | None = Header(default=None),
):
    target = _scope(db, user, scope, x_owner_assistant_scope)
    days = _days(db, user, days)
    out = {
        "usage": analytics.usage_summary(db, target, days=days),
        "costs": analytics.cost_summary(db, target, days=days),
        "insights": analytics.insights(db, target, days=days),
    }
    if target is None:
        out["earnings"] = analytics.earnings_projection(db)
    return out
