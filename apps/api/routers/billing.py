"""Billing — canonical two tiers (Starter $5 / Creator $10) + 7-day trial.

Thin compatibility layer over ``core.plans`` / the ``/subscriptions``
router: ``GET /billing/plans`` returns the same two plans, and
``POST /billing/subscribe`` starts the 7-day trial on the chosen plan.
Checkout itself is STUBBED (see routers/subscriptions.py) — no real charge.
"""

from __future__ import annotations

import datetime as dt
import secrets
from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import db_models as m

from core import plans
from core.deps import get_db
from core.security import get_current_user
from schemas.billing import PlanOut, SubscribeIn, SubscribeOut, SubscriptionOut

router = APIRouter(prefix="/billing", tags=["billing"])


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _plan_out(plan_id: str) -> PlanOut:
    return PlanOut(**plans.plan_out(plan_id))


@router.get("/plans", response_model=list[PlanOut])
def list_plans():
    return [_plan_out(p) for p in plans.PURCHASABLE_PLAN_IDS]


@router.get("/subscription", response_model=SubscriptionOut | None)
def get_subscription(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    sub = plans.latest_subscription(db, user)
    return SubscriptionOut.model_validate(sub) if sub else None


@router.post("/subscribe", response_model=SubscribeOut)
def subscribe(payload: SubscribeIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plan = plans.plan_or_404(payload.plan)
    plan_out = _plan_out(plan["id"])
    trial_ends = _utcnow() + dt.timedelta(days=plan["trial_days"])
    sub = m.Subscription(
        user_id=user.id,
        plan=plan["id"],
        status="trialing",
        trial_ends_at=trial_ends,
        price_paid=Decimal(plan["price_cents"]) / 100,
        # No fake subscription id: the trial is started locally and no
        # Stripe subscription exists until a real checkout
        # completes (the webhook assigns the real provider id).
        stripe_subscription_id=None,
        provider="stripe",
        provider_subscription_id=None,
    )
    db.add(sub)
    user.trial_ends_at = trial_ends
    # STUB: record the would-be trial in the ledger so the owner dashboard
    # moves. No money is collected — this is a mock subscribe.
    db.add(
        m.LedgerEntry(
            kind="subscription",
            amount_cents=0,
            currency=plan["currency"],
            description=f"STUB subscribe: {plan['name']} (7-day trial) — {user.email}",
            status="settled",
        )
    )
    db.commit()
    return SubscribeOut(
        status="trialing",
        plan=plan_out,
        trial_ends_at=trial_ends,
        checkout_session_id=sub.stripe_subscription_id or "",
    )


@router.post("/cancel", response_model=SubscriptionOut | None)
def cancel(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    sub = plans.latest_subscription(db, user)
    if sub and sub.status in ("trialing", "active", "past_due", "incomplete"):
        sub.status = "canceled"
        db.commit()
        db.refresh(sub)
        return SubscriptionOut.model_validate(sub)
    return None
