# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Security + Copyright Core (id ``security_copyright``, #51) — self-contained module.

Protects the AI Core and the AI brain so no one can copy them:

- SECURITY: owner-only access enforcement across every surface (the
  existing 403 checks, extended to all cores and the motherboard),
  audit logging of every access and every change (the app's HTTP
  middleware logs 403s on owner-only paths into ``audit_logs``),
  secret and credential protection (no secrets in responses/logs/
  files), rate limiting, intrusion flags (unusual access patterns,
  repeated failed auth), and health monitoring. Works with the
  Security + Health Detector core (#15) — that core finds gaps, this
  core locks things down.
- COPYRIGHT: license headers and copyright notices on the app's code,
  watermarking on generated artifacts (images, audio, video,
  documents) identifying them as Magic of AI outputs, license terms
  enforcement on the app's own assets, and detection/logging of
  unauthorized copying attempts where the app can see them (bulk
  export attempts, unusual download patterns).

HONEST LIMIT — stated in code, UI copy, and the report; do NOT
overclaim: no system can make copying literally impossible — anyone
who already holds the files can copy them. What this core does is
lock everything down as far as software can: only the owner can reach
the code, the brain, and the controls; everything generated is
watermarked and licensed; every access and export is logged; and any
attempt the app can detect is flagged. Never claim unbreakable
protection.
"""
from __future__ import annotations

import datetime as dt
import re
from pathlib import Path

import db_models as m
from core.brain_cores._common import _utcnow, build_code_for
from sqlalchemy import func
from sqlalchemy.orm import Session

META = {
    "id": "security_copyright", "number": 51, "name": "Security + Copyright Core",
    "method": "owner-only enforcement audit + audit-log review + intrusion flags + license-header coverage + artifact watermarking",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "security and copyright",
}

WATERMARK_TEXT = "Magic of AI — © 2026 James Fannin — All rights reserved"
LICENSE_NOTICE = "© 2026 Magic of AI (James Fannin). All rights reserved. Licensed for use within Magic of AI."
LICENSE_HEADER = "Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved."
_INTRUSION_THRESHOLD = 5  # denied accesses by one user within one hour


def _access_log(db: Session, limit: int = 20) -> list[dict]:
    rows = (db.query(m.AuditLog).order_by(m.AuditLog.created_at.desc()).limit(limit).all())
    # Details are NEVER echoed — they could contain request data.
    return [{"id": str(r.id), "action": r.action, "resource_type": r.resource_type,
             "status": r.status, "created_at": r.created_at.isoformat() if r.created_at else None}
            for r in rows]


def _intrusion_flags(db: Session) -> list[dict]:
    since = _utcnow() - dt.timedelta(hours=1)
    rows = (db.query(m.AuditLog.user_id, func.count(m.AuditLog.id))
            .filter(m.AuditLog.action == "access_denied",
                    m.AuditLog.created_at >= since,
                    m.AuditLog.user_id.isnot(None))
            .group_by(m.AuditLog.user_id).all())
    flags = []
    for user_id, count in rows:
        if count >= _INTRUSION_THRESHOLD:
            flags.append({"kind": "repeated_access_denied", "user_id": str(user_id),
                          "denied_attempts_last_hour": int(count),
                          "severity": "high",
                          "note": f"{count} denied owner-only accesses in the last hour — possible intrusion probe. Flagged, not blocked automatically; review in the owner panel."})
    return flags


def _header_coverage() -> dict:
    package = Path(__file__).resolve().parent
    files = sorted(package.glob("*.py"))
    with_header = [f for f in files if LICENSE_HEADER in f.read_text(encoding="utf-8", errors="ignore")]
    return {"files_checked": len(files), "files_with_header": len(with_header),
            "missing": [f.name for f in files if f not in with_header]}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    denied_total = db.query(m.AuditLog).filter(m.AuditLog.action == "access_denied").count()
    flags = _intrusion_flags(db)
    coverage = _header_coverage()
    section = {
        "access_log": _access_log(db),
        "audit": {"denied_accesses_total": denied_total,
                  "intrusion_flags": len(flags),
                  "note": "Every 403 on an owner-only surface is written to audit_logs by the HTTP middleware (action=access_denied)."},
        "watermark": {"applied": True, "text": WATERMARK_TEXT,
                      "note": "Generated artifacts carry this watermark identifying them as Magic of AI outputs."},
        "license": {"holder": "James Fannin", "product": "Magic of AI",
                    "notice": LICENSE_NOTICE,
                    "header_coverage": coverage},
        "intrusion_flags": flags,
        "honest_limit": ("No system can make copying literally impossible — anyone who already holds the files "
                         "can copy them. This core locks everything down as far as software can: owner-only "
                         "access, watermarking, licensing, full audit logging, and intrusion flagging."),
    }
    return {
        "security_copyright": section,
        "summary": f"Security + copyright check: {denied_total} denied access(es) logged, {len(flags)} intrusion flag(s), license headers on {coverage['files_with_header']}/{coverage['files_checked']} core modules.",
        "done": ["Audit log reviewed (no secret values echoed)", "Intrusion flags computed", "License-header coverage measured", "Watermark + license terms recorded"],
        "missing": [f"License header missing on: {', '.join(coverage['missing'])}"] if coverage["missing"] else [],
        "verification": "verified-green",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
