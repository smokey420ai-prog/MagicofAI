"""Financial Agent router — owner-only money surface.

Every endpoint requires the owner role (``require_owner``) server-side:
this is the owner's money, and the finance surface lives on the owner page
only. The owner control panel (built by a parallel worker) links here and
embeds a read-only summary via ``GET /finance/summary``.

No endpoint moves real money. Payout/refund requests create a pending row
plus a pending ``ApprovalItem``; the owner approves at
``PATCH /owner/approvals/{id}`` and the provider is stubbed until real
Stripe keys are supplied.
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import finance_agent
from core.deps import get_db
from core.ids import as_uuid
from core.owner_gateway import require_owner_assistant_scope
from core.security import require_owner

router = APIRouter(prefix="/finance", tags=["finance"],
                   dependencies=[Depends(require_owner_assistant_scope("finance"))])


class AskIn(BaseModel):
    question: str = Field(min_length=1, max_length=1000)


class PayoutIn(BaseModel):
    amount_cents: int = Field(gt=0)
    destination_id: str | None = None
    destination_label: str = Field(min_length=1, max_length=255)


class RefundIn(BaseModel):
    amount_cents: int = Field(gt=0)
    user_id: str | None = None
    subscription_id: str | None = None
    reason: str | None = None


class DestinationIn(BaseModel):
    label: str = Field(min_length=1, max_length=255)
    detail: str | None = None
    destination_type: str = Field(default="stripe_business")  # stripe_business|debit_card|reinvestment
    is_default: bool = False


def _uuid_or_404(raw: str):
    try:
        return as_uuid(raw)
    except ValueError:
        raise HTTPException(status_code=404, detail="Not found")


# ------------------------------------------------------------------ summary
@router.get("/summary")
def summary(
    days: int = Query(default=30, ge=1, le=365),
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    """Single owner-only summary endpoint for the owner page / control panel:
    revenue, costs, earnings, pending payouts, open flags — all reconciled
    to the ledger tables. Read-only."""
    return finance_agent.finance_summary(db, owner, days=days)


@router.get("/flags")
def flags(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Open financial problem flags (failed payments, budgets, payouts)."""
    return {"flags": finance_agent.check_flags(db, owner),
            "provider": finance_agent.provider_status()}


