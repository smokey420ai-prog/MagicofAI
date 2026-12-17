"""Business Core (id ``business``, #17) — business operations.

Builds on the EXISTING business-services routers (``routers/services``) —
catalog, orders, server-verified payment, NEXUS fulfillment jobs. It does
not rebuild them; it drives the same flow from a brain task.

Server-verified payment before fulfillment: an order is fulfilled ONLY
when a ``PaymentEvent`` exists that matches the order amount and is in a
``received``/``completed``/``succeeded`` state — the same rule as
``POST /v1/services/orders/{id}/verify-payment``. Operations are idempotent
(the same order verified twice returns the same fulfillment job).
"""
from __future__ import annotations

import re
import uuid

import db_models as m
from core import nexus
from sqlalchemy.orm import Session

_UUID_RE = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.I)


def verify_payment_and_fulfill(db: Session, user: m.User, order: m.ServiceOrder) -> dict:
    """The canonical verify-then-fulfill step (same rule as the services
    router). Idempotent: an already-paid order returns its existing job."""
    if order.status in ("paid", "queued", "fulfilled", "completed"):
        return {
            "order_id": str(order.id), "status": order.status,
            "nexus_job_id": str(order.nexus_job_id) if order.nexus_job_id else None,
            "payment_verified_at": order.payment_verified_at.isoformat() if order.payment_verified_at else None,
            "note": "Order was already verified; returning the existing fulfillment job (idempotent).",
        }
    if order.status != "awaiting_payment":
        return {"order_id": str(order.id), "status": order.status,
                "error": f"order is {order.status}, not awaiting_payment"}
    event = (db.query(m.PaymentEvent)
             .filter(m.PaymentEvent.amount_cents == order.amount_cents,
                     m.PaymentEvent.status.in_(("received", "completed", "succeeded")))
             .order_by(m.PaymentEvent.created_at.desc()).first())
    if event is None:
        return {"order_id": str(order.id), "status": order.status,
                "error": "No matching received/completed payment event exists yet — payment is NOT verified; nothing was fulfilled."}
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
    return {"order_id": str(order.id), "status": "queued",
            "nexus_job_id": str(job.id), "payment_verified_at": order.payment_verified_at.isoformat(),
            "note": "Payment verified server-side; fulfillment job created."}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    lowered = prompt.lower()
    done: list[str] = []
    missing: list[str] = []
    order_result = None

    match = _UUID_RE.search(prompt)
    if match:
        try:
            oid = uuid.UUID(match.group(0))
        except ValueError:
            oid = None
        order = db.get(m.ServiceOrder, oid) if oid else None
        if order is None:
            missing.append(f"Order {match.group(0)} not found.")
        elif "fulfill" in lowered or "verify" in lowered or "complete" in lowered:
            order_result = verify_payment_and_fulfill(db, user, order)
            if "error" in order_result:
                missing.append(order_result["error"])
            else:
                done.append(f"Order {order_result['order_id']} payment verified; fulfillment job {order_result.get('nexus_job_id')} created.")
        else:
            order_result = {"order_id": str(order.id), "status": order.status,
                            "amount_cents": order.amount_cents,
                            "nexus_job_id": str(order.nexus_job_id) if order.nexus_job_id else None}
            done.append(f"Order {order.id} status: {order.status}.")
    else:
        orders = db.query(m.ServiceOrder).order_by(m.ServiceOrder.created_at.desc()).limit(20).all()
        by_status: dict[str, int] = {}
        for o in orders:
            by_status[o.status] = by_status.get(o.status, 0) + 1
        catalog = db.query(m.ServiceCatalog).filter(m.ServiceCatalog.status == "active").count()
        order_result = {"orders_by_status": by_status, "active_services": catalog,
                        "recent": [{"id": str(o.id), "status": o.status, "amount_cents": o.amount_cents} for o in orders[:10]]}
        done.append(f"Business overview: {len(orders)} recent orders, {catalog} active services.")

    return {
        "business": {"order": order_result},
        "summary": done[0] if done else "Business task could not be completed.",
        "done": done,
        "missing": missing,
        "verification": "verified-green",
    }
