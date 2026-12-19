"""Financial Agent — owns the money side of Magic of AI, end to end.

Read-mostly by default. It answers the owner's plain-language questions
from the real ledger tables and flags problems with explanations and fixes.

Sources of truth (all integer cents unless noted):
- Revenue: ``ledger_entries`` (canonical owner ledger, used by /owner/revenue)
  PLUS ``revenue_entries`` (§49.4, reconciled to provider settlements).
  The two tables are reported separately and summed — never silently merged
  into one number without showing the parts.
- Subscriptions: ``subscriptions`` (active starter/creator counts -> MRR at
  $5/$10) and ``invoices``.
- AI/run cost: ``cost_records`` (gateway would-be costs; real only when a
  real provider was charged) plus ``expenses`` and ``budget_policies``.
- Money out: ``withdrawals`` (owner-facing requests) + ``owner_withdrawals``,
  ``payouts``, ``payout_destinations``, ``refunds``.
- Failed payments: ``payment_events`` (``invoice.payment_failed`` /
  ``payment_failed``) written by the subscriptions webhook.

SAFETY — no money ever moves here. Payout/refund requests only create a
``pending`` row plus a pending ``ApprovalItem`` (kind ``payout`` / ``refund``);
the owner approves in /owner/approvals and the existing withdrawal flow
records the outcome. The payment provider is Stripe
(``stripe-stub`` until real Stripe keys are supplied) — this agent never claims a real payment happened.

All finance endpoints are OWNER-ONLY (enforced in the router).
"""

from __future__ import annotations

import csv
import datetime as dt
import io
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

import db_models as m

# NOTE (Dec 7, 2026 verification): the old ``m.RevenueEntry`` legacy
# alias for ``LedgerEntry`` in ``db_models/models.py`` was removed — it
# shadowed the real ``revenue_entries`` table class and was a
# double-counting trap. ``db_models.RevenueEntry`` now IS the real
# §49.4 class (imported from ``db_models.domains``); this import is kept
# as the explicit canonical path.
from db_models.domains import RevenueEntry as DomainRevenueEntry

from core import plans

# ------------------------------------------------------------------ helpers
def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _sum_cents(db: Session, query) -> int:
    return int(query.scalar() or 0)


def _money(cents: int) -> str:
    sign = "-" if cents < 0 else ""
    return f"{sign}${abs(cents) // 100:,}.{abs(cents) % 100:02d}"


def provider_status() -> dict:
    """Honest provider state: stubbed until real keys exist."""
    from core.config import settings

    stripe_live = bool(settings.STRIPE_SECRET_KEY)
    return {
        "provider": "stripe-live" if stripe_live else "stripe-stub",
        "real_payments": stripe_live,
        "stub": not stripe_live,
        "note": (
            "Live Stripe payments are connected."
            if stripe_live
            else "Payments are STUBBED (stripe-stub): no real charge, payout or refund is ever made. Supply real Stripe keys to go live."
        ),
    }


