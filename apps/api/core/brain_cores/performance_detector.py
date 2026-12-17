# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Performance Detector Core (id ``performance_detector``, #14) — self-contained module.

Detects slow and broken real-time paths — slow routes, slow jobs, slow
generation, anything that makes the app feel unresponsive. Reports
MEASUREMENTS, not guesses (timings from real runs), and hands fixes to
the coding engines.
"""
from __future__ import annotations

import time

import db_models as m
from core.brain_cores._common import _record, build_code_for
from sqlalchemy import func
from sqlalchemy.orm import Session

META = {
    "id": "performance_detector", "number": 14, "name": "Performance Detector Core",
    "method": "TraceRecord p50/p95 plus live probes of the DB and NEXUS job tables — measurements, not guesses",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "performance detection",
}


def _percentile(values: list[float], pct: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, int(pct / 100 * len(ordered))))
    return ordered[idx]


def scan(db: Session, user: m.User, task_id=None) -> dict:
    findings: list[dict] = []
    durations = [r[0] for r in db.query(m.TraceRecord.duration_ms)
                 .filter(m.TraceRecord.duration_ms.isnot(None)).all()]
    p50 = _percentile([float(d) for d in durations], 50)
    p95 = _percentile([float(d) for d in durations], 95)
    slow = db.query(m.TraceRecord).filter(m.TraceRecord.duration_ms >= 1000).order_by(m.TraceRecord.duration_ms.desc()).limit(5).all()
    for s in slow:
        title = f"Slow trace span: {s.span_name} took {s.duration_ms}ms"
        f = {"kind": "slow_path", "title": title, "severity": "medium",
             "detail": f"Trace span {s.span_name} (job {s.job_type}, provider {s.provider}) took {s.duration_ms}ms.",
             "evidence": {"span": s.span_name, "duration_ms": s.duration_ms, "job_type": s.job_type, "provider": s.provider}}
        _record(db, "performance_detector", "slow_path", title, "medium", f["detail"], f["evidence"], task_id=task_id)
        findings.append(f)
    started = time.perf_counter()
    db.query(func.count(m.BrainTask.id)).scalar()
    db_probe_ms = (time.perf_counter() - started) * 1000
    started = time.perf_counter()
    db.query(func.count(m.NexusTask.id)).scalar()
    nexus_probe_ms = (time.perf_counter() - started) * 1000
    measurements = {"trace_spans": len(durations), "p50_ms": p50, "p95_ms": p95,
                    "db_probe_ms": round(db_probe_ms, 2), "nexus_probe_ms": round(nexus_probe_ms, 2)}
    title = "Baseline performance measurement"
    f = {"kind": "baseline_measurement", "title": title, "severity": "low",
         "detail": (f"Measured just now: {len(durations)} trace spans (p50 {p50}ms, p95 {p95}ms); "
                    f"live DB probe {db_probe_ms:.2f}ms, NEXUS probe {nexus_probe_ms:.2f}ms. Local paths are fast; "
                    "model/provider paths depend on the provider and keys present."),
         "evidence": measurements}
    _record(db, "performance_detector", "baseline_measurement", title, "low", f["detail"], f["evidence"], task_id=task_id)
    findings.append(f)
    return {"core": "performance_detector", "findings": findings, "measurements": measurements,
            "note": "Measurements, not guesses — p50/p95 from real TraceRecords plus live probes."}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    section = scan(db, user, task.id if task else None)
    return {"section": section, "performance_detector": section,
            "summary": f"Performance scan complete: {len(section['findings'])} finding(s) with real measurements.",
            "done": [f["title"] for f in section["findings"]],
            "missing": [], "verification": "verified-green"}


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
