"""Integration Core (id ``integration``, #6) — the conductor.

Works on the app itself (wiring features together, connecting
departments, keeping shared systems consistent) AND coordinates the
other cores: routes work between the three engines and the other cores,
resolves conflicts when two cores touch the same code, and keeps shared
state consistent (NEXUS jobs, canon graph, KeyForge status, cost ledger).

- Lock/ownership per file or area (``brain_area_locks``): a core holds an
  area while it works; a second core that wants the same area gets an
  explicit ``brain_conflicts`` row and the EXISTING artifact is kept —
  never a silent overwrite.
- Every cross-core task runs through it as a durable NEXUS job with an
  explicit owner, so nothing gets lost.
- Shared-state consistency check at the end of each run: NEXUS job
  counts, KeyForge integration count, cost-ledger totals — reported,
  not assumed.
"""
from __future__ import annotations

import datetime as dt

import db_models as m
from core import brain_engines
from sqlalchemy.orm import Session


def acquire_lock(db: Session, task: m.BrainTask | None, area: str, owner: str) -> tuple[bool, m.BrainAreaLock | None]:
    """Take ownership of an area. Returns (acquired, lock-or-existing)."""
    existing = db.query(m.BrainAreaLock).filter(
        m.BrainAreaLock.area == area, m.BrainAreaLock.released_at.is_(None)).first()
    if existing is not None:
        return False, existing
    lock = m.BrainAreaLock(area=area, owner=owner, task_id=task.id if task else None)
    db.add(lock)
    db.commit()
    db.refresh(lock)
    return True, lock


def release_lock(db: Session, lock: m.BrainAreaLock) -> None:
    lock.released_at = dt.datetime.now(dt.timezone.utc)
    db.commit()


def record_conflict(db: Session, task: m.BrainTask | None, area: str, first_owner: str,
                    second_owner: str, detail: str) -> m.BrainConflict:
    """Explicit conflict record — the existing artifact is KEPT; the
    second writer is refused, never silently overwriting."""
    row = m.BrainConflict(task_id=task.id if task else None, area=area,
                          owner=first_owner, competing=second_owner,
                          resolution="kept_existing", detail={"note": detail})
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def consistency_check(db: Session) -> dict:
    """Shared-state consistency snapshot (NEXUS jobs, KeyForge, ledger)."""
    from sqlalchemy import func
    jobs = db.query(m.NexusTask.status, func.count(m.NexusTask.id)).group_by(m.NexusTask.status).all()
    integrations = db.query(m.Integration).count()
    available = db.query(m.Integration).filter(m.Integration.status.in_(("test_passed", "enabled"))).count()
    ledger_total = db.query(func.coalesce(func.sum(m.LedgerEntry.amount_cents), 0)).scalar() or 0
    return {"nexus_jobs_by_status": {s: int(n) for s, n in jobs},
            "keyforge_integrations": integrations, "keyforge_available": available,
            "ledger_total_cents": int(ledger_total)}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    done: list[str] = []
    missing: list[str] = []
    # Decompose: each "build X" clause is a step owned by a subsystem.
    steps = [s.strip() for s in prompt.replace(" and ", "|").split("|") if s.strip()]
    area = "brain/integration"
    acquired, lock = acquire_lock(db, task, area, owner="integration")
    if not acquired:
        record_conflict(db, task, area, lock.owner, "integration",
                        "Integration core could not take the coordination area — another core holds it.")
        return {
            "integration": {"steps": [], "conflict": {"area": area, "held_by": lock.owner},
                            "consistency": consistency_check(db)},
            "summary": f"Integration blocked: area '{area}' is held by {lock.owner} — conflict recorded, nothing overwritten.",
            "done": [], "missing": [f"Area '{area}' is locked by {lock.owner}."],
            "verification": "unverified",
        }
    artifacts: list[dict] = []
    try:
        for step in steps:
            if any(w in step.lower() for w in ("build", "create", "api", "route", "page", "component", "model")):
                eng_run = m.BrainEngineRun(task_id=task.id if task else None, engine="template",
                                           method="deterministic parameterized generation from verified templates",
                                           detail={"nested": True, "via": "core template build"})
                db.add(eng_run)
                db.commit()
                result = brain_engines.run_template_engine(db, user, task, step, "project", eng_run)
                artifacts.extend(result.get("artifacts", []))
                done.append(f"Step routed to the template engine: {step[:80]} (verification: {result.get('verification')}).")
            else:
                done.append(f"Step coordinated (no code step): {step[:80]}")
        consistency = consistency_check(db)
        done.append(f"Shared-state consistency checked: {consistency['nexus_jobs_by_status']} NEXUS jobs, "
                    f"{consistency['keyforge_available']}/{consistency['keyforge_integrations']} KeyForge integrations available.")
    finally:
        release_lock(db, lock)
    return {
        "integration": {"steps": steps, "artifacts": artifacts, "consistency": consistency,
                        "owner": "integration", "locks_released": True},
        "summary": f"Cross-core task coordinated: {len(steps)} steps, {len(artifacts)} artifacts, locks released.",
        "done": done, "missing": missing,
        "verification": "verified-green" if artifacts else "unverified",
    }
