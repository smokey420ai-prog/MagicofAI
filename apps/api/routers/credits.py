"""Credits router — balance, packs, Buy Credits checkout.

Credits are granted only by subscription/trial allowances
(core/credits.ensure_grants) or the verified Stripe webhook for
purchased packs. Checkout here creates a real Stripe one-time
Checkout Session when configured; it never grants credits itself and
never fakes a payment. No-refund policy disclosed before purchase.
Owner is unlimited and never needs to buy.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

import db_models as m

from core import credits, plans, stripe_client
from core.brain_payment import stripe_configured
from core.config import settings
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1/credits", tags=["credits"])


class BuyIn(BaseModel):
    credits: int


@router.get("")
def my_credits(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return credits.status_for(db, user)


@router.post("/checkout")
def buy_credits(payload: BuyIn, user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    if plans.is_owner(user):
        raise HTTPException(status_code=400, detail=(
            "Owner account has unlimited credits free forever — no purchase needed."))
    if plans.get_user_tier(db, user) == "locked":
        raise HTTPException(status_code=403, detail=(
            "Your account is locked (trial ended) — subscribe ($5-$100/mo) "
            "first to unlock, then buy credit packs. No charge was made."))
    if payload.credits not in credits.CREDIT_PACKS:
        raise HTTPException(status_code=422, detail=(
            f"credits pack must be one of {sorted(credits.CREDIT_PACKS)}"))
    if not stripe_configured():
        raise HTTPException(status_code=400, detail=(
            "Stripe checkout is not configured on this deployment — "
            "no charge was made and no credits were granted."))
    price_id = getattr(settings, f"STRIPE_PRICE_CREDITS_{payload.credits}", "").strip()
    if not price_id:
        raise HTTPException(status_code=400, detail=(
            f"No Stripe Price ID configured for the {payload.credits:,}-credit pack "
            f"(set STRIPE_PRICE_CREDITS_{payload.credits}). This pack is "
            "activating — checkout opens once its Stripe price is "
            "installed. No charge was made."))
    try:
        session = stripe_client.create_credit_pack_session(
            price_id=price_id, credits=payload.credits,
            user_id=str(user.id), email=user.email,
            success_url=settings.STRIPE_SUCCESS_URL.replace(
                "/subscription/success", "/credits?bought=1"),
            cancel_url=settings.STRIPE_CANCEL_URL.replace(
                "/subscription?canceled=1", "/credits?canceled=1"),
        )
    except (stripe_client.StripeError, stripe_client.StripeNotConfigured) as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    return {
        "session_id": session["id"],
        "checkout_url": session["url"],
        "payment_method_types": session.get("payment_method_types") or [],
        "credits": payload.credits,
        "price_cents": credits.CREDIT_PACKS[payload.credits],
        "note": ("Real Stripe Checkout. Credits are granted only after the "
                 "verified payment webhook. All sales are final — "
                 "no-refunds policy applies to credit purchases."),
    }
