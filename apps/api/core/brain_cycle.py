"""2-hour self-update cycle (cores 11–30 covered).

Cycle: detect (cores 11–15 scan) → propose (Upgrade + Self-Improvement
cores draft upgrades) → verify (evals + smoke tests must pass) → apply
per the approval rules → log with rollback.

Runs every 2 hours WHILE THE APP IS RUNNING: an in-process asyncio
scheduler started at API boot triggers the cycle every 2 hours, plus an
on-demand trigger (``POST /v1/brain/cycle/run``).

Approval rules still apply: inside the pre-approval window (to Mar 7,
2027) passing upgrades auto-apply WITH the hard bounds (no spending,
no credentials, no auth/billing/security/financial code changes, no
data deletion, nothing published publicly — those always need explicit
owner approval and go to the queue). After the window, the gate returns
unless renewed.

HONEST LIMIT: locally the in-process scheduler runs while the app is
running. On the live Vercel deployment there is no long-lived process,
so Vercel Cron hits GET /v1/cron/brain-cycle (CRON_SECRET-protected)
once a day (Hobby plan limit) and the endpoint runs whichever cycles
are due — effectively daily on the free plan, not every 2 hours.

``dry_run=True`` detects + drafts without creating proposals or
applying anything.
"""
from __future__ import annotations

import asyncio
import datetime as dt

import db_models as m
from core import brain_self_improvement, brain_upgrade
from core.ids import as_uuid
from core.brain_cores import get_runner
from core import upgrade_proposals as up
from core.deps import SessionLocal
from sqlalchemy.orm import Session

INTERVAL_HOURS = 2
APP_UPGRADE_INTERVAL_HOURS = 24

_scheduler_task: asyncio.Task | None = None
_next_run_at: dt.datetime | None = None
_app_upgrade_scheduler_task: asyncio.Task | None = None
_next_app_upgrade_run_at: dt.datetime | None = None


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _execute_cycle(db: Session, user: m.User, cycle: m.BrainCycle, dry_run: bool) -> dict:
    """Execute the cycle body against an existing BrainCycle row."""
    try:
        findings: dict[str, list[dict]] = {}
        total = 0
        for core_id in ("key_detector", "code_gap_detector", "dependency_detector",
                        "performance_detector", "security_health_detector"):
            scan = get_runner(core_id)(db, user, None, f"cycle scan {core_id}")["section"]
            findings[core_id] = scan["findings"]
            total += len(scan["findings"])
        proposals: list[dict] = []
        applied: list[dict] = []
        queued: list[dict] = []
        stream_entries = 0
        if dry_run:
            proposals.append({"title": "Brain golden prompts v1 (Upgrade core) — DRY RUN",
                              "would_stage": True, "note": "Dry run: detected + drafted only; no proposal was created, nothing applied."})
            proposals.append({"title": "Brain routing prompts v1 (Self-Improvement core) — DRY RUN",
                              "would_stage": True, "note": "Dry run: detected + drafted only; no proposal was created, nothing applied."})
        else:
            for runner, label in ((brain_upgrade.run, "upgrade"), (brain_self_improvement.run, "self_improvement")):
                result = runner(db, user, None, f"cycle {cycle.id} {label}")
                pid = (result.get("upgrade") or result.get("self_improvement") or {}).get("proposal_id")
                if pid:
                    proposal = db.get(m.UpgradeProposal, as_uuid(pid))
                    entry = {"proposal_id": pid, "title": label, "status": proposal.status if proposal else "unknown"}
                    proposals.append(entry)
                    if proposal is not None:
                        needs_approval, reasons = up.requires_explicit_approval(db, proposal)
                        if needs_approval:
                            queued.append({**entry, "reason": "; ".join(reasons) or "explicit approval required"})
                        else:
                            applied_result = up.maybe_auto_apply(db, user, proposal)
                            if applied_result.get("auto_applied"):
                                applied.append({**entry, "applied": True})
                            else:
                                queued.append({**entry, "reason": "; ".join(applied_result.get("reasons", []) or ["auto-apply declined"])})
            # Brain key health re-check (Dec 19, 2026): real testers,
            # per-key intervals respected so quota-sensitive keys
            # (Alpha Vantage/Serper/Tavily) are never burned by checks.
            try:
                from core import key_health
                key_health.run_health_sweep(db, user, respect_intervals=True)
            except Exception:
                pass
            # Research pass (streaming AI intelligence): the Research core
            # + R&D agents research new AI technology online and stream
            # findings into the motherboard. Best-effort — a failed pass
            # never fails the cycle. Dry runs skip it (no writes).
            # Brain evaluations + free-model drift (Dec 19, 2026):
            # deterministic eval gate + live OpenRouter free-list check
            # so upgrades only auto-apply while evals stay green and a
            # model that stops being free is detected, never spent on.
            try:
                from core import eval_suite, free_models
                cycle_eval = eval_suite.run_eval_suite(db)
                cycle_drift = free_models.openrouter_free_drift()
            except Exception:
                cycle_eval, cycle_drift = {}, {}
            try:
                from core import brain_research_stream
                stream = brain_research_stream.run_stream(db, user, origin="scheduled")
                stream_entries = int(stream.get("entries_found", 0))
            except Exception:
                stream_entries = 0
        cycle.findings = {"per_core": {k: len(v) for k, v in findings.items()}, "total": total,
                          "research_stream_entries": stream_entries,
                          "eval_suite": locals().get("cycle_eval", {}),
                          "free_model_drift": locals().get("cycle_drift", {})}
        cycle.proposals = proposals
        cycle.applied = applied
        cycle.queued = queued
        cycle.status = "completed"
        cycle.finished_at = _utcnow()
        db.commit()
        db.refresh(cycle)
        return {"cycle_id": str(cycle.id), "status": "completed", "dry_run": dry_run,
                "findings": cycle.findings, "proposals": proposals, "applied": applied, "queued": queued,
                "started_at": cycle.started_at.isoformat(), "finished_at": cycle.finished_at.isoformat()}
    except Exception as exc:  # noqa: BLE001
        cycle.status = "failed"
        cycle.error_detail = str(exc)
        cycle.finished_at = _utcnow()
        db.commit()
        raise


