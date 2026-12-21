"""Credits — monthly subscription allowances + purchasable packs.

Owner direction Dec 19, 2026: each subscription comes with free credits
every month; the 7-day free trial comes with as many credits as the
$50 Studio subscription; users can buy more credits in the menu.

Allowances (per month while subscribed):
  Starter $5 -> 500 · Creator $10 -> 1,500 · Pro $20 -> 4,000 ·
  Studio $50 -> 10,000 · Universe $70 -> 15,000 (everything, Dec 21, 2026) ·
  7-day trial -> 10,000 (same as Studio, for the 7 days) ·
  Owner -> unlimited (free forever, no credit constraint).

Mechanics (real, ledger-backed — no fake counter):
- Every grant and spend is a ``credit_ledger`` row; balance is the sum.
- Monthly grants are idempotent per (user, period, tier); the trial
  grant is idempotent per user. Grants are ensured lazily on balance
  reads, entitlements, and spends, so a new month grants automatically.
- Spends: AI maker generations (image 5 credits, text 1) and gateway
  jobs (1 credit), integrated with the existing daily-cap checks.
  Insufficient balance raises an honest 402 naming the balance, the
  cost, and the Buy Credits path. Daily caps still apply on top.
- Purchased packs are granted ONLY by the verified Stripe webhook
  (checkout.session.completed, metadata kind=credit_pack), idempotent
  per Stripe session. No-refund policy covers credit purchases.
"""
from __future__ import annotations

import datetime as dt

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

import db_models as m

from . import plans

#: Monthly credit allowance per tier. Trial = Studio amount (Dec 19).
MONTHLY_CREDITS: dict[str, int] = {
    "free": 0,
    "starter": 500,
    "creator": 1500,
    "pro": 4000,
    "studio": 10000,
    "universe": 15000,
    "trial": 10000,
}

#: Purchasable packs: credits -> price cents (Stripe one-time Prices
#: created Dec 19, 2026; env STRIPE_PRICE_CREDITS_<credits>).
CREDIT_PACKS: dict[int, int] = {1000: 500, 3000: 1000, 10000: 2500}

#: Credit cost per action.
CREDIT_COSTS = {"maker_image": 5, "maker_text": 1, "gateway_job": 1, "crypto_agent_run": 1}


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def balance(db: Session, user: m.User) -> int:
    total = (db.query(func.coalesce(func.sum(m.CreditLedgerEntry.amount), 0))
             .filter(m.CreditLedgerEntry.user_id == user.id).scalar())
    return int(total or 0)


def _grant_once(db: Session, user: m.User, amount: int, kind: str,
                grant_key: str, note: str) -> bool:
    if amount <= 0:
        return False
    exists = (db.query(m.CreditLedgerEntry)
              .filter(m.CreditLedgerEntry.user_id == user.id,
                      m.CreditLedgerEntry.grant_key == grant_key).first())
    if exists:
        return False
    db.add(m.CreditLedgerEntry(user_id=user.id, amount=amount, kind=kind,
                               grant_key=grant_key, note=note))
    db.commit()
    return True


def ensure_grants(db: Session, user: m.User) -> dict:
    """Grant this period's allowance if not yet granted. Returns status."""
    tier = plans.get_user_tier(db, user)
    if tier == "owner":
        return {"tier": tier, "unlimited": True, "balance": None,
                "monthly_allowance": None}
    allowance = MONTHLY_CREDITS.get(tier, 0)
    if tier == "trial":
        _grant_once(db, user, allowance, "trial_grant", f"trial:{user.id}",
                    "7-day free trial credits (same amount as Studio $50/mo)")
    elif tier in plans.PURCHASABLE_PLAN_IDS:
        period = _now().strftime("%Y-%m")
        _grant_once(db, user, allowance, "subscription_grant",
                    f"sub:{period}:{tier}",
                    f"{plans.PLANS[tier]['name']} monthly credits ({period})")
    return {"tier": tier, "unlimited": False, "balance": balance(db, user),
            "monthly_allowance": allowance}


