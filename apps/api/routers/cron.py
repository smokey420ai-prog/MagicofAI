"""Vercel Cron trigger for the brain cycles — ``GET /v1/cron/brain-cycle``.

Vercel serverless has no long-lived process, so the in-process
2-hour/24-hour scheduler cannot run there. Vercel Cron hits this
endpoint instead. On the free Hobby plan cron runs at most once per
day, so one daily tick runs whichever cycles are due (self-update due
every 2 hours, app-upgrade due every 24 hours) — honestly, on Hobby
that means each cycle effectively runs once a day, not every 2 hours.
The endpoint itself enforces the due intervals, so a more frequent
trigger (paid plan or external pinger) would restore true 2-hour
cadence with no code change.

Auth: Vercel Cron sends ``Authorization: Bearer <CRON_SECRET>`` when
the CRON_SECRET env var is set on the project. Requests without the
exact secret are rejected 401; if CRON_SECRET is unset the endpoint
refuses everything (never open). The secret is never logged.

Hard bounds unchanged: cycles run through the existing brain_cycle
code, whose approval rules queue anything needing explicit owner
approval (spending, credentials, auth/billing/security/financial
changes, data deletion, public publishing) and only auto-apply
passing upgrades inside the pre-approval window (to Mar 7, 2027).
If the owner account has not been registered yet, the tick is an
honest no-op.
"""
from __future__ import annotations

import datetime as dt
import hmac

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

import db_models as m
from core import brain_cycle, builder_team, promo_team
from core.config import settings
from core.deps import get_db, get_user_by_email

router = APIRouter(prefix="/v1/cron", tags=["cron"])


def _authorized(request: Request) -> bool:
    secret = (settings.CRON_SECRET or "").strip()
    if not secret:
        return False
    header = request.headers.get("authorization", "")
    token = header[7:].strip() if header.lower().startswith("bearer ") else ""
    if not token:
        token = request.headers.get("x-cron-secret", "").strip()
    return bool(token) and hmac.compare_digest(token, secret)


def _last_run_started(db: Session, kind: str) -> dt.datetime | None:
    row = (db.query(m.BrainCycle)
           .filter(m.BrainCycle.kind == kind, m.BrainCycle.dry_run.is_(False))
           .order_by(m.BrainCycle.started_at.desc()).first())
    if row is None or row.started_at is None:
        return None
    started = row.started_at
    return started if started.tzinfo else started.replace(tzinfo=dt.timezone.utc)


def _due(db: Session, kind: str, interval_hours: int, now: dt.datetime) -> bool:
    last = _last_run_started(db, kind)
    return last is None or (now - last) >= dt.timedelta(hours=interval_hours)


@router.get("/brain-cycle")
def brain_cycle_tick(request: Request, db: Session = Depends(get_db)):
    if not _authorized(request):
        raise HTTPException(status_code=401, detail="Unauthorized")
    now = dt.datetime.now(dt.timezone.utc)
    owner = get_user_by_email(db, settings.OWNER_EMAIL)
    if owner is None:
        return {"ok": True, "ran": [], "skipped": "owner_not_registered",
                "note": "Owner account not registered yet; nothing ran."}
    ran: list[dict] = []
    skipped: list[str] = []
    if _due(db, "self_update", brain_cycle.INTERVAL_HOURS, now):
        result = brain_cycle.run_cycle(db, owner, dry_run=False)
        ran.append({"kind": "self_update", "cycle_id": result["cycle_id"],
                    "status": result["status"]})
    else:
        skipped.append("self_update_not_due")
    if _due(db, "app_upgrade", brain_cycle.APP_UPGRADE_INTERVAL_HOURS, now):
        result = brain_cycle.run_app_upgrade_cycle(db, owner, dry_run=False)
        ran.append({"kind": "app_upgrade", "cycle_id": result["cycle_id"],
                    "status": result["status"]})
    else:
        skipped.append("app_upgrade_not_due")
    # Agent Workforce rides this same tick (no new Vercel cron config):
    # one cycle when the last workforce run is 2h+ old. Low-risk work
    # runs; approval-required work queues ApprovalItems; a workforce
    # failure never breaks the brain-cycle tick.
    try:
        last = builder_team.last_run_at(db)
        if last is None or (now - last) >= dt.timedelta(hours=2):
            cycle = builder_team.run_cycle(db, owner)
            ran.append({"kind": "workforce", "agents": cycle["agents"],
                        "completed": sum(1 for r in cycle["ran"]
                                         if (r.get("task") or {}).get("status") == "completed"),
                        "awaiting_approval": sum(1 for r in cycle["ran"]
                                                 if (r.get("task") or {}).get("status") == "awaiting_approval")})
        else:
            skipped.append("workforce_not_due")
    except Exception as exc:  # noqa: BLE001
        db.rollback()
        skipped.append(f"workforce_failed:{type(exc).__name__}")
    return {"ok": True, "ran": ran, "skipped": skipped,
            "note": ("Daily Vercel Cron tick (Hobby plan limit: once/day). "
                     "Due intervals enforced here: self-update 2h, app-upgrade 24h, workforce 2h.")}


@router.get("/promo-team")
def promo_team_tick(request: Request, db: Session = Depends(get_db)):
    """Daily autopilot tick for James's promo agent team: drafts a fresh
    batch into the approval queue when due and publishes due drafts he
    already explicitly approved to platforms he linked himself.
    Unapproved drafts and unlinked platforms never post."""
    if not _authorized(request):
        raise HTTPException(status_code=401, detail="Unauthorized")
    owner = get_user_by_email(db, settings.OWNER_EMAIL)
    if owner is None:
        return {"ok": True, "ran": False, "skipped": "owner_not_registered",
                "note": "Owner account not registered yet; nothing ran."}
    return promo_team.autopilot_tick(db, owner)


@router.get("/scheduled-posts")
def scheduled_posts_tick(request: Request, db: Session = Depends(get_db)):
    """Publish due member-scheduled social posts (each explicitly
    scheduled/approved by its author). Same cron-secret auth."""
    if not _authorized(request):
        raise HTTPException(status_code=401, detail="Unauthorized")
    from routers import feed as _feed
    return _feed.publish_due_for_all(db)
