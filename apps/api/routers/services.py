"""Business Services router — fulfillment (V4 §§17, 44).

Rules:
- NEVER dispatch paid work on a browser-side "success": payment is
  verified server-side against a ``payment_events`` row before the
  fulfillment job is created.
- Idempotency key on order creation prevents duplicate processing.
- Hard execution budget: costs approaching the cap pause the order
  and escalate to the owner.
- Commission is a configurable UNSET setting
  (``system_settings: services.commission_pct``, default null) — never
  defaulted to 5% (C3).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import credits, nexus
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user, require_owner
from core.tracing import idempotency_key_from

router = APIRouter(prefix="/v1/services", tags=["services"])

COMMISSION_SETTING_KEY = "services.commission_pct"


class CatalogIn(BaseModel):
    name: str = Field(min_length=1)
    slug: str = Field(min_length=1)
    description: str | None = None
    deliverables: list[str] = []
    inputs: list[str] = []
    exclusions: list[str] = []
    price_cents: int = 0
    turnaround_days: int | None = None
    revision_policy: str | None = None
    refund_policy: str | None = None
    provider_dependencies: list[str] = []


class OrderIn(BaseModel):
    service_id: str = Field(min_length=1)
    requirements: dict | None = None
    idempotency_key: str | None = None


class VerifyPaymentIn(BaseModel):
    payment_event_id: str = Field(min_length=1)


class DeliverableIn(BaseModel):
    kind: str = "file"
    ref: str = Field(min_length=1)


class RevisionIn(BaseModel):
    note: str = Field(min_length=1)


def _catalog_or_404(db: Session, service_id: str) -> m.ServiceCatalog:
    try:
        sid = as_uuid(service_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Service not found")
    row = db.get(m.ServiceCatalog, sid)
    if row is None:
        raise HTTPException(status_code=404, detail="Service not found")
    return row


def _order_or_404(db: Session, user: m.User, order_id: str) -> m.ServiceOrder:
    try:
        oid = as_uuid(order_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Order not found")
    q = db.query(m.ServiceOrder).filter(m.ServiceOrder.id == oid)
    if user.role != "owner":
        q = q.filter(m.ServiceOrder.user_id == user.id)
    row = q.first()
    if row is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return row


def _catalog_out(row: m.ServiceCatalog) -> dict:
    return {"id": str(row.id), "name": row.name, "slug": row.slug,
            "description": row.description, "deliverables": row.deliverables,
            "inputs": row.inputs, "exclusions": row.exclusions,
            "price_cents": row.price_cents, "turnaround_days": row.turnaround_days,
            "revision_policy": row.revision_policy,
            "refund_policy": "No refunds — all sales are final (no-refunds policy).",
            "provider_dependencies": row.provider_dependencies, "status": row.status}


def _order_out(row: m.ServiceOrder) -> dict:
    return {"id": str(row.id), "service_id": str(row.service_id),
            "status": row.status, "amount_cents": row.amount_cents,
            "currency": row.currency, "idempotency_key": row.idempotency_key,
            "payment_event_id": str(row.payment_event_id) if row.payment_event_id else None,
            "payment_verified_at": row.payment_verified_at.isoformat() if row.payment_verified_at else None,
            "nexus_job_id": str(row.nexus_job_id) if row.nexus_job_id else None,
            "budget_cents": row.budget_cents, "cost_cents": row.cost_cents}


@router.get("/catalog")
def list_catalog(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(m.ServiceCatalog).filter(m.ServiceCatalog.status == "active").all()
    return [_catalog_out(r) for r in rows]


@router.post("/catalog", status_code=201)
def create_catalog(payload: CatalogIn, owner: m.User = Depends(require_owner),
                   db: Session = Depends(get_db)):
    existing = db.query(m.ServiceCatalog).filter(m.ServiceCatalog.slug == payload.slug).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail=f"service slug {payload.slug!r} already exists")
    row = m.ServiceCatalog(**payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return _catalog_out(row)


@router.post("/orders", status_code=201)
def create_order(payload: OrderIn, request: Request, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Create an order in ``awaiting_payment``. No work is dispatched
    until payment is verified server-side."""
    service = _catalog_or_404(db, payload.service_id)
    if service.status != "active":
        raise HTTPException(status_code=422, detail=f"service is {service.status}, not active")
    key = idempotency_key_from(request, payload.idempotency_key)
    existing = (db.query(m.ServiceOrder)
                .filter(m.ServiceOrder.user_id == user.id,
                        m.ServiceOrder.idempotency_key == key).first())
    if existing is not None:
        return _order_out(existing)
    order = m.ServiceOrder(user_id=user.id, service_id=service.id,
                           status="awaiting_payment", idempotency_key=key,
                           amount_cents=service.price_cents,
                           budget_cents=service.price_cents,
                           requirements=payload.requirements or {})
    db.add(order)
    db.commit()
    db.refresh(order)
    return _order_out(order)


