"""Self-Repair Engine (GOD §7): health aggregation, incident
diagnosis, smallest-safe-repair proposals.

Risk classes: Low (formatting, docs, isolated test additions — may
automate in explicit scope); Medium (ordinary bug fixes, dependency
updates, non-sensitive UI/API); High (auth, authz, payments, wallet,
customer data, encryption, prod schema, infra, public releases,
security controls — explicit human approval); Critical (destructive
data ops, financial transfers, secret rotation that could interrupt
service, security-policy changes, irreversible impact — explicit
confirmation + recovery plan).

High/Critical repairs are NEVER auto-applied. Never auto-delete data
or rewrite protected security controls as a repair shortcut.
"""
from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

import db_models as m

from . import upgrade_proposals as up

RISK_CLASSES = ("low", "medium", "high", "critical")


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def health_snapshot(db: Session) -> dict:
    """Aggregate health from existing signals: provider checks, failed
    builds/deploys, test failures, stuck NEXUS jobs."""
    providers = (db.query(m.ProviderHealthCheck).order_by(m.ProviderHealthCheck.checked_at.desc()).limit(20).all())
    failed_builds = db.query(m.Build).filter(m.Build.status == "failed").count()
    failed_deploys = db.query(m.Deployment).filter(m.Deployment.status == "failed").count()
    failed_tests = db.query(m.TestRun).filter(m.TestRun.status == "failed").count()
    stuck_jobs = (db.query(m.NexusTask)
                  .filter(m.NexusTask.status.in_(("queued", "running")),
                          m.NexusTask.attempts >= m.NexusTask.max_attempts).count())
    open_incidents = db.query(m.Incident).filter(m.Incident.status.in_(
        ("open", "diagnosing", "repair_proposed", "repairing"))).count()
    degraded = [p.provider for p in providers if p.status in ("degraded", "down")]
    findings = []
    if degraded:
        findings.append({"title": f"Providers degraded/down: {', '.join(degraded)}",
                         "severity": "medium", "evidence": {"providers": degraded}})
    if failed_builds:
        findings.append({"title": f"{failed_builds} failed build(s)", "severity": "medium",
                         "evidence": {"failed_builds": failed_builds}})
    if failed_tests:
        findings.append({"title": f"{failed_tests} failed test run(s)", "severity": "medium",
                         "evidence": {"failed_tests": failed_tests}})
    if stuck_jobs:
        findings.append({"title": f"{stuck_jobs} stuck job(s) (retries exhausted)",
                         "severity": "high", "evidence": {"stuck_jobs": stuck_jobs}})
    return {
        "providers": [{"provider": p.provider, "status": p.status,
                       "latency_ms": p.latency_ms, "checked_at": p.checked_at.isoformat() if p.checked_at else None}
                      for p in providers],
        "failed_builds": failed_builds,
        "failed_deploys": failed_deploys,
        "failed_tests": failed_tests,
        "stuck_jobs": stuck_jobs,
        "open_incidents": open_incidents,
        "findings": findings,
        "overall": "degraded" if findings else "healthy",
    }


def file_incident(db: Session, *, source: str, title: str, detail: str | None = None,
                  severity: str = "low", evidence: dict | None = None) -> m.Incident:
    if severity not in RISK_CLASSES:
        raise ValueError(f"unknown severity {severity!r}")
    incident = m.Incident(source=source, title=title, detail=detail,
                          severity=severity, evidence=evidence or {})
    db.add(incident)
    db.commit()
    db.refresh(incident)
    return incident


def diagnose(db: Session, incident: m.Incident) -> dict:
    """Hypotheses ranked by evidence (no repair yet — diagnosis only)."""
    hypotheses = []
    src = incident.source
    if src == "provider":
        hypotheses.append({"hypothesis": "Provider timeout / rate limit",
                           "evidence": "provider_health_checks show degraded/down",
                           "confidence": 0.7})
        hypotheses.append({"hypothesis": "Missing or expired credential",
                           "evidence": "check KeyForge integration status + last_test_error",
                           "confidence": 0.5})
    elif src == "test":
        hypotheses.append({"hypothesis": "Recent change broke a test",
                           "evidence": "test_runs.failed > 0; check the latest code_changes",
                           "confidence": 0.8})
    elif src == "job":
        hypotheses.append({"hypothesis": "Job retries exhausted (dead-letter)",
                           "evidence": "job_attempts show repeated failures; check error_class",
                           "confidence": 0.8})
    elif src == "build":
        hypotheses.append({"hypothesis": "Build failure from a recent change",
                           "evidence": "builds.status=failed; check the failing step",
                           "confidence": 0.7})
    else:
        hypotheses.append({"hypothesis": "Unknown cause — collect logs/traces",
                           "evidence": "incident.evidence + recent audit_logs",
                           "confidence": 0.3})
    hypotheses.sort(key=lambda h: h["confidence"], reverse=True)
    incident.status = "diagnosing"
    db.commit()
    return {"incident_id": str(incident.id), "hypotheses": hypotheses,
            "recommended": hypotheses[0] if hypotheses else None}


def propose_repair(db: Session, owner: m.User, incident: m.Incident, *,
                   title: str, description: str, risk_class: str,
                   files: list[dict] | None = None) -> m.RepairProposal:
    """Propose the smallest safe repair. High/Critical proposals are
    recorded as needing explicit approval and are never auto-applied;
    the proposal is also staged as an R&D upgrade proposal so the
    existing gate + rollback machinery applies."""
    if risk_class not in RISK_CLASSES:
        raise ValueError(f"unknown risk class {risk_class!r}")
    if risk_class in ("high", "critical") and files:
        # High/Critical repairs must not touch protected controls as a shortcut.
        bad = up.validate_proposal_files(files)
        if bad:
            raise ValueError("repair files rejected: " + "; ".join(bad))
    proposal = m.RepairProposal(incident_id=incident.id, title=title,
                                description=description, risk_class=risk_class,
                                files=files or [])
    db.add(proposal)
    db.flush()
    # Mirror into the R&D proposal queue so the test gate + approval
    # machinery governs the actual apply.
    if files:
        rd = up.create_proposal(db, owner, title=f"[repair] {title}",
                                summary=description, category="repair",
                                section="general", sources=[],
                                files=files)
        proposal.upgrade_proposal_id = rd.id
    incident.status = "repair_proposed"
    db.commit()
    db.refresh(proposal)
    return proposal


def incident_out(row: m.Incident) -> dict:
    return {
        "id": str(row.id), "source": row.source, "title": row.title,
        "detail": row.detail, "severity": row.severity, "status": row.status,
        "evidence": row.evidence,
        "created_at": row.created_at.isoformat() if row.created_at else None,
        "resolved_at": row.resolved_at.isoformat() if row.resolved_at else None,
    }


def repair_out(row: m.RepairProposal) -> dict:
    return {
        "id": str(row.id), "incident_id": str(row.incident_id),
        "upgrade_proposal_id": str(row.upgrade_proposal_id) if row.upgrade_proposal_id else None,
        "title": row.title, "description": row.description,
        "risk_class": row.risk_class, "files": row.files,
        "test_results": row.test_results, "status": row.status,
        "requires_explicit_approval": row.risk_class in ("high", "critical"),
    }