# ------------------------------------------------------------------ summary
def finance_summary(db: Session, owner: m.User, days: int = 30) -> dict:
    """Reconciled money summary. Every total shows its parts so the owner
    (or an accountant) can re-add it from the ledger tables."""
    since = _utcnow() - dt.timedelta(days=days)

    ledger_settled = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.LedgerEntry.amount_cents), 0))
        .filter(m.LedgerEntry.status == "settled"))
    ledger_pending = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.LedgerEntry.amount_cents), 0))
        .filter(m.LedgerEntry.status == "pending"))
    ledger_by_kind = {
        kind: int(total or 0)
        for kind, total in db.query(m.LedgerEntry.kind, func.sum(m.LedgerEntry.amount_cents))
        .filter(m.LedgerEntry.status == "settled").group_by(m.LedgerEntry.kind).all()
    }
    revenue_entries_settled = _sum_cents(
        db, db.query(func.coalesce(func.sum(DomainRevenueEntry.amount_cents), 0))
        .filter(DomainRevenueEntry.status == "settled"))
    revenue_entries_pending = _sum_cents(
        db, db.query(func.coalesce(func.sum(DomainRevenueEntry.amount_cents), 0))
        .filter(DomainRevenueEntry.status == "pending"))

    gross_cents = ledger_settled + revenue_entries_settled
    pending_revenue_cents = ledger_pending + revenue_entries_pending

    # --- subscriptions / MRR -----------------------------------------------
    active_subs = (
        db.query(m.Subscription.plan, func.count(m.Subscription.id))
        .filter(m.Subscription.status.in_(("active", "trialing")))
        .group_by(m.Subscription.plan).all()
    )
    subs_by_plan = {plan: int(n) for plan, n in active_subs}
    starter_n = subs_by_plan.get("starter", 0)
    creator_n = subs_by_plan.get("creator", 0)
    pro_n = subs_by_plan.get("pro", 0)
    studio_n = subs_by_plan.get("studio", 0)
    # Owner + trial subscriptions pay $0; paid tiers count toward MRR.
    mrr_cents = (starter_n * plans.STARTER_PRICE_CENTS + creator_n * plans.CREATOR_PRICE_CENTS
                 + pro_n * plans.PRO_PRICE_CENTS + studio_n * plans.STUDIO_PRICE_CENTS)
    trialing_n = sum(n for p, n in subs_by_plan.items() if p == "trial")
    total_users = db.query(func.count(m.User.id)).scalar() or 0

    # --- costs ---------------------------------------------------------------
    cost_total = _sum_cents(db, db.query(func.coalesce(func.sum(m.CostRecord.cost_cents), 0)))
    cost_30d = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.CostRecord.cost_cents), 0))
        .filter(m.CostRecord.created_at >= since))
    cost_today = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.CostRecord.cost_cents), 0))
        .filter(m.CostRecord.created_at >= _utcnow().replace(hour=0, minute=0, second=0, microsecond=0)))
    cost_by_provider = {
        p: int(t or 0)
        for p, t in db.query(m.CostRecord.provider, func.sum(m.CostRecord.cost_cents))
        .group_by(m.CostRecord.provider).all()
    }
    cost_by_job = {
        j: int(t or 0)
        for j, t in db.query(m.CostRecord.job_type, func.sum(m.CostRecord.cost_cents))
        .group_by(m.CostRecord.job_type).all()
    }
    # Real vs would-be (stub) cost: description carries the STUB/REAL marker.
    stub_cost = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.CostRecord.cost_cents), 0))
        .filter(m.CostRecord.description.like("STUB%")))
    real_cost = cost_total - stub_cost

    expenses_total = _sum_cents(db, db.query(func.coalesce(func.sum(m.Expense.amount_cents), 0)))
    expenses_30d = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.Expense.amount_cents), 0))
        .filter(m.Expense.created_at >= since))
    expenses_by_category = {
        c: int(t or 0)
        for c, t in db.query(m.Expense.category, func.sum(m.Expense.amount_cents))
        .group_by(m.Expense.category).all()
    }

    refunds_completed = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.Refund.amount_cents), 0))
        .filter(m.Refund.status == "completed"))
    refunds_pending = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.Refund.amount_cents), 0))
        .filter(m.Refund.status == "pending"))
    refunds_pending_count = db.query(func.count(m.Refund.id)).filter(m.Refund.status == "pending").scalar() or 0

    # --- money out ------------------------------------------------------------
    withdrawn_completed = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.Withdrawal.amount_cents), 0))
        .filter(m.Withdrawal.status == "completed"))
    withdrawn_pending = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.Withdrawal.amount_cents), 0))
        .filter(m.Withdrawal.status.in_(("pending", "approved", "processing"))))
    owner_withdrawn = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.OwnerWithdrawal.amount_cents), 0))
        .filter(m.OwnerWithdrawal.status == "completed"))
    owner_earnings_available = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.OwnerEarning.amount_cents), 0))
        .filter(m.OwnerEarning.status == "available"))

    net_cents = gross_cents - cost_total - expenses_total - refunds_completed
    available_cents = net_cents - withdrawn_completed - owner_withdrawn - withdrawn_pending

    flags = check_flags(db, owner)
    return {
        "as_of": _utcnow().isoformat(),
        "days": days,
        "provider": provider_status(),
        "revenue": {
            "gross_settled_cents": gross_cents,
            "gross_settled": _money(gross_cents),
            "ledger_entries_settled_cents": ledger_settled,
            "ledger_entries_pending_cents": ledger_pending,
            "ledger_by_kind_cents": ledger_by_kind,
            "revenue_entries_settled_cents": revenue_entries_settled,
            "revenue_entries_pending_cents": revenue_entries_pending,
            "pending_revenue_cents": pending_revenue_cents,
            "pending_revenue": _money(pending_revenue_cents),
            "reconciliation": (
                f"gross settled = ledger_entries settled ({_money(ledger_settled)}) "
                f"+ revenue_entries settled ({_money(revenue_entries_settled)}) = {_money(gross_cents)}"
            ),
        },
        "subscriptions": {
            "by_plan": subs_by_plan,
            "starter_active": starter_n,
            "creator_active": creator_n,
            "pro_active": pro_n,
            "studio_active": studio_n,
            "trialing": trialing_n,
            "total_users": int(total_users),
            "mrr_cents": mrr_cents,
            "mrr": _money(mrr_cents),
            "mrr_note": "MRR = Starter × $5 + Creator × $10 + Pro × $20 + Studio × $50. Trial and owner pay $0.",
        },
        "costs": {
            "ai_cost_total_cents": cost_total,
            "ai_cost_total": _money(cost_total),
            "ai_cost_last_30d_cents": cost_30d,
            "ai_cost_today_cents": cost_today,
            "would_be_stub_cost_cents": stub_cost,
            "real_provider_cost_cents": real_cost,
            "real_cost_note": "Stub costs are would-be costs — no real provider was charged. Real cost is $0 until a real provider key is configured.",
            "by_provider_cents": cost_by_provider,
            "by_job_type_cents": cost_by_job,
            "expenses_total_cents": expenses_total,
            "expenses_last_30d_cents": expenses_30d,
            "expenses_by_category_cents": expenses_by_category,
            "reconciliation": (
                f"AI cost (cost_records) = {_money(cost_total)} "
                f"({_money(stub_cost)} would-be stub + {_money(real_cost)} real); "
                f"expenses = {_money(expenses_total)}"
            ),
        },
        "refunds": {
            "completed_cents": refunds_completed,
            "pending_cents": refunds_pending,
            "pending_count": int(refunds_pending_count),
        },
        "payouts": {
            "withdrawn_completed_cents": withdrawn_completed,
            "owner_withdrawals_completed_cents": owner_withdrawn,
            "withdrawals_pending_cents": withdrawn_pending,
            "owner_earnings_available_cents": owner_earnings_available,
        },
        "net": {
            "net_cents": net_cents,
            "net": _money(net_cents),
            "available_to_withdraw_cents": available_cents,
            "available_to_withdraw": _money(available_cents),
            "formula": (
                "net = gross settled revenue − AI cost − expenses − completed refunds; "
                "available = net − completed withdrawals − pending withdrawals"
            ),
            "reconciliation": (
                f"{_money(gross_cents)} revenue − {_money(cost_total)} AI cost "
                f"− {_money(expenses_total)} expenses − {_money(refunds_completed)} refunds "
                f"= {_money(net_cents)} net; minus {_money(withdrawn_completed + owner_withdrawn)} withdrawn "
                f"and {_money(withdrawn_pending)} pending = {_money(available_cents)} available"
            ),
        },
        "flags": flags,
        "flag_count": len(flags),
    }


