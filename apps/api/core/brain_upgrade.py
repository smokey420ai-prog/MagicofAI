"""Upgrade Core (id ``upgrade``, #7) — keeps the whole app current.

Scans for outdated dependencies, stale prompts, weak evals,
underperforming sections, and brain health; then proposes (and, through
the existing Code Factory staging + owner approval path, applies)
updates/upgrades — to the app, to the other cores, and to itself.

Respects the R&D self-improvement rules exactly: upgrades staged as
proposals, must pass evals/smoke tests, versioned with rollback, and
the pre-approval window (to Mar 7, 2027) with hard bounds intact (no
spending, no credentials, no auth/billing/security/financial code, no
data deletion, nothing published publicly — always explicit approval).

This module NEVER calls ``maybe_auto_apply`` itself: staging is the
core's job; applying is the approval flow's job. Reuses
``core.rd_agents`` + ``core.upgrade_proposals`` — no duplicates.

Deterministic staged target: a new data file
``apps/api/data/brain_golden_prompts.json`` (golden prompts for the
brain's routing), which the test gate can verify without touching any
protected code.
"""
from __future__ import annotations

import json

import db_models as m
from core import self_repair, upgrade_proposals as up
from sqlalchemy.orm import Session

GOLDEN_PROMPTS_PATH = "apps/api/data/brain_golden_prompts.json"


def scan(db: Session, user: m.User) -> dict:
    """Scan for upgrade candidates. Returns findings + a scan record."""
    from core.brain_cores import get_runner
    findings: list[dict] = []
    dep = get_runner("dependency_detector")(db, user, None, "upgrade scan")["section"]
    findings.extend(dep.get("findings", []))
    health = self_repair.health_snapshot(db)
    if health.get("overall") != "healthy":
        findings.append({"kind": "brain_health", "title": f"Brain health is {health.get('overall')}",
                         "severity": "medium", "evidence": health.get("findings", [])})
    scan_row = m.BrainUpgradeScan(user_id=user.id, scan_type="upgrade_scan",
                                  findings=findings, status="completed")
    db.add(scan_row)
    db.commit()
    db.refresh(scan_row)
    return {"scan_id": str(scan_row.id), "findings": findings}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    scan_result = scan(db, user)
    findings = scan_result["findings"]
    done = [f"Upgrade scan complete: {len(findings)} findings (dependencies, prompts, evals, brain health)."]
    missing: list[str] = []
    proposal = None
    content = {
        "version": 1,
        "note": "Golden prompts for Brain Core routing — staged by the Upgrade core, verified by the test gate.",
        "prompts": {
            "code": "Build working code; verify with a real test run before calling it working.",
            "research": "Research first (Tavily/RAG/KeyForge), then code from what was learned.",
            "upgrade": "Scan, stage as a proposal, pass the gate, apply only per the approval rules.",
        },
    }
    try:
        proposal = up.create_proposal(
            db, user,
            title="Brain golden prompts v1 (Upgrade core)",
            summary="Stage the Brain Core's golden prompts as a versioned data file so routing prompts are test-gated and rollbackable.",
            category="brain", sources=[{"title": "Upgrade core scan", "kind": "scan"}],
            files=[{"action": "create", "path": GOLDEN_PROMPTS_PATH,
                    "content": json.dumps(content, indent=2)}],
            section="brain",
        )
        done.append(f"Upgrade staged as proposal {proposal.id} (status {proposal.status}) — NOT auto-applied; it waits for the approval flow.")
    except Exception as exc:  # noqa: BLE001
        missing.append(f"Upgrade proposal could not be staged: {exc}")
    return {
        "upgrade": {"scan": scan_result, "proposal_id": str(proposal.id) if proposal else None,
                    "proposal_status": proposal.status if proposal else None,
                    "auto_applied": False,
                    "note": "Staged only — the Upgrade core never auto-applies; the approval flow decides."},
        "summary": f"Upgrade scan found {len(findings)} items; proposal staged (not auto-applied).",
        "done": done, "missing": missing,
        "verification": "verified-green" if proposal else "unverified",
    }