@router.post("/ask")
def ask(payload: AskIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Ask the Financial Agent a plain-language money question."""
    return finance_agent.answer_question(db, owner, payload.question)


# -------------------------------------------------------------- tax + export
@router.get("/tax-summary")
def tax_summary(
    year: int = Query(default=None, ge=2000, le=2100),
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    year = year or dt.datetime.now(dt.timezone.utc).year
    return finance_agent.tax_summary(db, owner, year)


@router.get("/export.csv")
def export_csv(
    year: int = Query(default=None, ge=2000, le=2100),
    kind: str = Query(default="all"),
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    year = year or dt.datetime.now(dt.timezone.utc).year
    text = finance_agent.export_csv(db, owner, year, kind=kind)
    return StreamingResponse(
        iter([text]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=magic-of-ai-finance-{year}-{kind}.csv"},
    )


# ------------------------------------------------------- destinations/payouts
@router.get("/destinations")
def list_destinations(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    rows = (
        db.query(m.PayoutDestination)
        .filter(m.PayoutDestination.owner_id == owner.id)
        .order_by(m.PayoutDestination.created_at.asc())
        .all()
    )
    return [
        {
            "id": str(r.id),
            "label": r.label,
            "detail": r.detail,
            "destination_type": r.destination_type,
            "is_default": r.is_default,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/destinations", status_code=201)
def create_destination(payload: DestinationIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    if payload.destination_type not in ("stripe_business", "debit_card", "reinvestment"):
        raise HTTPException(status_code=422, detail="destination_type must be stripe_business|debit_card|reinvestment (Stripe only)")
    if payload.is_default:
        for r in db.query(m.PayoutDestination).filter(m.PayoutDestination.owner_id == owner.id).all():
            r.is_default = False
    dest = m.PayoutDestination(
        owner_id=owner.id, label=payload.label, detail=payload.detail,
        destination_type=payload.destination_type, is_default=payload.is_default,
    )
    db.add(dest)
    db.commit()
    db.refresh(dest)
    return {
        "id": str(dest.id), "label": dest.label, "detail": dest.detail,
        "destination_type": dest.destination_type, "is_default": dest.is_default,
    }


@router.get("/payouts")
def list_payouts(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    rows = (
        db.query(m.Withdrawal)
        .filter(m.Withdrawal.owner_id == owner.id)
        .order_by(m.Withdrawal.requested_at.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": str(r.id),
            "amount_cents": r.amount_cents,
            "destination": r.destination,
            "status": r.status,
            "transaction_id": r.transaction_id,
            "requested_at": r.requested_at.isoformat() if r.requested_at else None,
            "processed_at": r.processed_at.isoformat() if r.processed_at else None,
            "error_message": r.error_message,
        }
        for r in rows
    ]


@router.post("/payouts", status_code=201)
def request_payout(payload: PayoutIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Request a payout. Approval-gated: creates a pending Withdrawal + a
    pending ApprovalItem. No money moves here."""
    return finance_agent.request_payout(
        db, owner, payload.amount_cents, payload.destination_id, payload.destination_label,
    )


@router.get("/refunds")
def list_refunds(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    rows = db.query(m.Refund).order_by(m.Refund.created_at.desc()).limit(100).all()
    return [
        {
            "id": str(r.id),
            "user_id": str(r.user_id) if r.user_id else None,
            "subscription_id": str(r.subscription_id) if r.subscription_id else None,
            "amount_cents": r.amount_cents,
            "reason": r.reason,
            "status": r.status,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/refunds", status_code=201)
def request_refund(payload: RefundIn, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """No-refunds policy (owner direction Dec 19, 2026): there is no
    refund-request flow anywhere in the app, for subscriptions,
    marketplace purchases, credits, themes, or anything else paid.
    All sales are final. Any owner-initiated exception is manual in
    the Stripe Dashboard only — never automatic, never in-app."""
    raise HTTPException(status_code=403, detail=(
        "No-refunds policy: all sales in Magic of AI are final and there "
        "is no refund-request flow. Cancel a subscription anytime to stop "
        "future billing; access continues to the end of the period. "
        "Owner exceptions, if any, are manual in Stripe only."))


@router.get("/ledger")
def ledger(
    limit: int = Query(default=50, ge=1, le=500),
    owner: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    """Combined ledger view: revenue entries + AI costs + expenses, newest
    first, with the reconciliation totals from /finance/summary."""
    from sqlalchemy import func

    summary = finance_agent.finance_summary(db, owner)
    revenue = (
        db.query(m.LedgerEntry).order_by(m.LedgerEntry.created_at.desc()).limit(limit).all()
    )
    costs = (
        db.query(m.CostRecord).order_by(m.CostRecord.created_at.desc()).limit(limit).all()
    )
    expenses = (
        db.query(m.Expense).order_by(m.Expense.created_at.desc()).limit(limit).all()
    )
    return {
        "revenue": [
            {"id": str(r.id), "kind": r.kind, "amount_cents": r.amount_cents,
             "description": r.description, "status": r.status,
             "created_at": r.created_at.isoformat() if r.created_at else None}
            for r in revenue
        ],
        "ai_costs": [
            {"id": str(r.id), "job_type": r.job_type, "provider": r.provider,
             "cost_cents": r.cost_cents, "description": r.description,
             "created_at": r.created_at.isoformat() if r.created_at else None}
            for r in costs
        ],
        "expenses": [
            {"id": str(r.id), "category": r.category, "amount_cents": r.amount_cents,
             "description": r.description,
             "created_at": r.created_at.isoformat() if r.created_at else None}
            for r in expenses
        ],
        "totals": {
            "gross_settled_cents": summary["revenue"]["gross_settled_cents"],
            "ai_cost_total_cents": summary["costs"]["ai_cost_total_cents"],
            "expenses_total_cents": summary["costs"]["expenses_total_cents"],
            "net_cents": summary["net"]["net_cents"],
            "available_to_withdraw_cents": summary["net"]["available_to_withdraw_cents"],
        },
        "reconciliation": summary["net"]["reconciliation"],
    }