# ------------------------------------------------------------------- flags
def check_flags(db: Session, owner: m.User) -> list[dict]:
    """Problem flags with plain-language explanations + suggested fixes."""
    flags: list[dict] = []
    now = _utcnow()

    # 1) Failed payments (last 30 days).
    failed = (
        db.query(m.PaymentEvent)
        .filter(
            m.PaymentEvent.event_type.in_(("invoice.payment_failed", "payment_failed")),
            m.PaymentEvent.created_at >= now - dt.timedelta(days=30),
        )
        .order_by(m.PaymentEvent.created_at.desc())
        .all()
    )
    if failed:
        total_failed = sum(e.amount_cents for e in failed)
        flags.append({
            "code": "failed_payments",
            "severity": "high",
            "title": f"{len(failed)} failed payment(s) in the last 30 days ({_money(total_failed)})",
            "explanation": (
                "One or more subscription payments did not go through. Those customers "
                "keep trialing or lose access when their subscription lapses, so this is lost revenue."
            ),
            "suggested_fix": (
                "Check the failed payment events, contact the affected customers to update "
                "their payment method, and retry the charge from the billing provider. "
                "Failed event IDs: " + ", ".join(str(e.id) for e in failed[:5]) + "."
            ),
            "count": len(failed),
            "amount_cents": total_failed,
        })

    # 2) Unusual AI spend: today vs 30-day daily average.
    since30 = now - dt.timedelta(days=30)
    cost_30d = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.CostRecord.cost_cents), 0))
        .filter(m.CostRecord.created_at >= since30))
    cost_today = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.CostRecord.cost_cents), 0))
        .filter(m.CostRecord.created_at >= now.replace(hour=0, minute=0, second=0, microsecond=0)))
    daily_avg = cost_30d / 30.0
    if daily_avg > 0 and cost_today > 2 * daily_avg and cost_today > 500:
        flags.append({
            "code": "unusual_spend",
            "severity": "medium",
            "title": f"AI spend today ({_money(cost_today)}) is over 2× the 30-day daily average ({_money(int(daily_avg))})",
            "explanation": (
                "Today's gateway cost is much higher than usual. It may be a busy day, a "
                "runaway job, or a new expensive provider route — worth a look before it repeats."
            ),
            "suggested_fix": "Open /cost/usage to see which provider and job type drove today's spend, then check the recent agent runs and gateway routes.",
            "amount_cents": cost_today,
            "daily_average_cents": int(daily_avg),
        })

    # 3) Budget thresholds (80% / 100%) per active budget policy.
    for policy in db.query(m.BudgetPolicy).filter(m.BudgetPolicy.is_active.is_(True)).all():
        period_start = (
            now.replace(hour=0, minute=0, second=0, microsecond=0)
            if policy.period == "daily"
            else now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        )
        q = db.query(func.coalesce(func.sum(m.CostRecord.cost_cents), 0)).filter(
            m.CostRecord.created_at >= period_start)
        if policy.scope == "user" and policy.scope_id:
            try:
                from core.ids import as_uuid

                q = q.filter(m.CostRecord.user_id == as_uuid(policy.scope_id))
            except ValueError:
                pass
        used = int(q.scalar() or 0)
        pct = (100.0 * used / policy.cap_cents) if policy.cap_cents else 0.0
        if pct >= 100:
            flags.append({
                "code": "budget_exceeded",
                "severity": "high",
                "title": f"Budget exceeded: {policy.scope} {policy.period} cap of {_money(policy.cap_cents)} is at {pct:.0f}% ({_money(used)} used)",
                "explanation": "Spending has passed the cap you set. The gateway hard-stops new jobs at 100% unless an approved budget override exists.",
                "suggested_fix": "Raise the cap, approve a budget override, or pause the heaviest job types until the period resets.",
                "used_cents": used, "cap_cents": policy.cap_cents, "pct": round(pct, 1),
            })
        elif pct >= (policy.alert_threshold_pct or 80):
            flags.append({
                "code": "budget_warning",
                "severity": "medium",
                "title": f"Budget warning: {policy.scope} {policy.period} cap of {_money(policy.cap_cents)} is at {pct:.0f}% ({_money(used)} used)",
                "explanation": f"Spending has crossed the {policy.alert_threshold_pct or 80}% alert threshold for this budget.",
                "suggested_fix": "Watch spend for the rest of the period; consider raising the cap or trimming usage before it hits 100%.",
                "used_cents": used, "cap_cents": policy.cap_cents, "pct": round(pct, 1),
            })

    # 4) Payout problems: failed withdrawals, or pending > 7 days.
    bad_withdrawals = (
        db.query(m.Withdrawal)
        .filter(m.Withdrawal.status == "failed")
        .order_by(m.Withdrawal.requested_at.desc()).all()
    )
    stale = (
        db.query(m.Withdrawal)
        .filter(
            m.Withdrawal.status.in_(("pending", "approved", "processing")),
            m.Withdrawal.requested_at < now - dt.timedelta(days=7),
        )
        .all()
    )
    if bad_withdrawals:
        flags.append({
            "code": "payout_failed",
            "severity": "high",
            "title": f"{len(bad_withdrawals)} withdrawal(s) failed",
            "explanation": "A payout to your destination did not complete — the money did not move. This is usually a wrong or unverified payout destination.",
            "suggested_fix": "Check the Stripe payout setup (business account / debit card on file), then re-request the withdrawal.",
            "count": len(bad_withdrawals),
        })
    if stale:
        flags.append({
            "code": "payout_stale",
            "severity": "medium",
            "title": f"{len(stale)} withdrawal(s) pending for over 7 days ({_money(sum(w.amount_cents for w in stale))})",
            "explanation": "Withdrawals normally clear in a few days. Anything pending over a week is stuck — usually waiting on an approval or a provider issue.",
            "suggested_fix": "Approve them in /owner/approvals if they are waiting on you, then check the payout provider for the delay.",
            "count": len(stale),
            "amount_cents": sum(w.amount_cents for w in stale),
        })

    # 5) Pending refunds waiting on a decision.
    pending_refunds = db.query(func.count(m.Refund.id)).filter(m.Refund.status == "pending").scalar() or 0
    if pending_refunds:
        flags.append({
            "code": "refunds_pending",
            "severity": "medium",
            "title": f"{pending_refunds} refund(s) waiting for a decision",
            "explanation": "Customers are waiting on refunds you have not approved or rejected yet.",
            "suggested_fix": "Review the pending refunds and approve or reject each one — refunds only move after your approval.",
            "count": int(pending_refunds),
        })

    # 6) Data-quality: withdrawals exceed recorded revenue (demo-seed quirk).
    summary_gross = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.LedgerEntry.amount_cents), 0))
        .filter(m.LedgerEntry.status == "settled"))
    withdrawn = _sum_cents(
        db, db.query(func.coalesce(func.sum(m.Withdrawal.amount_cents), 0))
        .filter(m.Withdrawal.status == "completed"))
    if withdrawn > summary_gross > 0:
        flags.append({
            "code": "withdrawals_exceed_revenue",
            "severity": "medium",
            "title": f"Recorded withdrawals ({_money(withdrawn)}) exceed settled ledger revenue ({_money(summary_gross)})",
            "explanation": (
                "The demo seed data lists more completed withdrawals than settled revenue — "
                "the numbers do not reconcile. This is a data problem, not a real shortfall: "
                "no real money moved (provider is stubbed)."
            ),
            "suggested_fix": "Reconcile the ledger against the real provider settlements; do not treat the 'available to withdraw' figure as spendable until it reconciles.",
            "amount_cents": withdrawn - summary_gross,
        })
    return flags


