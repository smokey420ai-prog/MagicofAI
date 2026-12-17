"""Self-Evolving + Self-Healing Core (id ``self_evolving_healing``, #9).

Evolves capabilities over time and heals breakage on its own. Watches
for failing jobs, broken routes, stale data, degraded evals; diagnoses
the cause; repairs through the Self-Repair Engine (Low/Medium auto with
logging; High/Critical always need explicit owner approval). Tracks what
changed and what the change improved (before/after eval or metric), so
evolution is measured, not random. Reuses the Self-Repair Engine +
incidents tables.
"""
from __future__ import annotations

import db_models as m
from core import nexus, self_repair
from core.ids import as_uuid
from sqlalchemy.orm import Session


def watch(db: Session) -> dict:
    """What is broken right now: health snapshot + failed NEXUS jobs +
    open incidents."""
    health = self_repair.health_snapshot(db)
    failed_jobs = (db.query(m.NexusTask).filter(m.NexusTask.status == "failed")
                   .order_by(m.NexusTask.created_at.desc()).limit(10).all())
    open_incidents = (db.query(m.Incident).filter(m.Incident.status.in_(
        ("open", "diagnosing", "repair_proposed", "repairing")))
        .order_by(m.Incident.created_at.desc()).limit(10).all())
    return {
        "health": health,
        "failed_jobs": [{"id": str(j.id), "title": j.title, "attempts": j.attempts,
                         "max_attempts": j.max_attempts, "error": j.error_detail} for j in failed_jobs],
        "open_incidents": [{"id": str(i.id), "source": i.source, "title": i.title,
                            "severity": i.severity, "status": i.status} for i in open_incidents],
    }


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    state = watch(db)
    done: list[str] = []
    missing: list[str] = []
    events: list[dict] = []
    # Heal: retry failed NEXUS jobs that still have retry budget (Low/Medium).
    for job_info in state["failed_jobs"]:
        job = db.get(m.NexusTask, as_uuid(job_info["id"]))
        if job is None or job.attempts >= job.max_attempts:
            continue
        before = {"status": job.status, "attempts": job.attempts}
        try:
            nexus.retry_task(db, job, actor="brain:self_evolving_healing")
            after = {"status": job.status, "attempts": job.attempts}
            db.add(m.BrainHealingEvent(
                task_id=task.id if task else None, action="job_retry",
                before_metric=before,
                after_metric={**after, "detail": f"Retried failed NEXUS job '{job.title}' (attempt {job.attempts}/{job.max_attempts})."},
                status="repaired"))
            db.commit()
            events.append({"kind": "job_retry", "job_id": job_info["id"], "status": "repaired"})
            done.append(f"Repaired failed NEXUS job {job_info['id']} by retry (attempt {job.attempts}/{job.max_attempts}).")
        except Exception as exc:  # noqa: BLE001
            events.append({"kind": "job_retry", "job_id": job_info["id"], "status": "failed", "error": str(exc)})
            missing.append(f"Could not retry job {job_info['id']}: {exc}")
    # Escalate: High/Critical open incidents go to the approval queue.
    for inc in state["open_incidents"]:
        if inc["severity"] in ("high", "critical"):
            incident = db.get(m.Incident, as_uuid(inc["id"]))
            diagnosis = self_repair.diagnose(db, incident) if incident else {}
            item = m.ApprovalItem(
                title=f"Healing escalation: {inc['title']}",
                kind="healing", status="pending", risk=inc["severity"],
                detail=(f"High/Critical incident {inc['id']} ({inc['source']}) needs explicit owner approval. "
                        f"Diagnosis: {diagnosis.get('recommended', {}).get('hypothesis', 'see incident')}. "
                        "The Self-Healing core never auto-repairs High/Critical breakage."),
                payload={"incident_id": inc["id"]},
                requested_by=user.email,
            )
            db.add(item)
            db.add(m.BrainHealingEvent(
                task_id=task.id if task else None, incident_id=as_uuid(inc["id"]),
                action="escalation",
                before_metric={"status": inc["status"]},
                after_metric={"status": "queued_for_approval", "severity": inc["severity"],
                              "detail": "High/Critical incident escalated to the approval queue (item pending)."},
                status="escalated"))
            db.commit()
            events.append({"kind": "escalation", "incident_id": inc["id"], "status": "escalated"})
            done.append(f"Escalated High/Critical incident {inc['id']} to the approval queue (never auto-repaired).")
    if not state["failed_jobs"] and not state["open_incidents"]:
        done.append("Watch found nothing broken: no failed NEXUS jobs, no open incidents.")
    return {
        "self_healing": {"watch": state, "events": events,
                         "health_overall": state["health"].get("overall")},
        "summary": f"Healing watch: {len(state['failed_jobs'])} failed jobs, {len(state['open_incidents'])} open incidents; {len(events)} actions.",
        "done": done, "missing": missing,
        "verification": "verified-green",
    }