def grant_purchased(db: Session, user_id, credits: int, session_id: str) -> bool:
    """Grant a purchased pack — called ONLY from the verified Stripe
    webhook. Idempotent per checkout session."""
    user = db.get(m.User, user_id) if not isinstance(user_id, m.User) else user_id
    if user is None:
        return False
    return _grant_once(db, user, credits, "purchase", f"stripe:{session_id}",
                       f"Purchased credit pack ({credits:,} credits)")


def precheck(db: Session, user: m.User, action: str) -> int:
    """Verify balance covers ``action`` WITHOUT charging.

    No-refunds policy (owner direction Dec 19, 2026): we do not do
    refunds — of money or credits. So a charge is only ever written
    after the work succeeds; before the work we only pre-check caps
    and balance. A failed/stub generation is never charged in the
    first place, and a completed charge is final."""
    if plans.is_owner(user):
        return 0
    cost = CREDIT_COSTS.get(action, 1)
    ensure_grants(db, user)
    bal = balance(db, user)
    if bal < cost:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=(f"Not enough credits: this needs {cost} credit(s) and your "
                    f"balance is {bal}. Buy more credits from the Buy Credits "
                    f"menu, or wait for your next monthly grant. "
                    f"All sales are final (no-refunds policy)."))
    return cost


def spend(db: Session, user: m.User, action: str) -> int:
    """Final credit charge — call ONLY after the work succeeded.

    No-refunds policy: there is no credit-back/refund path anywhere.
    Callers pre-check with :func:`precheck` before generating and
    call this only on success, so failures are never charged and
    completed charges are never reversed. Owner unlimited."""
    cost = precheck(db, user, action)
    if cost == 0:
        return 0
    db.add(m.CreditLedgerEntry(user_id=user.id, amount=-cost, kind="spend",
                               grant_key=None, note=action))
    db.commit()
    return cost


def defer_charge(db: Session, user: m.User, action: str) -> int:
    """Pre-check now; write the charge only when the creation row is
    saved (maker success). If generation fails, no creation row is
    saved and no charge is ever written — no refund needed or given."""
    cost = precheck(db, user, action)
    if cost:
        db.info.setdefault("credit_deferred_charges", []).append(
            {"user_id": user.id, "action": action, "cost": cost})
    return cost


from sqlalchemy import event as _sa_event


@_sa_event.listens_for(Session, "before_flush")
def _flush_deferred_charges(session, flush_context, instances):
    """On maker success (an AiCreation row entering the session),
    write the deferred final charge in the same transaction."""
    queue = session.info.get("credit_deferred_charges")
    if not queue:
        return
    creations = [o for o in session.new if isinstance(o, m.AiCreation)]
    for creation in creations:
        for i, item in enumerate(queue):
            if item["user_id"] == creation.user_id:
                del queue[i]
                session.add(m.CreditLedgerEntry(
                    user_id=item["user_id"], amount=-item["cost"],
                    kind="spend", grant_key=None, note=item["action"]))
                break


def status_for(db: Session, user: m.User) -> dict:
    st = ensure_grants(db, user)
    rows = (db.query(m.CreditLedgerEntry)
            .filter(m.CreditLedgerEntry.user_id == user.id)
            .order_by(m.CreditLedgerEntry.created_at.desc()).limit(20).all())
    return {
        **st,
        "packs": [{"credits": c, "price_cents": p} for c, p in sorted(CREDIT_PACKS.items())],
        "costs": CREDIT_COSTS,
        "history": [{"amount": r.amount, "kind": r.kind, "note": r.note,
                     "created_at": r.created_at.isoformat() if r.created_at else None}
                    for r in rows],
        "note": ("Owner: unlimited credits, free forever." if st["unlimited"] else
                 "Monthly credits grant automatically while subscribed; "
                 "the 7-day trial includes 10,000 credits (same as Studio). "
                 "All sales are final (no-refunds policy)."),
    }