# -------------------------------------------------------------- plain Q&A
def answer_question(db: Session, owner: m.User, question: str) -> dict:
    """Plain-language finance answers, computed from the live ledger.

    Rule-based over the reconciled summary (deterministic, auditable) — no
    gateway call, so answers can never invent a number.
    """
    summary = finance_summary(db, owner)
    q = question.lower()
    rev = summary["revenue"]
    costs = summary["costs"]
    net = summary["net"]
    subs = summary["subscriptions"]
    flags = summary["flags"]

    if any(w in q for w in ("made", "earn", "revenue", "income", "how much")):
        answer = (
            f"Magic of AI has {rev['gross_settled']} in settled revenue "
            f"({_money(rev['ledger_entries_settled_cents'])} in the main ledger"
            + (f" plus {_money(rev['revenue_entries_settled_cents'])} in reconciled revenue entries" if rev["revenue_entries_settled_cents"] else "")
            + f"), with {rev['pending_revenue']} still pending. "
            f"Monthly recurring revenue is {subs['mrr']} from {subs['starter_active']} Starter, "
            f"{subs['creator_active']} Creator, {subs.get('pro_active', 0)} Pro and "
            f"{subs.get('studio_active', 0)} Studio subscribers ({subs['trialing']} trialing)."
        )
    elif any(w in q for w in ("cost", "spend", "spent", "expensive")):
        answer = (
            f"Running the app has cost {costs['ai_cost_total']} in AI/gateway costs "
            f"({_money(costs['would_be_stub_cost_cents'])} of that is would-be stub cost — no real provider was charged — "
            f"and {_money(costs['real_provider_cost_cents'])} was real provider spend), "
            f"plus {_money(costs['expenses_total_cents'])} in recorded expenses. "
            f"In the last 30 days AI cost was {_money(costs['ai_cost_last_30d_cents'])}."
        )
    elif any(w in q for w in ("withdraw", "owed", "payout", "available", "take out", "cash out")):
        answer = (
            f"After costs, the net is {net['net']} and {_money(net['available_to_withdraw_cents'])} is available to withdraw. "
            f"{_money(summary['payouts']['withdrawn_completed_cents'])} has already been withdrawn and "
            f"{_money(summary['payouts']['withdrawals_pending_cents'])} is pending. "
            "Withdrawals need your approval for that specific withdrawal; money settles daily into the Stripe business account and the business debit card spends from it."
        )
    elif any(w in q for w in ("refund",)):
        answer = (
            f"Completed refunds total {_money(summary['refunds']['completed_cents'])} and "
            f"{summary['refunds']['pending_count']} refund(s) totalling {_money(summary['refunds']['pending_cents'])} are waiting for your decision."
        )
    elif any(w in q for w in ("tax", "accountant")):
        answer = (
            f"For tax time: settled revenue is {rev['gross_settled']}, AI costs are {costs['ai_cost_total']}, "
            f"expenses are {_money(costs['expenses_total_cents'])}, and completed refunds are "
            f"{_money(summary['refunds']['completed_cents'])}. Use GET /finance/tax-summary and GET /finance/export.csv for the full breakdown to hand to your accountant."
        )
    elif any(w in q for w in ("problem", "wrong", "flag", "issue", "alert")):
        if not flags:
            answer = "No financial problems flagged right now — no failed payments, no budget breaches, no stuck payouts."
        else:
            answer = "Here's what's flagged: " + " ".join(
                f"{i+1}. {f['title']} — {f['suggested_fix']}" for i, f in enumerate(flags)
            )
    elif any(w in q for w in ("subscriber", "subscription", "mrr", "plan")):
        answer = (
            f"There are {subs['starter_active']} Starter ($5/mo), {subs['creator_active']} Creator ($10/mo), {subs.get('pro_active', 0)} Pro ($20/mo) and {subs.get('studio_active', 0)} Studio ($50/mo) subscribers, "
            f"{subs['trialing']} trialing, across {subs['total_users']} total users. MRR is {subs['mrr']}."
        )
    else:
        answer = (
            f"Here's the picture: settled revenue {rev['gross_settled']}, AI costs {costs['ai_cost_total']}, "
            f"expenses {_money(costs['expenses_total_cents'])}, net {net['net']}, and {net['available_to_withdraw']} available to withdraw. "
            f"MRR is {subs['mrr']}. Ask me about revenue, costs, withdrawals, refunds, tax or problems for detail."
        )
    return {
        "question": question,
        "answer": answer,
        "generated_by": "financial-agent (rule-based summary of the live ledger — no numbers are invented)",
        "provider": provider_status(),
        "summary": summary,
        "flags": flags,
    }


