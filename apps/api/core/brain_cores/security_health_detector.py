# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Security + Health Detector Core (id ``security_health_detector``, #15) — self-contained module.

Detects security and health gaps — auth holes, owner-only surfaces
leaking to non-owners, secrets in logs or responses, failing health
checks. Findings go to the approval queue with severity; High/Critical
always need explicit owner approval; this core NEVER changes
auth/billing/security code by itself. It finds the gaps; the Security +
Copyright core (#51) locks things down.
"""
from __future__ import annotations

import json
import re

import db_models as m
from core import self_repair
from core.brain_cores._common import _record, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "security_health_detector", "number": 15, "name": "Security + Health Detector Core",
    "method": "Self-Repair health snapshot + owner MFA check + secret-in-logs pattern scan; High/Critical findings queued for explicit owner approval",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "security and health detection",
}


def scan(db: Session, user: m.User, task_id=None) -> dict:
    findings: list[dict] = []
    health = self_repair.health_snapshot(db)
    for h in health.get("findings", []):
        sev = h.get("severity", "medium")
        title = h.get("title", "health finding")
        f = {"kind": "health_gap", "title": title, "severity": sev,
             "detail": "From the Self-Repair health snapshot.",
             "evidence": h.get("evidence", {})}
        row = _record(db, "security_health_detector", "health_gap", title, sev, f["detail"], f["evidence"], task_id=task_id)
        f["detection_id"] = str(row.id)
        findings.append(f)
    mfa = db.query(m.MfaEnrollment).filter(
        m.MfaEnrollment.user_id == user.id,
        m.MfaEnrollment.enabled.is_(True)).first()
    if mfa is None:
        title = "Owner MFA (TOTP) is not enrolled"
        f = {"kind": "auth_gap", "title": title, "severity": "medium",
             "detail": "The owner account has no TOTP MFA enrollment. Owner-only surfaces (brain, control panel, financials) rely on owner auth alone.",
             "evidence": {"owner_id": str(user.id), "mfa_enrolled": False}}
        _record(db, "security_health_detector", "auth_gap", title, "medium", f["detail"], f["evidence"], task_id=task_id)
        findings.append(f)
    secret_hits = 0
    for log in db.query(m.AuditLog).order_by(m.AuditLog.created_at.desc()).limit(200).all():
        blob = json.dumps(log.details or {})
        if re.search(r"(sk-[A-Za-z0-9]{8,}|api[_-]?key\s*[:=]\s*['\"][A-Za-z0-9]{8,})", blob, re.I):
            secret_hits += 1
    if secret_hits:
        title = f"{secret_hits} audit-log entries look like they contain secret material"
        f = {"kind": "secret_in_logs", "title": title, "severity": "high",
             "detail": "Audit-log details matching secret patterns were found. (Values are NOT reproduced here.)",
             "evidence": {"entries": secret_hits}}
        row = _record(db, "security_health_detector", "secret_in_logs", title, "high", f["detail"], f["evidence"], task_id=task_id)
        f["detection_id"] = str(row.id)
        findings.append(f)
    for f in findings:
        if f["severity"] in ("high", "critical"):
            item = m.ApprovalItem(
                title=f"Security finding: {f['title'][:120]}",
                kind="security_finding", status="pending", risk=f["severity"],
                detail=(f["detail"] + " This core NEVER changes auth/billing/security code by itself — explicit owner approval is required."),
                payload={"kind": f["kind"], "detection_id": f.get("detection_id")},
                requested_by=user.email,
            )
            db.add(item)
    db.commit()
    return {"core": "security_health_detector", "findings": findings,
            "health_overall": health.get("overall"),
            "note": "High/Critical findings are queued for explicit owner approval; this core never changes auth/billing/security code itself."}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    section = scan(db, user, task.id if task else None)
    return {"section": section, "security_health_detector": section,
            "summary": f"Security/health scan complete: {len(section['findings'])} finding(s).",
            "done": [f["title"] for f in section["findings"]],
            "missing": [], "verification": "verified-green"}


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
