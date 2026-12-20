"""Core Scanner (Cycle 3, Dec 20 2026) — unified brain-core scanning.

One owner-only scan that runs every detector core (code-gap,
dependency, security/health, performance, key), audits the core
registry itself (META/run/build_code present, unique numbers, method
labelled), rolls findings up by severity into a health score, and
routes each finding to a real fix path:

- high/critical or security/auth/billing-flavoured -> ApprovalItem
  (deduped by title; security detector already queues its own, so
  those are not double-queued),
- medium -> Builder/Tester workforce task (deduped, investigation /
  fix-proposal only — code still stages through proposals),
- low -> reported only.

Never auto-changes auth/billing/security/financial code, never
spends, never deletes. Findings are the detectors' real findings.
"""
from __future__ import annotations

from sqlalchemy.orm import Session

import db_models as m

DETECTORS = ("code_gap_detector", "dependency_detector",
             "security_health_detector", "performance_detector",
             "key_detector")
_SEV_WEIGHT = {"critical": 25, "high": 10, "medium": 4, "low": 1}
_SENSITIVE = ("auth", "security", "billing", "secret", "credential",
              "payment", "mfa", "owner-only", "password")


def registry_audit() -> dict:
    """Audit every registered core module's contract."""
    from core import brain_cores
    problems, numbers = [], {}
    for cid, mod in brain_cores.MODULES.items():
        meta = getattr(mod, "META", None) or {}
        if meta.get("id") != cid:
            problems.append({"core": cid, "problem": "META.id mismatch"})
        if not meta.get("method"):
            problems.append({"core": cid, "problem": "META.method missing"})
        for fn in ("run", "build_code"):
            if not callable(getattr(mod, fn, None)):
                problems.append({"core": cid, "problem": f"{fn}() missing"})
        num = meta.get("number")
        if num in numbers:
            problems.append({"core": cid,
                             "problem": f"duplicate core number {num} "
                                        f"(also {numbers[num]})"})
        numbers[num] = cid
    return {"cores_registered": len(brain_cores.MODULES),
            "problems": problems, "ok": not problems}


def _route(finding: dict) -> str:
    blob = f"{finding.get('kind','')} {finding.get('title','')}".lower()
    if finding.get("severity") in ("high", "critical") or \
            any(s in blob for s in _SENSITIVE):
        return "approval"
    if finding.get("severity") == "medium":
        return "workforce_task"
    return "report_only"


def run_core_scan(db: Session, owner: m.User, *, queue: bool = True) -> dict:
    from core import brain_cores
    registry = registry_audit()
    findings: list[dict] = []
    per_detector: dict[str, int] = {}
    for cid in DETECTORS:
        try:
            section = brain_cores.MODULES[cid].scan(db, owner)
            found = section.get("findings", [])
        except Exception as exc:  # one detector never breaks the scan
            found = [{"kind": "detector_error", "severity": "medium",
                      "title": f"{cid} scan failed: {type(exc).__name__}",
                      "detail": str(exc)[:300], "evidence": {}}]
        per_detector[cid] = len(found)
        for f in found:
            findings.append({**f, "core": cid, "route": _route(f)})
    for p in registry["problems"]:
        findings.append({"core": "registry", "kind": "registry_problem",
                         "severity": "medium",
                         "title": f"Core registry: {p['core']} — {p['problem']}",
                         "detail": "Core contract incomplete; fix via Core Maker staging.",
                         "evidence": p, "route": "workforce_task"})
    counts: dict[str, int] = {}
    for f in findings:
        counts[f.get("severity", "low")] = counts.get(f.get("severity", "low"), 0) + 1
    score = max(0, 100 - sum(_SEV_WEIGHT.get(s, 1) * n for s, n in counts.items()))
    queued = {"approvals": 0, "workforce_tasks": 0}
    if queue:
        from . import approvals, builder_team
        for f in findings:
            if f["route"] == "approval" and f["core"] != "security_health_detector":
                title = f"Core scan finding: {f['title']}"[:255]
                exists = db.query(m.ApprovalItem).filter(
                    m.ApprovalItem.title == title).first()
                if exists is None:
                    approvals.create_approval(
                        db, owner, title=title, kind="idea",
                        detail=(f.get("detail") or "")[:1500] +
                        "\nFix stages as a proposal; auth/billing/security "
                        "code is never auto-changed.",
                        risk=f.get("severity") or "high",
                        payload={"action": "build_idea", "seed": "core-scanner",
                                 "idea": {"title": title, "pitch": f.get("detail") or "",
                                          "effort": "medium", "impact": "high",
                                          "risk": f.get("severity") or "high",
                                          "evidence": f"core_scanner {f['core']}"}},
                        requested_by="core-scanner")
                    queued["approvals"] += 1
            elif f["route"] == "workforce_task":
                title = f"Fix scan finding: {f['title']}"[:255]
                exists = db.query(m.AgentTask).filter(
                    m.AgentTask.title == title,
                    m.AgentTask.status.in_(("queued", "running"))).first()
                if exists is None:
                    role = "builder-tester" if f["core"] in (
                        "performance_detector", "dependency_detector") else "builder-builder"
                    builder_team.assign_task(
                        db, role, title,
                        (f.get("detail") or "")[:1500] +
                        " Draft the fix as a staged proposal with tests; "
                        "never auto-apply auth/billing/security changes.",
                        kind="fix_proposal", priority=2)
                    queued["workforce_tasks"] += 1
    result = {"health_score": score, "severity_counts": counts,
              "findings_total": len(findings), "per_detector": per_detector,
              "registry": registry, "queued": queued,
              "findings": findings[:100],
              "note": "Owner-only. High/critical + sensitive findings go to "
                      "Approval Buttons; medium to workforce fix-proposal "
                      "tasks; nothing auto-applied."}
    try:
        from . import brain_learning
        brain_learning.record_experience(
            db, owner, kind="eval",
            title=f"Core scan: health {score}/100, {len(findings)} findings",
            content=f"Severity {counts}; per-detector {per_detector}; "
                    f"registry problems {len(registry['problems'])}; queued {queued}.",
            source="core_scanner", outcome={"health_score": score,
                                            "severity_counts": counts})
    except Exception:
        db.rollback()
    return result