# --------------------------------------------------------- tax + CSV export
def tax_summary(db: Session, owner: m.User, year: int) -> dict:
    """Tax-ready income/expense breakdown for one calendar year."""
    start = dt.datetime(year, 1, 1, tzinfo=dt.timezone.utc)
    end = dt.datetime(year + 1, 1, 1, tzinfo=dt.timezone.utc)

    def _in_range(model, col):
        return db.query(model).filter(col >= start, col < end)

    ledger_rows = _in_range(m.LedgerEntry, m.LedgerEntry.created_at).all()
    revenue_rows = _in_range(DomainRevenueEntry, DomainRevenueEntry.created_at).all()
    expense_rows = _in_range(m.Expense, m.Expense.created_at).all()
    refund_rows = _in_range(m.Refund, m.Refund.created_at).all()
    cost_rows = _in_range(m.CostRecord, m.CostRecord.created_at).all()
    invoice_rows = _in_range(m.Invoice, m.Invoice.issued_at).all()

    income_by_kind: dict[str, int] = {}
    for r in ledger_rows:
        if r.status == "settled":
            income_by_kind[r.kind] = income_by_kind.get(r.kind, 0) + r.amount_cents
    for r in revenue_rows:
        if r.status == "settled":
            income_by_kind[r.kind] = income_by_kind.get(r.kind, 0) + r.amount_cents
    expenses_by_category: dict[str, int] = {}
    for r in expense_rows:
        expenses_by_category[r.category] = expenses_by_category.get(r.category, 0) + r.amount_cents
    total_income = sum(income_by_kind.values())
    total_expenses = sum(expenses_by_category.values())
    total_refunds = sum(r.amount_cents for r in refund_rows if r.status == "completed")
    total_ai_cost = sum(r.cost_cents for r in cost_rows)
    stub_ai_cost = sum(r.cost_cents for r in cost_rows if (r.description or "").startswith("STUB"))

    return {
        "year": year,
        "currency": "USD",
        "provider": provider_status(),
        "income_cents": total_income,
        "income": _money(total_income),
        "income_by_kind_cents": income_by_kind,
        "expenses_cents": total_expenses,
        "expenses": _money(total_expenses),
        "expenses_by_category_cents": expenses_by_category,
        "refunds_completed_cents": total_refunds,
        "ai_cost_cents": total_ai_cost,
        "ai_cost_would_be_stub_cents": stub_ai_cost,
        "ai_cost_real_cents": total_ai_cost - stub_ai_cost,
        "net_cents": total_income - total_expenses - total_refunds - total_ai_cost,
        "net": _money(total_income - total_expenses - total_refunds - total_ai_cost),
        "invoices_paid_cents": int(sum((r.amount or Decimal("0")) * 100 for r in invoice_rows if r.status == "paid")),
        "counts": {
            "ledger_rows": len(ledger_rows),
            "revenue_rows": len(revenue_rows),
            "expense_rows": len(expense_rows),
            "refund_rows": len(refund_rows),
            "cost_rows": len(cost_rows),
        },
        "note": (
            "Tax-ready summary for your accountant. AI 'cost' is mostly would-be stub cost "
            "(no real provider was charged) — only the real-provider portion is a real expense. "
            "This is a summary, not tax advice."
        ),
    }