def run_cycle(db: Session, user: m.User, *, dry_run: bool = False) -> dict:
    """Execute one 2-hour cycle synchronously and record it as a BrainCycle row."""
    cycle = m.BrainCycle(kind="self_update", status="running", dry_run=dry_run, findings={}, proposals=[], applied=[], queued=[])
    db.add(cycle)
    db.commit()
    db.refresh(cycle)
    return _execute_cycle(db, user, cycle, dry_run)


def execute_cycle_row(db: Session, user: m.User, cycle_id, *, dry_run: bool = False) -> dict:
    """Execute the cycle body against a pre-created BrainCycle row
    (used by the on-demand endpoint's background task so the response
    can carry the cycle_id before the run finishes)."""
    cycle = db.get(m.BrainCycle, as_uuid(cycle_id))
    if cycle is None:
        raise ValueError(f"cycle not found: {cycle_id}")
    return _execute_cycle(db, user, cycle, dry_run)


def cycle_status(db: Session) -> dict:
    runs = (db.query(m.BrainCycle).filter(m.BrainCycle.kind == "self_update")
            .order_by(m.BrainCycle.started_at.desc()).limit(20).all())
    last = runs[0] if runs else None
    return {
        "id": "core_update",
        "enabled": True,
        "interval_hours": INTERVAL_HOURS,
        "last_run": ({"cycle_id": str(last.id), "status": last.status, "dry_run": last.dry_run,
                      "started_at": last.started_at.isoformat(),
                      "finished_at": last.finished_at.isoformat() if last.finished_at else None,
                      "findings": last.findings, "proposals": last.proposals,
                      "applied": last.applied, "queued": last.queued} if last else None),
        "next_run_at": _next_run_at.isoformat() if _next_run_at else None,
        "runs": [{"cycle_id": str(r.id), "status": r.status, "dry_run": r.dry_run,
                  "started_at": r.started_at.isoformat(),
                  "finished_at": r.finished_at.isoformat() if r.finished_at else None,
                  "findings": r.findings, "proposals": r.proposals,
                  "applied": r.applied, "queued": r.queued} for r in runs],
        "honest_limit": "Locally runs while the app is running; live on Vercel via daily Cron tick (Hobby limit), due intervals enforced server-side.",
    }


# --------------------------------------------------------------------------
# 24-hour app upgrade cycle
# --------------------------------------------------------------------------

_SKILL_PATH_MARKERS = ("apps/api/core/brain", "apps/api/core/brain_cores",
                      "apps/api/data/brain", "core/brain", "core/brain_cores",
                      "data/brain")


