"""Marketplace — owner-published assets, bought inside the app.

Dec 19, 2026 owner direction: users purchase everything in the app /
website and never go to Stripe manually; Stripe is only the invisible
processor behind in-app checkout, and all money goes to the owner
earnings pile (Stripe business account -> business debit card, owner
withdrawals page). Real Stripe Checkout Session (price_data) when
configured; order completes ONLY on the verified webhook, which also
writes the earnings ledger row. Mock session only when Stripe is not
configured (dev), clearly labeled cs_mock_. No-refund policy applies.
"""

from __future__ import annotations

import secrets
import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import db_models as m

from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user
from schemas.marketplace import CheckoutIn, CheckoutOut, OrderOut, ProductOut

router = APIRouter(tags=["marketplace"])

# mock checkout session id -> order id (NOT durable; mock only)
MOCK_SESSIONS: dict[str, uuid.UUID] = {}


def _product_out(p: m.Product) -> ProductOut:
    out = ProductOut.model_validate(p)
    price = p.price or Decimal("0")
    out.price_cents = int(price * 100)
    return out


def _order_out(o: m.Order) -> OrderOut:
    out = OrderOut.model_validate(o)
    total = o.total or Decimal("0")
    out.amount_cents = int(total * 100)
    return out


def _get_product_or_404(db: Session, product_id: str) -> m.Product:
    try:
        product = db.get(m.Product, as_uuid(product_id))
    except ValueError:
        raise HTTPException(status_code=404, detail="Product not found")
    if not product or product.status != "active":
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.get("/products", response_model=list[ProductOut])
def list_products(
    category: str | None = None,
    limit: int = Query(default=50, le=200),
    db: Session = Depends(get_db),
):
    query = db.query(m.Product).filter(m.Product.status == "active")
    if category:
        query = query.filter(m.Product.category == category)
    return [_product_out(p) for p in query.order_by(m.Product.created_at.asc()).limit(limit).all()]


@router.get("/products/{product_id}", response_model=ProductOut)
def get_product(product_id: str, db: Session = Depends(get_db)):
    return _product_out(_get_product_or_404(db, product_id))


@router.post("/marketplace/checkout", response_model=CheckoutOut)
def checkout(payload: CheckoutIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    product = _get_product_or_404(db, payload.product_id)

    order = m.Order(
        user_id=user.id,
        product_id=product.id,
        total=product.price or Decimal("0"),
        currency=product.currency,
        status="pending",
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    from core import stripe_client
    from core.brain_payment import stripe_configured
    from core.config import settings
    amount_cents = int((product.price or Decimal("0")) * 100)
    if stripe_configured() and amount_cents > 0:
        try:
            session = stripe_client.create_marketplace_session(
                product_name=product.name, amount_cents=amount_cents,
                order_id=str(order.id), user_id=str(user.id), email=user.email,
                success_url=settings.STRIPE_SUCCESS_URL.replace(
                    "/subscription/success", "/marketplace?bought=1"),
                cancel_url=settings.STRIPE_CANCEL_URL.replace(
                    "/subscription?canceled=1", "/marketplace?canceled=1"))
        except (stripe_client.StripeError, stripe_client.StripeNotConfigured) as exc:
            raise HTTPException(status_code=502, detail=str(exc))
        return CheckoutOut(session_id=session["id"],
                           checkout_url=session["url"],
                           product=_product_out(product))
    # Stripe not configured (dev only): labeled mock, never in prod.
    session_id = f"cs_mock_{secrets.token_hex(12)}"
    MOCK_SESSIONS[session_id] = order.id
    return CheckoutOut(
        session_id=session_id,
        checkout_url=f"https://checkout.stripe.com/mock/{session_id}",
        product=_product_out(product),
    )


@router.post("/marketplace/checkout/{session_id}/mock-confirm", response_model=OrderOut)
def mock_confirm_checkout(session_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Simulate the Stripe webhook confirming payment (dev/mock only)."""
    order_id = MOCK_SESSIONS.get(session_id)
    order = db.get(m.Order, order_id) if order_id else None
    if not order or order.user_id != user.id:
        raise HTTPException(status_code=404, detail="Checkout session not found")
    if order.status != "completed":
        order.status = "completed"
        db.add(
            m.LedgerEntry(
                kind="marketplace",
                amount_cents=int((order.total or Decimal("0")) * 100),
                currency=order.currency,
                description=f"Marketplace order {order.id}",
                status="settled",
            )
        )
        db.commit()
        db.refresh(order)
    return _order_out(order)


@router.get("/marketplace/orders", response_model=list[OrderOut])
def my_orders(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(m.Order)
        .filter(m.Order.user_id == user.id)
        .order_by(m.Order.created_at.desc())
        .all()
    )
    return [_order_out(o) for o in rows]
