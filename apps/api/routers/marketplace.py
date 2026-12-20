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

from core import marketplace_delivery
from core.deps import get_db, stripe_mock_enabled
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


def _order_out(db: Session, o: m.Order) -> OrderOut:
    # Lazily grant entitlement for webhook-completed orders.
    entitlement = marketplace_delivery.grant_entitlement(db, o)
    out = OrderOut.model_validate(o)
    total = o.total or Decimal("0")
    out.amount_cents = int(total * 100)
    out.product_name = o.product.name if o.product else None
    out.entitled = entitlement is not None
    out.delivery_status = (entitlement or {}).get("delivery_status")
    return out


def _mock_allowed() -> bool:
    """Mock checkout is fail-closed: same gate as subscriptions —
    explicit STRIPE_MOCK_ENABLED=true AND explicit local dev
    (core.deps.stripe_mock_enabled); impossible in prod/serverless."""
    return stripe_mock_enabled()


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
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(m.Product).filter(m.Product.status == "active")
    if category:
        query = query.filter(m.Product.category == category)
    return [_product_out(p) for p in
            query.order_by(m.Product.created_at.asc())
            .offset(offset).limit(limit).all()]


@router.get("/products/{product_id}", response_model=ProductOut)
def get_product(product_id: str, db: Session = Depends(get_db)):
    return _product_out(_get_product_or_404(db, product_id))


@router.post("/marketplace/checkout", response_model=CheckoutOut)
def checkout(payload: CheckoutIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    product = _get_product_or_404(db, payload.product_id)
    # Digital goods: never sell the same product to the same member
    # twice (no-refund policy makes a duplicate charge unfixable).
    if marketplace_delivery.completed_order_for(db, user.id, product.id) \
            or marketplace_delivery.has_entitlement(db, user.id, product.id):
        raise HTTPException(
            status_code=409,
            detail="You already own this product — it is in your "
                   "marketplace library. Duplicate purchase prevented.")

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
    # Stripe not configured: labeled mock in explicit dev/test only.
    # Fail closed elsewhere — never fake a checkout in prod/staging.
    if not _mock_allowed():
        order.status = "failed"
        db.commit()
        raise HTTPException(
            status_code=503,
            detail="Payments are not configured; checkout is unavailable.")
    session_id = f"cs_mock_{secrets.token_hex(12)}"
    MOCK_SESSIONS[session_id] = order.id
    return CheckoutOut(
        session_id=session_id,
        checkout_url=f"https://checkout.stripe.com/mock/{session_id}",
        product=_product_out(product),
    )


@router.post("/marketplace/checkout/{session_id}/mock-confirm", response_model=OrderOut)
def mock_confirm_checkout(session_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Simulate the Stripe webhook confirming payment.

    Fail-closed: explicit dev/test env only, and only for sessions
    this process issued as mock. In prod/staging this always 403s —
    real orders complete ONLY on the verified Stripe webhook."""
    if not _mock_allowed():
        raise HTTPException(
            status_code=403,
            detail="Mock checkout confirmation is disabled outside "
                   "explicit dev/test environments.")
    order_id = MOCK_SESSIONS.get(session_id)
    order = db.get(m.Order, order_id) if order_id else None
    if not order or order.user_id != user.id:
        raise HTTPException(status_code=404, detail="Checkout session not found")
    if order.status != "completed":
        # Duplicate digital purchase guard at completion too.
        other = marketplace_delivery.completed_order_for(
            db, user.id, order.product_id)
        if other is not None and other.id != order.id:
            order.status = "duplicate_blocked"
            db.commit()
            raise HTTPException(
                status_code=409,
                detail="You already own this product; duplicate "
                       "purchase prevented and not charged again.")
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
    marketplace_delivery.grant_entitlement(db, order)
    return _order_out(db, order)


@router.get("/marketplace/orders", response_model=list[OrderOut])
def my_orders(user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db),
              limit: int = Query(default=50, ge=1, le=200),
              offset: int = Query(default=0, ge=0)):
    rows = (
        db.query(m.Order)
        .filter(m.Order.user_id == user.id)
        .order_by(m.Order.created_at.desc())
        .offset(offset).limit(limit)
        .all()
    )
    return [_order_out(db, o) for o in rows]


@router.get("/marketplace/library")
def my_library(user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db),
               limit: int = Query(default=50, ge=1, le=200),
               offset: int = Query(default=0, ge=0)):
    """Delivered purchases: entitlement records for completed orders."""
    orders = (db.query(m.Order)
              .filter(m.Order.user_id == user.id,
                      m.Order.status == "completed")
              .order_by(m.Order.created_at.desc()).all())
    for order in orders:
        marketplace_delivery.grant_entitlement(db, order)
    items = marketplace_delivery.entitlements(db, user.id)
    return {"items": items[offset:offset + limit], "total": len(items)}


@router.get("/marketplace/products/{product_id}/asset")
def purchased_asset(product_id: str,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    """Access a purchased asset. Entitled buyers only (403 else)."""
    product = _get_product_or_404(db, product_id)
    asset = marketplace_delivery.asset_for(db, user.id, product)
    if asset is None:
        raise HTTPException(
            status_code=403,
            detail="You have not purchased this product.")
    return asset


@router.get("/marketplace/orders/{order_id}/asset")
def order_asset(order_id: str,
                user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    """Access the asset delivered by one of your completed orders."""
    try:
        order = db.get(m.Order, as_uuid(order_id))
    except ValueError:
        order = None
    if order is None or order.user_id != user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status != "completed" or order.product is None:
        raise HTTPException(
            status_code=409,
            detail="This order is not completed; nothing delivered yet.")
    asset = marketplace_delivery.asset_for(db, user.id, order.product)
    if asset is None:
        raise HTTPException(status_code=403,
                            detail="No entitlement for this order.")
    return {**asset, "order_id": str(order.id)}
