"""Analytics & insights — read-only aggregates over existing tables.

- usage: studio jobs by studio + completions/failures
- cost: the existing cost ledger (``cost_records``)
- earnings: subscription MRR projection + owner ledger revenue
- insights: most-used studios, best-performing projects, success rates

Owner sees platform-wide numbers (``scope=all``); everyone else sees
only their own data. No model calls, no external data.
"""

from __future__ import annotations

import datetime as dt
from collections import Counter

from sqlalchemy import func
from sqlalchemy.orm import Session

import db_models as m

from core.plans import CREATOR_PRICE_CENTS, PRO_PRICE_CENTS, STARTER_PRICE_CENTS, STUDIO_PRICE_CENTS, UNIVERSE_PRICE_CENTS


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _as_aware(value: dt.datetime | None) -> dt.datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=dt.timezone.utc)
    return value


def usage_summary(db: Session, user: m.User | None, days: int = 30) -> dict:
    """Jobs by studio with completion/failure counts, for the window."""
    since = _utcnow() - dt.timedelta(days=days)
    query = db.query(m.StudioJob).filter(m.StudioJob.created_at >= since)
    if user is not None:
        query = query.filter(m.StudioJob.user_id == user.id)
    jobs = query.all()
    by_studio: dict[str, dict[str, int]] = {}
    for job in jobs:
        row = by_studio.setdefault(job.studio_type, {"total": 0, "completed": 0, "failed": 0, "running": 0})
        row["total"] += 1
        if job.status == "completed":
            row["completed"] += 1
        elif job.status == "failed":
            row["failed"] += 1
        else:
            row["running"] += 1
    total = len(jobs)
    completed = sum(r["completed"] for r in by_studio.values())
    failed = sum(r["failed"] for r in by_studio.values())
    return {
        "days": days,
        "total_jobs": total,
        "completed": completed,
        "failed": failed,
        "running_or_queued": total - completed - failed,
        "success_rate_pct": round(100 * completed / total, 1) if total else None,
        "by_studio": [{"studio": k, **v} for k, v in sorted(by_studio.items(), key=lambda kv: -kv[1]["total"])],
    }


def cost_summary(db: Session, user: m.User | None, days: int = 30) -> dict:
    """Cost ledger totals (cents) — overall and by studio / provider."""
    since = _utcnow() - dt.timedelta(days=days)
    query = db.query(m.CostRecord).filter(m.CostRecord.created_at >= since)
    if user is not None:
        query = query.filter(m.CostRecord.user_id == user.id)
    rows = query.all()
    by_studio: Counter[str] = Counter()
    by_provider: Counter[str] = Counter()
    total = 0
    for row in rows:
        total += row.cost_cents or 0
        by_studio[row.studio or "unknown"] += row.cost_cents or 0
        by_provider[row.provider or "unknown"] += row.cost_cents or 0
    return {
        "days": days,
        "total_cents": total,
        "total_dollars": round(total / 100, 2),
        "records": len(rows),
        "by_studio": [{"studio": k, "cents": v} for k, v in by_studio.most_common()],
        "by_provider": [{"provider": k, "cents": v} for k, v in by_provider.most_common()],
    }


def earnings_projection(db: Session) -> dict:
    """Owner earnings projection from real subscription + ledger data.

    MRR = starter x $5 + creator x $10 + pro x $20 + studio x $50 + universe x $70.
    Projection is a straight-line 12-month run-rate at today's MRR plus
    the trailing-30-day ledger revenue; it is labelled as a projection,
    not a guarantee.
    """
    counts = dict(
        db.query(m.Subscription.plan, func.count(m.Subscription.id))
        .filter(m.Subscription.status == "active")
        .group_by(m.Subscription.plan)
        .all()
    )
    starter_n = counts.get("starter", 0)
    creator_n = counts.get("creator", 0)
    pro_n = counts.get("pro", 0)
    studio_n = counts.get("studio", 0)
    universe_n = counts.get("universe", 0)
    mrr_cents = (starter_n * STARTER_PRICE_CENTS + creator_n * CREATOR_PRICE_CENTS
                 + pro_n * PRO_PRICE_CENTS + studio_n * STUDIO_PRICE_CENTS
                 + universe_n * UNIVERSE_PRICE_CENTS)
    since = _utcnow() - dt.timedelta(days=30)
    ledger_30d = (
        db.query(func.coalesce(func.sum(m.LedgerEntry.amount_cents), 0))
        .filter(m.LedgerEntry.created_at >= since, m.LedgerEntry.status == "settled")
        .scalar()
        or 0
    )
    by_kind = {
        row[0]: row[1]
        for row in db.query(m.LedgerEntry.kind, func.coalesce(func.sum(m.LedgerEntry.amount_cents), 0))
        .filter(m.LedgerEntry.created_at >= since, m.LedgerEntry.status == "settled")
        .group_by(m.LedgerEntry.kind)
        .all()
    }
    return {
        "active_subscriptions": {"starter": starter_n, "creator": creator_n,
                                 "pro": pro_n, "studio": studio_n,
                                 "universe": universe_n,
                                 "total": starter_n + creator_n + pro_n + studio_n + universe_n},
        "mrr_cents": mrr_cents,
        "mrr_dollars": round(mrr_cents / 100, 2),
        "projected_annual_cents": mrr_cents * 12,
        "projected_annual_dollars": round(mrr_cents * 12 / 100, 2),
        "ledger_settled_30d_cents": int(ledger_30d),
        "ledger_settled_30d_dollars": round(int(ledger_30d) / 100, 2),
        "ledger_30d_by_kind_cents": by_kind,
        "note": "Projection = current MRR x 12 (straight-line run-rate at today's active subscriptions). Not a forecast of growth or churn.",
    }


def insights(db: Session, user: m.User | None, days: int = 30) -> list[dict]:
    """"What's working": most-used studios, best projects, success rates."""
    since = _utcnow() - dt.timedelta(days=days)
    out: list[dict] = []
    jobs_q = db.query(m.StudioJob).filter(m.StudioJob.created_at >= since)
    if user is not None:
        jobs_q = jobs_q.filter(m.StudioJob.user_id == user.id)
    jobs = jobs_q.all()
    studio_counts = Counter(j.studio_type for j in jobs)
    for studio, n in studio_counts.most_common(3):
        done = sum(1 for j in jobs if j.studio_type == studio and j.status == "completed")
        out.append({"kind": "top_studio", "label": studio, "value": n,
                    "detail": f"{studio} is your most-used studio ({n} jobs in {days} days, {done} completed)."})
    # Best-performing projects: most recent + most completed jobs touching them.
    projects_q = db.query(m.Project)
    if user is not None:
        projects_q = projects_q.filter(m.Project.user_id == user.id)
    projects = projects_q.order_by(m.Project.updated_at.desc()).limit(5).all()
    for p in projects:
        out.append({"kind": "project", "label": p.title, "value": p.status,
                    "detail": f"Project “{p.title}” ({p.kind}) — status {p.status}, updated {p.updated_at.date().isoformat() if p.updated_at else 'unknown'}."})
    if jobs:
        completed = sum(1 for j in jobs if j.status == "completed")
        rate = round(100 * completed / len(jobs), 1)
        out.append({"kind": "success_rate", "label": "job success rate", "value": rate,
                    "detail": f"{completed} of {len(jobs)} jobs completed in the last {days} days ({rate}%)."})
    if not out:
        out.append({"kind": "empty", "label": "No activity yet", "value": 0,
                    "detail": "No jobs or projects in this window — make something and insights will appear here."})
    return out
