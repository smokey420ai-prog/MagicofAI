"""Billing — legacy compatibility reads only.

Canonical money paths are the Stripe ones in routers/subscriptions.py
(``POST /subscriptions/checkout``, ``GET /subscriptions/portal``,
``POST /subscriptions/cancel``). The old local mutations
(``POST /billing/subscribe`` / ``POST /billing/cancel``) created or
canceled subscription rows without any Stripe payment, so they are
disabled with 410 Gone pointing at the canonical paths. The GETs stay
as read-only compatibility views over the same plans/subscription.
Pricing/trial are unchanged (core/plans.py).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import db_models as m

from core import plans
from core.deps import get_db
from core.security import get_current_user
from schemas.billing import PlanOut, SubscriptionOut

router = APIRouter(prefix="/billing", tags=["billing"])


def _plan_out(plan_id: str) -> PlanOut:
    return PlanOut(**plans.plan_out(plan_id))


@router.get("/plans", response_model=list[PlanOut])
def list_plans():
    return [_plan_out(p) for p in plans.PURCHASABLE_PLAN_IDS]


@router.get("/subscription", response_model=SubscriptionOut | None)
def get_subscription(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    sub = plans.effective_subscription(db, user)  # v40: granting row, not abandoned checkout
    return SubscriptionOut.model_validate(sub) if sub else None


@router.post("/subscribe")
def subscribe(user: m.User = Depends(get_current_user)):
    """Disabled legacy mutation: it started a local trial row with no
    Stripe checkout. Use the canonical Stripe checkout instead."""
    raise HTTPException(
        status_code=410,
        detail=(
            "POST /billing/subscribe is disabled. Start a subscription "
            "through Stripe checkout: POST /subscriptions/checkout "
            "(7-day free trial, then the plan price). Manage or cancel "
            "it via GET /subscriptions/portal or POST /subscriptions/cancel."
        ),
    )


@router.post("/cancel")
def cancel(user: m.User = Depends(get_current_user)):
    """Disabled legacy mutation: it canceled the local row without
    touching Stripe, so a real subscription would keep billing. Use
    the canonical Stripe cancel/portal instead."""
    raise HTTPException(
        status_code=410,
        detail=(
            "POST /billing/cancel is disabled. Cancel through Stripe: "
            "POST /subscriptions/cancel or the billing portal at "
            "GET /subscriptions/portal."
        ),
    )