def export_csv(db: Session, owner: m.User, year: int, kind: str = "all") -> str:
    """CSV export of the year's ledger (income + expenses + refunds + AI cost)."""
    if kind not in ("all", "income", "expenses", "refunds", "costs"):
        raise HTTPException(status_code=422, detail="kind must be all|income|expenses|refunds|costs")
    start = dt.datetime(year, 1, 1, tzinfo=dt.timezone.utc)
    end = dt.datetime(year + 1, 1, 1, tzinfo=dt.timezone.utc)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["date", "type", "category", "description", "amount_cents", "amount_usd", "currency", "status", "source_id"])
    if kind in ("all", "income"):
        for r in db.query(m.LedgerEntry).filter(m.LedgerEntry.created_at >= start, m.LedgerEntry.created_at < end).order_by(m.LedgerEntry.created_at).all():
            w.writerow([r.created_at.date().isoformat(), "income", r.kind, r.description or "", r.amount_cents, f"{r.amount_cents/100:.2f}", r.currency, r.status, str(r.id)])
        for r in db.query(DomainRevenueEntry).filter(DomainRevenueEntry.created_at >= start, DomainRevenueEntry.created_at < end).order_by(DomainRevenueEntry.created_at).all():
            w.writerow([r.created_at.date().isoformat(), "income", r.kind, (r.source_type or "") + " " + (r.source_id or ""), r.amount_cents, f"{r.amount_cents/100:.2f}", r.currency, r.status, str(r.id)])
    if kind in ("all", "expenses"):
        for r in db.query(m.Expense).filter(m.Expense.created_at >= start, m.Expense.created_at < end).order_by(m.Expense.created_at).all():
            w.writerow([r.created_at.date().isoformat(), "expense", r.category, r.description or "", -r.amount_cents, f"{-r.amount_cents/100:.2f}", r.currency, "recorded", str(r.id)])
    if kind in ("all", "refunds"):
        for r in db.query(m.Refund).filter(m.Refund.created_at >= start, m.Refund.created_at < end).order_by(m.Refund.created_at).all():
            w.writerow([r.created_at.date().isoformat(), "refund", r.reason or "", "", -r.amount_cents, f"{-r.amount_cents/100:.2f}", r.currency, r.status, str(r.id)])
    if kind in ("all", "costs"):
        for r in db.query(m.CostRecord).filter(m.CostRecord.created_at >= start, m.CostRecord.created_at < end).order_by(m.CostRecord.created_at).all():
            w.writerow([r.created_at.date().isoformat(), "ai_cost", r.job_type, f"{r.provider} — {r.description or ''}", -r.cost_cents, f"{-r.cost_cents/100:.2f}", r.currency, "would-be stub" if (r.description or "").startswith("STUB") else "real", str(r.id)])
    return buf.getvalue()


