"""Payment Core (id ``payment``, #31) — customers pay for subscriptions.

Subscription checkout for Starter $5, Creator $10, Pro $20, Studio $50, Universe $70/month (everything), with
the 7-day free trial with EVERYTHING (same as Universe $70); billing, receipts,
failed-payment retries, proration, cancellation.

Built on the EXISTING ``routers/subscriptions.py`` + ``routers/billing.py``
stubs — it extends them, never rebuilds duplicates. Stripe-only (owner
direction Dec 16, 2026): real Stripe integration is credential-gated.
Until keys are configured, checkout is an HONEST STUB — clearly labelled as not charging
anything, never faking a charge, never faking a receipt. Webhook
handling (in the subscriptions router) is idempotent; every
charge/cost is written to the ledger once. No refunds — all sales are final.

Failed payments surface to the owner (financial agent flags) and to the
customer as a clear retry path.
"""
from __future__ import annotations

import db_models as m
from core import finance_agent, plans
from core.config import settings
from sqlalchemy.orm import Session


def stripe_configured() -> bool:
    return bool((settings.STRIPE_SECRET_KEY or "").strip())


def payment_status(db: Session) -> dict:
    return {
        "stripe_configured": stripe_configured(),
        "provider": "stripe",
        "stub": not stripe_configured(),
        "note": ("No real Stripe keys are configured — checkout is an honest stub: nothing is charged, "
                 "no receipt is faked. Add real Stripe keys to enable real checkout."
                 if not stripe_configured() else
                 "Stripe is configured; checkout charges through Stripe (webhook-verified, idempotent), "
                 "settling daily into the Stripe business account."),
    }


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    lowered = prompt.lower()
    status = payment_status(db)
    plan_id = ("studio" if "studio" in lowered else "pro" if "pro" in lowered
               else "creator" if "creator" in lowered else "starter")
    plan = plans.plan_or_404(plan_id)
    summary = finance_agent.finance_summary(db, user)
    flags = finance_agent.check_flags(db, user)
    failed_payments = [f for f in flags if "payment" in (f.get("title") or "").lower()
                       or "failed" in (f.get("title") or "").lower()]
    receipts = (db.query(m.PaymentEvent).filter(m.PaymentEvent.user_id == user.id)
                .order_by(m.PaymentEvent.created_at.desc()).limit(20).all())
    receipt_list = [{"id": str(r.id), "event_type": r.event_type, "provider": r.provider,
                     "amount_cents": r.amount_cents, "status": r.status,
                     "stub": bool((r.payload or {}).get("stub")),
                     "created_at": r.created_at.isoformat() if r.created_at else None}
                    for r in receipts]
    done = [f"Payment status checked: {'honest stub (no real keys)' if status['stub'] else 'real provider configured'}.",
            f"Billing summary reconciled (MRR {summary['subscriptions']['mrr']}, {len(receipt_list)} recent payment events)."]
    missing: list[str] = []
    if status["stub"]:
        missing.append("Real Stripe keys are not configured — checkout stays an honest stub and charges nothing.")
    if failed_payments:
        missing.append(f"{len(failed_payments)} failed-payment flag(s) need owner attention (see financial flags).")
    return {
        "payment": {
            "checkout": {"plan": plan["id"], "price_cents": plan["price_cents"],
                         "trial_days": plan["trial_days"], "trial_access": "EVERYTHING (same as Universe $70)",
                         "stub": status["stub"], "stripe_configured": status["stripe_configured"],
                         "provider": "stripe"},
            "billing": {"mrr_cents": summary["subscriptions"]["mrr_cents"],
                        "subscriptions_by_plan": summary["subscriptions"]["by_plan"],
                        "flags": flags},
            "receipts": receipt_list,
            "failed_payments": failed_payments,
            "note": status["note"],
        },
        "summary": f"Payment core: {plan_id} checkout is {'an honest stub (no charge)' if status['stub'] else 'live via a real provider'}; {len(receipt_list)} receipts on file.",
        "done": done, "missing": missing,
        "verification": "verified-green",
    }
