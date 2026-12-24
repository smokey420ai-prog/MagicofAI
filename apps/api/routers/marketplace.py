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

import re
import secrets
import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import db_models as m

from core import marketplace_delivery
from core import registry_additions
from core.deps import get_db, stripe_mock_enabled
from core.ids import as_uuid
from core.security import get_current_user, get_optional_user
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


# ------------------------------------------------ unique published items
# James (Dec 23, 2026 6:11 PM EST): whatever people publish, other
# users can buy with credits; credits go straight to the publisher.
# ONE-OF-ONE: no multiple copies — on sale the unique original
# transfers to the buyer, listing marks sold, seller loses ownership
# (attribution/provenance remains), buyer may resell the same
# original later. APP/WEBSITE sales: James/Magic of AI still gets
# 10% commission (credit sale 90% seller / 10% owner pool; cash sale
# 90/10 creator payable with Stripe fees/tax separate). NON-APP
# unique credit sales: seller receives 100% of the credit price.
# Credits are in-app only, no cash value; no refunds (fraud/
# unauthorized/duplicate erroneous charges per law/Stripe rules).
from pydantic import BaseModel as _BaseModel  # noqa: E402

UNIQUE_KINDS = {"app", "website", "creation", "design", "ship", "outfit",
                "character", "quest", "world_design", "report", "media",
                "agent_design", "hologram_design", "other"}


class UniqueListIn(_BaseModel):
    name: str
    kind: str = "creation"
    category: str = "creation"
    description: str = ""
    credit_price: int
    idempotency_key: str


class UniqueBuyIn(_BaseModel):
    idempotency_key: str