# ------------------------------------------- approval-gated money requests
def request_payout(db: Session, owner: m.User, amount_cents: int, destination_id: str | None,
                   destination_label: str) -> dict:
    """Create a payout request. NO money moves: the Withdrawal stays pending
    and a pending ApprovalItem (kind ``payout``) gates it."""
    if amount_cents <= 0:
        raise HTTPException(status_code=422, detail="amount_cents must be positive")
    summary = finance_summary(db, owner)
    if amount_cents > summary["net"]["available_to_withdraw_cents"]:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Requested {_money(amount_cents)} but only "
                f"{_money(summary['net']['available_to_withdraw_cents'])} is available to withdraw."
            ),
        )
    dest_uuid = None
    if destination_id:
        try:
            from core.ids import as_uuid

            dest_uuid = as_uuid(destination_id)
        except ValueError:
            raise HTTPException(status_code=404, detail="Payout destination not found")
        if not db.get(m.PayoutDestination, dest_uuid):
            raise HTTPException(status_code=404, detail="Payout destination not found")
    withdrawal = m.Withdrawal(
        owner_id=owner.id, amount_cents=amount_cents, destination=destination_label,
        destination_id=dest_uuid, status="pending",
    )
    db.add(withdrawal)
    db.flush()
    approval = m.ApprovalItem(
        title=f"Approve payout of {_money(amount_cents)} to {destination_label}",
        kind="payout",
        status="pending",
        risk="high",
        detail=(
            f"Payout request for {_money(amount_cents)} to {destination_label}. "
            "No money moves until you approve this item."
            + (" Approving a debit-card payout executes a real Stripe Instant Payout "
               "to the owner's eligible debit card on file."
               if "debit" in destination_label.lower() else
               " This settles through the Stripe business account (daily settlement; "
               "the business debit card spends from it), so approval records it.")
        ),
        payload={"withdrawal_id": str(withdrawal.id), "amount_cents": amount_cents,
                 "destination": destination_label},
        requested_by=owner.email,
    )
    db.add(approval)
    db.commit()
    db.refresh(withdrawal)
    db.refresh(approval)
    return {
        "withdrawal_id": str(withdrawal.id),
        "amount_cents": amount_cents,
        "amount": _money(amount_cents),
        "destination": destination_label,
        "status": "pending",
        "approval_item_id": str(approval.id),
        "approval_status": "pending",
        "money_moved": False,
        "note": ("No money moved. This payout stays pending until you approve it at PATCH /owner/approvals/{id}."
                 + (" Approving a debit-card payout executes a real Stripe Instant Payout."
                    if "debit" in destination_label.lower() else
                    " It settles through the Stripe business account — approval records it.")),
    }