@router.get("/orders")
def list_orders(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
                limit: int = Query(50, ge=1, le=200)):
    q = db.query(m.ServiceOrder).order_by(m.ServiceOrder.created_at.desc())
    if user.role != "owner":
        q = q.filter(m.ServiceOrder.user_id == user.id)
    return [_order_out(r) for r in q.limit(limit).all()]


@router.get("/orders/{order_id}")
def get_order(order_id: str, user: m.User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    return _order_out(_order_or_404(db, user, order_id))


@router.post("/orders/{order_id}/verify-payment")
def verify_payment(order_id: str, payload: VerifyPaymentIn,
                   user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Server-side payment verification: the payment event must exist,
    match the order amount, and be in a received/completed state.
    Only then is the fulfillment job created (via NEXUS)."""
    order = _order_or_404(db, user, order_id)
    if order.status != "awaiting_payment":
        raise HTTPException(status_code=422, detail=f"order is {order.status}, not awaiting_payment")
    try:
        event_id = as_uuid(payload.payment_event_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Payment event not found")
    event = db.get(m.PaymentEvent, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Payment event not found")
    if event.amount_cents != order.amount_cents:
        raise HTTPException(status_code=422, detail=(
            f"payment event amount {event.amount_cents}c does not match order {order.amount_cents}c"))
    if event.status not in ("received", "completed", "succeeded"):
        raise HTTPException(status_code=422, detail=f"payment event status is {event.status}, not received/completed")
    import datetime as dt
    order.payment_event_id = event.id
    order.payment_verified_at = dt.datetime.now(dt.timezone.utc)
    order.status = "paid"
    job = nexus.create_task(db, user, f"Fulfill service order {order.id}",
                            kind="service_fulfillment",
                            idempotency_key=f"fulfill-{order.id}",
                            description="Business service fulfillment (payment verified server-side).")
    order.nexus_job_id = job.id
    order.status = "queued"
    db.commit()
    db.refresh(order)
    return {**_order_out(order),
            "note": "Payment verified server-side; fulfillment job created."}


@router.post("/orders/{order_id}/deliverables", status_code=201)
def add_deliverable(order_id: str, payload: DeliverableIn,
                    owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    order = _order_or_404(db, owner, order_id)
    if order.status in ("awaiting_payment", "paid"):
        raise HTTPException(status_code=422, detail="cannot deliver an unpaid / unfulfilled order")
    row = m.OrderDeliverable(service_order_id=order.id, kind=payload.kind,
                             ref=payload.ref, private=True)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": str(row.id), "kind": row.kind, "private": row.private}


@router.get("/orders/{order_id}/deliverables")
def list_deliverables(order_id: str, user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    order = _order_or_404(db, user, order_id)
    rows = db.query(m.OrderDeliverable).filter(m.OrderDeliverable.service_order_id == order.id).all()
    return [{"id": str(r.id), "kind": r.kind, "ref": r.ref, "private": r.private} for r in rows]


@router.post("/orders/{order_id}/revisions", status_code=201)
def request_revision(order_id: str, payload: RevisionIn,
                     user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    order = _order_or_404(db, user, order_id)
    credits.precheck(db, user, "service_revision")
    row = m.OrderRevision(service_order_id=order.id, note=payload.note, status="requested")
    db.add(row)
    order.status = "revision_requested"
    db.flush()
    credits.spend(db, user, "service_revision")
    db.refresh(row)
    return {"id": str(row.id), "note": row.note, "status": row.status}


@router.get("/commission")
def commission(_owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Commission is a configurable UNSET setting — never defaulted to
    5% (C3). Finalize commercial terms with the owner before launch."""
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == COMMISSION_SETTING_KEY).first()
    value = (row.value or {}).get("pct") if row else None
    return {"commission_pct": value,
            "note": ("Unset — the 5% figure in the blueprints is a proposed, "
                     "unfinalized concept, not a price or an enforced rate.")}
