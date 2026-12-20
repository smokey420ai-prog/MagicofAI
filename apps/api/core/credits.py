"""Credits — monthly subscription allowances + purchasable packs.

Owner direction Dec 19, 2026: each subscription comes with free credits
every month; the 7-day free trial comes with as many credits as the
$50 Studio subscription; users can buy more credits in the menu.

Allowances (per month while subscribed):
  Starter $5 -> 500 · Creator $10 -> 1,500 · Pro $20 -> 4,000 ·
  Studio $50 -> 10,000 · 7-day trial -> 10,000 (same as Studio, for
  the 7 days) · Owner -> unlimited (free forever, no credit constraint).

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


def spend(db: Session, user: m.User, action: str) -> int:
    """Spend credits for an action. Owner unlimited. Honest 402 when
    the balance cannot cover it — nothing is generated on credit.

    Returns the credits charged (0 for owner). The spend is recorded
    on the session's pending stack so a later failure in the same
    request (cap rejection, stub, provider failure) can refund
    exactly this spend via :func:`refund_pending`."""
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
    entry = m.CreditLedgerEntry(user_id=user.id, amount=-cost, kind="spend",
                                grant_key=None, note=action)
    db.add(entry)
    db.flush()
    entry_id = entry.id
    db.commit()
    db.info.setdefault("credit_pending_spends", []).append(
        {"entry_id": entry_id, "user_id": user.id, "action": action,
         "cost": cost})
    return cost


def pending_mark(db: Session) -> int:
    """Snapshot the pending-spend stack depth before a charged call."""
    return len(db.info.get("credit_pending_spends", []))


def refund(db: Session, user: m.User, action: str, reason: str,
           spend_entry_id=None) -> bool:
    """Write a refund ledger entry reversing one spend of ``action``.

    Idempotent per spend entry (grant_key ``refund:<entry_id>``), so
    the same spend can never be refunded twice. Owner spends nothing,
    so there is nothing to refund."""
    if plans.is_owner(user):
        return False
    cost = CREDIT_COSTS.get(action, 1)
    grant_key = f"refund:{spend_entry_id}" if spend_entry_id else None
    if grant_key:
        exists = (db.query(m.CreditLedgerEntry)
                  .filter(m.CreditLedgerEntry.user_id == user.id,
                          m.CreditLedgerEntry.grant_key == grant_key).first())
        if exists:
            return False
    db.add(m.CreditLedgerEntry(
        user_id=user.id, amount=cost, kind="refund",
        grant_key=grant_key, note=f"{action}: {reason}"[:200]))
    db.commit()
    return True


def refund_pending(db: Session, user: m.User, action: str,
                   reason: str) -> bool:
    """Refund the most recent not-yet-refunded spend of ``action``
    made in this session/request. No pending spend -> no refund
    (a failure before charging must not refund an older success)."""
    stack = db.info.get("credit_pending_spends", [])
    for i in range(len(stack) - 1, -1, -1):
        item = stack[i]
        if item["user_id"] == user.id and item["action"] == action:
            del stack[i]
            return refund(db, user, action, reason,
                          spend_entry_id=item["entry_id"])
    return False


def refund_since(db: Session, user: m.User, mark: int, action: str,
                 reason: str) -> bool:
    """Refund a spend of ``action`` only if one was charged after
    ``mark`` (see :func:`pending_mark`). Used around gateway calls,
    where the charge happens inside the callee before cap/provider
    checks: a failure before charging refunds nothing."""
    stack = db.info.get("credit_pending_spends", [])
    for i in range(len(stack) - 1, max(mark - 1, -1), -1):
        item = stack[i]
        if item["user_id"] == user.id and item["action"] == action:
            del stack[i]
            return refund(db, user, action, reason,
                          spend_entry_id=item["entry_id"])
    return False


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