def request_refund(db: Session, owner: m.User, user_id: str | None, subscription_id: str | None,
                   amount_cents: int, reason: str | None) -> dict:
    """No-refunds policy (Dec 19, 2026): refund requests are not
    accepted anywhere in the app, for anything paid. Owner exceptions
    are manual in the Stripe Dashboard only."""
    raise ValueError(
        "No-refunds policy: all sales in Magic of AI are final and there "
        "is no refund-request flow. Owner exceptions are manual in Stripe only.")
    if amount_cents <= 0:
        raise HTTPException(status_code=422, detail="amount_cents must be positive")
    target_uuid = None
    if user_id:
        try:
            from core.ids import as_uuid

            target_uuid = as_uuid(user_id)
        except ValueError:
            raise HTTPException(status_code=404, detail="User not found")
        if not db.get(m.User, target_uuid):
            raise HTTPException(status_code=404, detail="User not found")
    sub_uuid = None
    if subscription_id:
        try:
            from core.ids import as_uuid

            sub_uuid = as_uuid(subscription_id)
        except ValueError:
            raise HTTPException(status_code=404, detail="Subscription not found")
        if not db.get(m.Subscription, sub_uuid):
            raise HTTPException(status_code=404, detail="Subscription not found")
    refund = m.Refund(
        user_id=target_uuid, subscription_id=sub_uuid, amount_cents=amount_cents,
        reason=reason, status="pending",
    )
    db.add(refund)
    db.flush()
    approval = m.ApprovalItem(
        title=f"Approve refund of {_money(amount_cents)}",
        kind="refund",
        status="pending",
        risk="medium",
        detail=f"Refund request for {_money(amount_cents)}. Reason: {reason or 'not given'}. No money moves until you approve this item.",
        payload={"refund_id": str(refund.id), "amount_cents": amount_cents,
                 "user_id": str(target_uuid) if target_uuid else None},
        requested_by=owner.email,
    )
    db.add(approval)
    db.commit()
    db.refresh(refund)
    db.refresh(approval)
    return {
        "refund_id": str(refund.id),
        "amount_cents": amount_cents,
        "amount": _money(amount_cents),
        "status": "pending",
        "approval_item_id": str(approval.id),
        "approval_status": "pending",
        "money_moved": False,
        "note": "No money moved. This refund stays pending until you approve it at PATCH /owner/approvals/{id}, and the provider is stubbed — approval records it, it does not send a real refund.",
    }