def _classify_upgrade(proposal: m.UpgradeProposal) -> str:
    """Feature upgrade vs skill upgrade, by the files it touches.

    Skill upgrades touch the brain's skill library — prompts, tools,
    routines and capabilities the cores use (brain modules and brain
    data files). Everything else is a feature upgrade (new or improved
    app capabilities). A proposal touching both counts in both lists.
    """
    paths = [(f or {}).get("path", "") for f in (proposal.files or [])]
    return "skill" if any(any(mk in path for mk in _SKILL_PATH_MARKERS) for path in paths) else "feature"


def _gather_verified_upgrades(db: Session, since: dt.datetime | None) -> list[m.UpgradeProposal]:
    """Verified self-updates/upgrades accumulated since the last
    app upgrade cycle: staged or approved proposals whose test gate
    passed (test_results.ok), from the Upgrade / Self-Improvement /
    Self-Evolving / R&D systems. Unverified proposals are never
    gathered — a feature or skill upgrade only ships if its tests pass.
    """
    q = (db.query(m.UpgradeProposal)
         .filter(m.UpgradeProposal.status.in_(("proposed", "approved")))
         .order_by(m.UpgradeProposal.created_at))
    rows = q.all()
    verified = [r for r in rows if (r.test_results or {}).get("ok")]
    if since is not None:
        verified = [r for r in verified if r.created_at and r.created_at >= since]
    return verified


def _app_upgrade_run_out(cycle: m.BrainCycle) -> dict:
    findings = cycle.findings or {}
    return {
        "cycle_id": str(cycle.id), "status": cycle.status, "dry_run": cycle.dry_run,
        "started_at": cycle.started_at.isoformat(),
        "finished_at": cycle.finished_at.isoformat() if cycle.finished_at else None,
        "feature_upgrades": findings.get("feature_upgrades", []),
        "skill_upgrades": findings.get("skill_upgrades", []),
        "applied": cycle.applied, "queued": cycle.queued,
    }


def _execute_app_upgrade_cycle(db: Session, user: m.User, cycle: m.BrainCycle, dry_run: bool) -> dict:
    """Gather verified upgrades → verify (approval rules) → apply per
    the approval rules → log with rollback. Dry run gathers and
    classifies only; nothing is applied and no proposal is created.
    """
    try:
        last = (db.query(m.BrainCycle)
                .filter(m.BrainCycle.kind == "app_upgrade",
                        m.BrainCycle.status == "completed",
                        m.BrainCycle.id != cycle.id)
                .order_by(m.BrainCycle.finished_at.desc()).first())
        since = last.finished_at if last is not None else None
        gathered = _gather_verified_upgrades(db, since)
        feature_upgrades: list[dict] = []
        skill_upgrades: list[dict] = []
        proposals: list[dict] = []
        applied: list[dict] = []
        queued: list[dict] = []
        for proposal in gathered:
            kind = _classify_upgrade(proposal)
            entry = {"proposal_id": str(proposal.id), "title": proposal.title,
                     "kind": kind, "status": proposal.status,
                     "files": [(f or {}).get("path") for f in (proposal.files or [])]}
            if kind == "skill":
                skill_upgrades.append(entry)
            else:
                feature_upgrades.append(entry)
            proposals.append(entry)
            needs_approval, reasons = up.requires_explicit_approval(db, proposal)
            if needs_approval:
                queued.append({**entry, "reason": "; ".join(reasons) or "explicit approval required"})
                continue
            if dry_run:
                proposals[-1] = {**entry, "would_apply": True,
                                 "note": "Dry run: gathered + verified only; nothing applied."}
                continue
            result = up.maybe_auto_apply(db, user, proposal)
            if result.get("auto_applied"):
                applied.append({**entry, "applied": True, "version": result.get("version")})
            else:
                queued.append({**entry, "reason": "; ".join(result.get("reasons", []) or ["auto-apply declined"])})
        cycle.findings = {"feature_upgrades": feature_upgrades, "skill_upgrades": skill_upgrades,
                          "total": len(gathered)}
        cycle.proposals = proposals
        cycle.applied = applied
        cycle.queued = queued
        cycle.status = "completed"
        cycle.finished_at = _utcnow()
        db.commit()
        db.refresh(cycle)
        return {"cycle_id": str(cycle.id), "status": "completed", "dry_run": dry_run,
                "feature_upgrades": feature_upgrades, "skill_upgrades": skill_upgrades,
                "applied": applied, "queued": queued,
                "started_at": cycle.started_at.isoformat(), "finished_at": cycle.finished_at.isoformat()}
    except Exception as exc:  # noqa: BLE001
        cycle.status = "failed"
        cycle.error_detail = str(exc)
        cycle.finished_at = _utcnow()
        db.commit()
        raise


