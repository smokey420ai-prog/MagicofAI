"""Credits router — balance, packs, Buy Credits checkout.

Credits are granted only by subscription/trial allowances
(core/credits.ensure_grants) or the verified Stripe webhook for
purchased packs. Checkout here creates a real Stripe one-time
Checkout Session when configured; it never grants credits itself and
never fakes a payment. No-refund policy disclosed before purchase.
Owner is unlimited and never needs to buy.
"""
from __future__ import annotations

import re
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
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
    # Credit Pack Store on every world (Dec 23, 2026): internal path
    # of the world the user bought from, so Stripe checkout returns
    # them to that exact world. Validated below — never an open
    # redirect. Idempotency key makes duplicate clicks/retries reuse
    # one Stripe Checkout Session.
    return_to: str | None = Field(default=None, max_length=300)
    idempotency_key: str | None = Field(default=None, max_length=200)


def _safe_return_path(raw: str | None) -> str | None:
    """Internal absolute path only: /planets/movie-1, /starwire, ...
    Rejects schemes, protocol-relative //host, backslashes, control
    chars and whitespace. Returns None for anything unsafe."""
    if not raw:
        return None
    path = raw.strip()
    if (not path.startswith("/") or path.startswith("//")
            or "\\" in path or "://" in path
            or any(ord(c) < 32 or c.isspace() for c in path)):
        return None
    if not re.fullmatch(r"/[A-Za-z0-9/_\-.~]*", path):
        return None
    return path


def _return_urls(return_to: str | None) -> tuple[str, str]:
    """(success, cancel) URLs returning to the buying world, else the
    classic Buy Credits page. Origin comes from the configured
    Stripe success URL (never from client input)."""
    path = _safe_return_path(return_to)
    if path:
        parts = urlsplit(settings.STRIPE_SUCCESS_URL)
        origin = f"{parts.scheme}://{parts.netloc}" if parts.netloc else ""
        if origin:
            return (f"{origin}{path}?credits=bought",
                    f"{origin}{path}?credits=canceled")
    return (settings.STRIPE_SUCCESS_URL.replace(
                "/subscription/success", "/credits?bought=1"),
            settings.STRIPE_CANCEL_URL.replace(
                "/subscription?canceled=1", "/credits?canceled=1"))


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
    success_url, cancel_url = _return_urls(payload.return_to)
    idem = re.sub(r"[^A-Za-z0-9_\-]", "", payload.idempotency_key or "")[:200]
    try:
        session = stripe_client.create_credit_pack_session(
            price_id=price_id, credits=payload.credits,
            user_id=str(user.id), email=user.email,
            success_url=success_url, cancel_url=cancel_url,
            idempotency_key=(f"pack:{user.id}:{idem}" if idem else ""),
        )
    except (stripe_client.StripeError, stripe_client.StripeNotConfigured) as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    return {
        "session_id": session["id"],
        "checkout_url": session["url"],
        "payment_method_types": session.get("payment_method_types") or [],
        "credits": payload.credits,
        "price_cents": credits.CREDIT_PACKS[payload.credits],
        "return_to": _safe_return_path(payload.return_to),
        "note": ("Real Stripe Checkout. Credits are granted only after the "
                 "verified payment webhook. Prices exclude tax; Stripe "
                 "calculates tax at checkout. Packs refill credits only "
                 "and never raise planet allowance. All sales are final — "
                 "no-refunds policy applies to credit purchases."),
    }