def _unique_out(p: m.Product) -> dict:
    meta = p.meta or {}
    is_report = bool(meta.get("starwire_report"))
    return {
        "id": str(p.id), "name": p.name, "kind": meta.get("kind"),
        "category": p.category, "description": p.description,
        "credit_price": meta.get("credit_price"),
        # active = for sale, sold = transferred, published = Starwire
        # report on the screens/index (not purchasable unless the
        # owner later lists that same original separately).
        "status": "published" if is_report and p.status == "active" else p.status,
        "unique": True, "copies": 1,
        "seller_id": meta.get("seller_id"),
        "owner_id": meta.get("owner_id"),
        "href": f"/starwire#report-{p.id}" if is_report else meta.get("href"),
        "origin": "starwire_report" if is_report else "unique_listing",
        "provenance": meta.get("provenance", []),
        "commission_rule": ("Published Starwire report — readable on the screens; not for sale"
                            if is_report else
                            "app/website: 90% seller credits / 10% Magic of AI"
                            if meta.get("kind") in ("app", "website")
                            else "non-app unique: 100% of credits to seller"),
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


@router.post("/marketplace/unique/list")
def unique_list(payload: UniqueListIn,
                user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    """Publish ONE unique item for credit purchase (listing fee
    1 credit success-only, owner 0). Locked accounts cannot list."""
    from core import credits as _credits, plans as _plans
    if payload.kind not in UNIQUE_KINDS:
        raise HTTPException(status_code=422, detail="unknown unique item kind")
    if not payload.name.strip() or payload.credit_price <= 0:
        raise HTTPException(status_code=422, detail="name and positive credit_price required")
    if _plans.get_user_tier(db, user) == "locked":
        raise HTTPException(status_code=403, detail=_plans.lock_message(db, user))
    charge = _credits.spend_idempotent(
        db, user, "marketplace_list", payload.idempotency_key,
        note=f"unique-list:{payload.name.strip()[:80]}")
    product = m.Product(
        name=payload.name.strip()[:255], category=payload.category[:100],
        description=payload.description[:2000] or None,
        price=Decimal("0"), currency="USD", status="active",
        meta={"unique": True, "kind": payload.kind,
              "credit_price": int(payload.credit_price),
              "seller_id": str(user.id), "owner_id": str(user.id),
              "provenance": [{"event": "published", "by": str(user.id)}]},
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return {**_unique_out(product), "listing_charge": charge,
            "disclosure": ("One-of-one: no copies can be made. On sale the "
                           "original transfers to the buyer and you lose "
                           "ownership/use (attribution remains). All sales "
                           "final — no refunds.")}


class StarwireReportIn(_BaseModel):
    title: str
    body: str = ""
    idempotency_key: str


_REPORT_BLOCKED = [
    (re.compile(r"https?://|www\.", re.I), "links are not allowed in Starwire reports"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "email addresses are not allowed in Starwire reports"),
    (re.compile(r"\b(?:\+?1[-. ]?)?(?:\(\d{3}\)|\d{3})[-. ]\d{3}[-. ]\d{4}\b"), "phone numbers are not allowed in Starwire reports"),
    (re.compile(r"\b(password|api[_ -]?key|secret key|card number|cvv)\b", re.I), "passwords, keys and card details must never be published"),
    (re.compile(r"\b(kill yourself|hurt yourself)\b", re.I), "that wording is blocked; if someone is in danger, contact local emergency help"),
]


@router.post("/marketplace/starwire/reports")
def starwire_report_publish(payload: StarwireReportIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Persist a Starwire report into the universal published index.

    The report row and the 1-credit publish charge land together;
    moderation/locked/insufficient failures roll the row back and are
    never charged. Retries with the same idempotency key return the
    same published report without a second charge or duplicate row.
    Owner James publishes free (0 credits).
    """
    from core import credits as _credits, plans as _plans
    title = " ".join(payload.title.split())[:160]
    body = payload.body.strip()[:4000]
    key = payload.idempotency_key.strip()[:120]
    if len(title) < 3 or not key:
        raise HTTPException(status_code=422, detail="A headline of at least 3 characters and an idempotency key are required; nothing was charged.")
    for pattern, message in _REPORT_BLOCKED:
        if pattern.search(title) or pattern.search(body):
            raise HTTPException(status_code=422, detail=f"Report not published — {message}. Nothing was charged.")
    if _plans.get_user_tier(db, user) == "locked":
        raise HTTPException(status_code=403, detail=_plans.lock_message(db, user))
    # Idempotent replay: same publisher + key returns the same report.
    recent = (db.query(m.Product).filter(m.Product.status.in_(("active", "sold")))
              .order_by(m.Product.created_at.desc()).limit(500).all())
    for row in recent:
        meta = row.meta or {}
        if (meta.get("starwire_report") and meta.get("report_key") == key
                and meta.get("seller_id") == str(user.id)):
            return {**_unique_out(row), "published": True,
                    "charge": {"credits_charged": 0, "charged_now": False},
                    "note": "Already published with this key — no duplicate, no second charge."}
    product = m.Product(
        name=title, category="Reports",
        description=body or None,
        price=Decimal("0"), currency="USD", status="active",
        meta={"unique": True, "kind": "report", "credit_price": 0,
              "starwire_report": True, "report_key": key,
              "seller_id": str(user.id), "owner_id": str(user.id),
              "provenance": [{"event": "published_report", "by": str(user.id)}]},
    )
    db.add(product)
    db.flush()
    try:
        charge = _credits.spend_idempotent(
            db, user, "publish_creation", f"starwire-report:{key}",
            note=f"starwire-report:{title[:80]}")
    except Exception:
        db.rollback()
        raise
    db.commit()
    db.refresh(product)
    return {**_unique_out(product), "published": True, "charge": charge,
            "note": "Persisted to Starwire screens + universal published index. Moderation/report/block apply; blocked publishers stay invisible to the blocker only."}


@router.get("/marketplace/unique")
def unique_index(db: Session = Depends(get_db),
                 viewer: m.User | None = Depends(get_optional_user),
                 status_filter: str = Query(default="all", alias="status"),
                 limit: int = Query(default=100, ge=1, le=500)):
    """Universal published index feed for Starwire Prime screens:
    published unique items only (for-sale + sold archive). Private,
    unpublished and invite-only items never appear here."""
    rows = (db.query(m.Product)
            .filter(m.Product.status.in_(("active", "sold")))
            .order_by(m.Product.created_at.desc()).limit(limit * 2).all())
    items = [_unique_out(p) for p in rows if (p.meta or {}).get("unique")]
    if viewer is not None:
        # Personal block: blocked sellers' listings hidden to blocker
        # only; completed transactions/provenance unaffected, seller
        # remains fully visible/functional for everyone else.
        from core.social_safety import hidden_author_ids
        hidden = {str(x) for x in hidden_author_ids(db, viewer.id)}
        items = [i for i in items if i.get("seller_id") not in hidden]
    if status_filter in ("active", "sold"):
        items = [i for i in items if i["status"] == status_filter]
    else:
        # Anything published in the Multiverse is findable on Starwire:
        # James-published planets/features/skills join the index as
        # published (not purchasable unique items).
        items = registry_additions.starwire_additions(db) + items
    return {"items": items[:limit], "total": len(items[:limit]),
            "note": "Published/public items + James-published planets/features/skills only; private/unpublished/invite-only never appear. Sold unique items stay in archive/provenance, not purchasable."}


@router.post("/marketplace/unique/{product_id}/buy")
def unique_buy(product_id: str, payload: UniqueBuyIn,
               user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    """Buy the ONE unique original with credits — atomic transfer:
    buyer debit, seller credit (100% non-app; 90% app/website with
    10% to owner commission pool), listing -> sold, ownership moves.
    Self-buy, sold, locked and insufficient are blocked uncharged."""
    from core import credits as _credits, plans as _plans
    try:
        product = db.get(m.Product, as_uuid(product_id))
    except ValueError:
        product = None
    if not product or not (product.meta or {}).get("unique"):
        raise HTTPException(status_code=404, detail="Unique item not found")
    meta = dict(product.meta or {})
    if meta.get("starwire_report"):
        raise HTTPException(status_code=409,
                            detail="This is a published Starwire report, not a for-sale listing. No charge made.")
    if meta.get("theater") and not meta.get("theater_for_sale"):
        raise HTTPException(status_code=409,
                            detail="This Magic Theater Planet title is for watching, not one-of-one sale. No charge made.")
    if product.status != "active":
        raise HTTPException(status_code=409,
                            detail="Already sold — this is a one-of-one original; no copies exist.")
    seller_id = meta.get("seller_id")
    from core.social_safety import is_blocked_either as _blocked_either
    if seller_id and _blocked_either(db, user.id, seller_id):
        raise HTTPException(status_code=404, detail="Unique item not found")
    if str(user.id) == seller_id:
        raise HTTPException(status_code=422, detail="You cannot buy your own item (self-buy blocked).")
    if _plans.get_user_tier(db, user) == "locked":
        raise HTTPException(status_code=403, detail=_plans.lock_message(db, user))
    price = int(meta.get("credit_price") or 0)
    if price <= 0:
        raise HTTPException(status_code=422, detail="Item has no credit price")
    is_app = meta.get("kind") in ("app", "website") or bool(meta.get("theater"))
    commission = (price * 10) // 100 if is_app else 0
    seller_amount = price - commission
    buyer_is_owner = _plans.is_owner(user)
    _credits.ensure_grants(db, user)
    # v40 credit atomicity: hold the buyer's per-user charge lock
    # (Postgres user-row FOR UPDATE) across the balance/idempotency
    # recheck and this transfer's single commit, and row-lock the
    # product so two buyers cannot both take the one original.
    _credits.lock_user_for_charge(db, user)
    if db.bind is not None and db.bind.dialect.name != "sqlite":
        (db.query(m.Product).filter(m.Product.id == product.id)
         .with_for_update().first())
        db.refresh(product)
        meta = dict(product.meta or {})
        if product.status != "active":
            db.rollback()
            raise HTTPException(
                status_code=409,
                detail="Already sold — this is a one-of-one original; no copies exist.")
    if not buyer_is_owner and _credits.balance(db, user) < price:
        bal = _credits.balance(db, user)
        db.rollback()  # release charge lock; nothing written
        raise HTTPException(
            status_code=402,
            detail=(f"Not enough credits: this unique item costs {price} "
                    f"credits and your balance is {bal}. "
                    "Buy a credit pack or wait for renewal. No charge made."))
    key = f"unique-buy:{product.id}:{payload.idempotency_key.strip()}"[:200]
    existing = (db.query(m.CreditLedgerEntry)
                .filter(m.CreditLedgerEntry.user_id == user.id,
                        m.CreditLedgerEntry.grant_key == key).first())
    if existing is not None:
        out = {**_unique_out(product), "charged_now": False,
               "note": "Already purchased with this key — no double charge."}
        db.rollback()  # release charge lock; nothing written
        return out
    # Atomic ledger transfer in one transaction.
    if not buyer_is_owner:
        db.add(m.CreditLedgerEntry(
            user_id=user.id, amount=-price, kind="unique_purchase",
            grant_key=key, note=f"unique buy {product.name} ({meta.get('kind')})"))
    seller = db.get(m.User, as_uuid(seller_id)) if seller_id else None
    if seller is not None and seller_amount:
        db.add(m.CreditLedgerEntry(
            user_id=seller.id, amount=seller_amount, kind="unique_sale",
            grant_key=f"unique-sale:{product.id}"[:200],
            note=f"sold unique {product.name} to {user.id}"))
    if commission:
        owner = (db.query(m.User)
                 .filter(m.User.email == _plans.OWNER_EMAIL).first())
        if owner is not None:
            db.add(m.CreditLedgerEntry(
                user_id=owner.id, amount=commission, kind="commission_10pct",
                grant_key=f"unique-commission:{product.id}"[:200],
                note=f"10% app/website commission: {product.name}"))
    meta["owner_id"] = str(user.id)
    meta["provenance"] = list(meta.get("provenance", [])) + [
        {"event": "sold", "from": seller_id, "to": str(user.id),
         "credit_price": price, "seller_credits": seller_amount,
         "commission_credits": commission}]
    product.meta = meta
    product.status = "sold"
    product.sales_count = int(product.sales_count or 0) + 1
    db.add(m.AuditLog(user_id=user.id, action="marketplace.unique_sale",
                      resource_type="product", resource_id=str(product.id),
                      details={"price_credits": price,
                               "seller_credits": seller_amount,
                               "commission_credits": commission,
                               "kind": meta.get("kind"),
                               "buyer_is_owner": buyer_is_owner},
                      status="success"))
    db.commit()
    db.refresh(product)
    return {**_unique_out(product), "charged_now": True,
            "credits_paid": 0 if buyer_is_owner else price,
            "seller_credits": seller_amount,
            "commission_credits": commission,
            "balance": None if buyer_is_owner else _credits.balance(db, user),
            "disclosure": ("Ownership of the one unique original transferred "
                           "to you; seller access revoked, attribution kept. "
                           "You may resell this same original later — copies "
                           "can never be made. All sales final, no refunds; "
                           "credits have no cash value.")}


class UniqueRelistIn(_BaseModel):
    credit_price: int


@router.post("/marketplace/unique/{product_id}/relist")
def unique_relist(product_id: str, payload: UniqueRelistIn,
                  user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    """Current owner may resell the SAME unique original (never a
    copy). Provenance chain grows; only the owner can relist."""
    from core import plans as _plans
    try:
        product = db.get(m.Product, as_uuid(product_id))
    except ValueError:
        product = None
    if not product or not (product.meta or {}).get("unique"):
        raise HTTPException(status_code=404, detail="Unique item not found")
    meta = dict(product.meta or {})
    if meta.get("owner_id") != str(user.id):
        raise HTTPException(status_code=403,
                            detail="Only the current owner can resell this unique original.")
    if product.status == "active":
        raise HTTPException(status_code=409, detail="Already listed for sale.")
    if payload.credit_price <= 0:
        raise HTTPException(status_code=422, detail="credit_price must be positive")
    if _plans.get_user_tier(db, user) == "locked":
        raise HTTPException(status_code=403, detail=_plans.lock_message(db, user))
    meta["seller_id"] = str(user.id)
    meta["credit_price"] = int(payload.credit_price)
    meta["provenance"] = list(meta.get("provenance", [])) + [
        {"event": "relisted", "by": str(user.id),
         "credit_price": int(payload.credit_price)}]
    product.meta = meta
    product.status = "active"
    db.commit()
    db.refresh(product)
    return _unique_out(product)