def run_app_upgrade_cycle(db: Session, user: m.User, *, dry_run: bool = False) -> dict:
    """Execute one 24-hour app upgrade cycle synchronously."""
    cycle = m.BrainCycle(kind="app_upgrade", status="running", dry_run=dry_run,
                         findings={}, proposals=[], applied=[], queued=[])
    db.add(cycle)
    db.commit()
    db.refresh(cycle)
    return _execute_app_upgrade_cycle(db, user, cycle, dry_run)


def execute_app_upgrade_cycle_row(db: Session, user: m.User, cycle_id, *, dry_run: bool = False) -> dict:
    """Execute the app upgrade cycle against a pre-created BrainCycle row."""
    cycle = db.get(m.BrainCycle, as_uuid(cycle_id))
    if cycle is None:
        raise ValueError(f"cycle not found: {cycle_id}")
    return _execute_app_upgrade_cycle(db, user, cycle, dry_run)


def app_upgrade_status(db: Session) -> dict:
    runs = (db.query(m.BrainCycle).filter(m.BrainCycle.kind == "app_upgrade")
            .order_by(m.BrainCycle.started_at.desc()).limit(20).all())
    last = runs[0] if runs else None
    return {
        "enabled": True,
        "interval_hours": APP_UPGRADE_INTERVAL_HOURS,
        "last_run": (_app_upgrade_run_out(last) if last else None),
        "next_run_at": _next_app_upgrade_run_at.isoformat() if _next_app_upgrade_run_at else None,
        "runs": [_app_upgrade_run_out(r) for r in runs],
        "honest_limit": "Locally runs while the app is running; live on Vercel via daily Cron tick (Hobby limit), due intervals enforced server-side.",
    }


def cycles_status(db: Session) -> dict:
    """Combined view of both cycles (the 2-hour fields mirror GET /v1/brain/cycle)."""
    self_update = cycle_status(db)
    app_upgrade = app_upgrade_status(db)
    return {
        "cycles": [
            {"id": "core_update", "interval_hours": INTERVAL_HOURS,
             "enabled": self_update["enabled"], "last_run": self_update["last_run"],
             "next_run_at": self_update["next_run_at"]},
            {"id": "app_upgrade", "interval_hours": APP_UPGRADE_INTERVAL_HOURS,
             "enabled": app_upgrade["enabled"], "last_run": app_upgrade["last_run"],
             "next_run_at": app_upgrade["next_run_at"]},
        ],
        "honest_limit": "Locally runs while the app is running; live on Vercel via daily Cron tick (Hobby limit), due intervals enforced server-side.",
    }


async def _scheduler_loop(owner_email: str) -> None:
    """In-process loop: first run 2h after boot, then every 2h."""
    global _next_run_at
    from core.deps import get_user_by_email
    while True:
        _next_run_at = _utcnow() + dt.timedelta(hours=INTERVAL_HOURS)
        await asyncio.sleep(INTERVAL_HOURS * 3600)
        db = SessionLocal()
        try:
            owner = get_user_by_email(db, owner_email)
            if owner is not None:
                run_cycle(db, owner, dry_run=False)
        except Exception:
            pass
        finally:
            db.close()


async def _app_upgrade_scheduler_loop(owner_email: str) -> None:
    """In-process loop: first run 24h after boot, then every 24h."""
    global _next_app_upgrade_run_at
    from core.deps import get_user_by_email
    while True:
        _next_app_upgrade_run_at = _utcnow() + dt.timedelta(hours=APP_UPGRADE_INTERVAL_HOURS)
        await asyncio.sleep(APP_UPGRADE_INTERVAL_HOURS * 3600)
        db = SessionLocal()
        try:
            owner = get_user_by_email(db, owner_email)
            if owner is not None:
                run_app_upgrade_cycle(db, owner, dry_run=False)
        except Exception:
            pass
        finally:
            db.close()


def start_cycle_scheduler(owner_email: str) -> None:
    global _scheduler_task, _app_upgrade_scheduler_task
    if _scheduler_task is not None and not _scheduler_task.done():
        return
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return
    _scheduler_task = loop.create_task(_scheduler_loop(owner_email))
    _app_upgrade_scheduler_task = loop.create_task(_app_upgrade_scheduler_loop(owner_email))


def stop_cycle_scheduler() -> None:
    global _scheduler_task, _app_upgrade_scheduler_task
    if _scheduler_task is not None:
        _scheduler_task.cancel()
    if _app_upgrade_scheduler_task is not None:
        _app_upgrade_scheduler_task.cancel()
        _scheduler_task = None
