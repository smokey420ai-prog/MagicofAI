"""Proactive bug/error sweep for the Agent Workforce (Dec 20, 2026).

Ops/Health and Tester scan real signals each run — eval suite, key
health, provider/DB health, route/contract sanity, recent failure
audit events, failed workforce tasks, open support tickets, pending
approvals — and turn findings into work:

- low-risk fixes (copy/catalog/additive/non-breaking) are queued as
  fix tasks / staged proposals; a concrete file patch auto-applies
  ONLY through ``upgrade_proposals.maybe_auto_apply`` (tests pass +
  rollback-able backups + pre-approval window + no hard bound);
- higher-risk fixes (credentials/key rotation, auth/billing/security/
  financial, breaking, money) become ``ApprovalItem``s (kind
  ``bug_fix``) for explicit owner approval;
- findings are aggregated and de-duplicated against already-queued
  fix tasks / pending approvals so repeat sweeps don't flood the board.

Nothing here fabricates a patch: without concrete files a finding
queues a fix-proposal task for the right agent, honestly labelled.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

import db_models as m

from . import risk_policy

MAX_FIX_TASKS_PER_SWEEP = 10

#: Routes that must exist for the app contract to be sane.
REQUIRED_ROUTES = (
    "/health", "/owner/approvals", "/v1/owner/builder-team",
    "/v1/owner/workforce", "/v1/cron/brain-cycle",
)


def _finding(category: str, title: str, detail: str, *, severity: str = "medium",
             fix_class: str = "non_breaking", assign_to: str = "builder-builder",
             task_kind: str = "proposal", approval: bool = False) -> dict:
    return {"category": category, "title": title, "detail": detail,
            "severity": severity, "fix_class": fix_class,
            "assign_to": assign_to, "task_kind": task_kind,
            "needs_approval": approval}


def collect_findings(db: Session, owner: m.User) -> tuple[list[dict], dict]:
    """Real checks only. Returns (findings, checks_summary)."""
    findings: list[dict] = []
    checks: dict = {}

    # --- eval suite (deterministic, no-spend) ---
    try:
        from . import eval_suite
        ev = eval_suite.run_eval_suite(db)
        checks["eval_suite"] = {"passed": ev.get("passed"), "total": ev.get("total"),
                                "ok": ev.get("ok")}
        for check in ev.get("checks", []):
            if not check.get("ok"):
                findings.append(_finding(
                    "eval", f"Fix failing eval check: {check.get('name')}",
                    f"Eval check '{check.get('name')}' failed: {check.get('detail')}. "
                    "Draft a non-breaking fix proposal; stage code through Code "
                    "Factory / upgrade proposals with tests.",
                    severity="high", assign_to="builder-tester"))
    except Exception as exc:  # noqa: BLE001
        checks["eval_suite"] = {"ok": False, "error": type(exc).__name__}
        findings.append(_finding(
            "eval", "Fix eval suite crash", f"Eval suite raised {type(exc).__name__}: {exc}",
            severity="high", assign_to="builder-tester"))

    # --- key health (last real checks; no quota burned here) ---
    try:
        from . import key_health
        report = key_health.health_report(db)
        summary = report.get("summary", {})
        checks["key_health"] = {"summary": summary, "total": report.get("total")}
        if summary.get("dead"):
            findings.append(_finding(
                "key_health",
                f"Rotate {summary['dead']} dead provider key(s): "
                + ", ".join(report.get("rotate", [])[:8]),
                "Dead keys need owner rotation via secure entry (credentials "
                "are never touched by agents). Brain routes around them meanwhile.",
                severity="high", fix_class="credentials",
                assign_to="workforce-ops", approval=True))
        if summary.get("degraded"):
            names = [k["provider"] for k in report.get("keys", [])
                     if k.get("state") == "degraded"][:8]
            findings.append(_finding(
                "key_health", f"Investigate {summary['degraded']} degraded provider(s): "
                + ", ".join(names),
                "Degraded providers are routed around until cooldown; check "
                "quota/errors and confirm fallback coverage.",
                assign_to="workforce-ops", task_kind="ops_health"))
        if summary.get("not_configured"):
            findings.append(_finding(
                "key_health",
                f"{summary['not_configured']} provider key(s) not configured/never checked",
                "Run a key-health sweep or connect the missing free keys via "
                "secure entry; agents never handle raw credentials.",
                severity="low", assign_to="workforce-ops", task_kind="ops_health"))
    except Exception as exc:  # noqa: BLE001
        checks["key_health"] = {"ok": False, "error": type(exc).__name__}

    # --- route / contract sanity ---
    try:
        import main as _main
        paths = set(_main.app.openapi().get("paths", {}).keys())
        missing = [r for r in REQUIRED_ROUTES if r not in paths]
        checks["routes"] = {"total": len(paths), "missing_required": missing}
        for route in missing:
            findings.append(_finding(
                "route", f"Restore missing route {route}",
                f"Required route {route} is not registered in the API. "
                "Draft a fix proposal (router registration is a human/"
                "approval decision).",
                severity="high", fix_class="breaking", approval=True))
    except Exception as exc:  # noqa: BLE001
        checks["routes"] = {"ok": False, "error": type(exc).__name__}

    # --- error signals: recent failure audit events + failed tasks ---
    since = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=7)
    try:
        failures = (db.query(m.AuditLog)
                    .filter(m.AuditLog.status == "failure",
                            m.AuditLog.created_at >= since)
                    .order_by(m.AuditLog.created_at.desc()).limit(50).all())
        checks["audit_failures_7d"] = len(failures)
        if failures:
            actions = sorted({f.action for f in failures})[:8]
            findings.append(_finding(
                "errors", f"Investigate {len(failures)} failure event(s) in the last 7 days",
                "Recent failed actions: " + ", ".join(actions)
                + ". Find the root cause and draft a fix proposal.",
                assign_to="builder-tester"))
    except Exception:  # noqa: BLE001
        checks["audit_failures_7d"] = None
    failed_tasks = (db.query(m.AgentTask)
                    .filter(m.AgentTask.status == "failed",
                            m.AgentTask.completed_at >= since).count())
    checks["failed_workforce_tasks_7d"] = failed_tasks
    if failed_tasks:
        findings.append(_finding(
            "errors", f"Retry/fix {failed_tasks} failed workforce task(s)",
            "Workforce tasks failed in the last 7 days; inspect their error "
            "messages, fix the cause, and re-queue what still matters.",
            assign_to="workforce-ops", task_kind="ops_health"))

    # --- broken-flow signals: kill switch, support backlog, stale approvals ---
    try:
        from . import v11
        if v11.kill_switch_on(db):
            checks["ai_network_kill_switch_on"] = True
            findings.append(_finding(
                "flow", "AI Network kill switch is ON — members are blocked",
                "Turning it off is an owner decision; approve to queue the "
                "ops follow-up, or flip it on the owner page.",
                severity="high", fix_class="security",
                assign_to="workforce-ops", approval=True))
        else:
            checks["ai_network_kill_switch_on"] = False
    except Exception:  # noqa: BLE001
        checks["ai_network_kill_switch_on"] = None

    open_tickets = (db.query(m.SupportTicket)
                    .filter(m.SupportTicket.status.in_(("open", "in_progress")))
                    .count())
    checks["open_support_tickets"] = open_tickets
    if open_tickets:
        findings.append(_finding(
            "support", f"Draft replies for {open_tickets} open support ticket(s)",
            "Support-drafts agent: draft internal replies for owner review; "
            "nothing is sent automatically.",
            severity="low", fix_class="copy",
            assign_to="workforce-support", task_kind="support_draft"))

    pending = (db.query(m.ApprovalItem)
               .filter(m.ApprovalItem.status == "pending").count())
    checks["pending_approvals"] = pending
    return findings, checks


def _already_queued(db: Session, title: str) -> bool:
    task = (db.query(m.AgentTask)
            .filter(m.AgentTask.title == title[:255],
                    m.AgentTask.status.in_(("queued", "running", "awaiting_approval")))
            .first())
    if task is not None:
        return True
    item = (db.query(m.ApprovalItem)
            .filter(m.ApprovalItem.title == f"Bug fix: {title}"[:255],
                    m.ApprovalItem.status == "pending").first())
    return item is not None


def stage_fix_proposal(db: Session, owner: m.User, finding: dict) -> dict:
    """Stage a concrete file patch as an upgrade proposal; auto-apply
    only via maybe_auto_apply (tests + rollback + window + bounds)."""
    from . import upgrade_proposals as up
    files = finding.get("files") or []
    classification = risk_policy.classify_action(
        "bug_fix", {"fix_class": finding.get("fix_class"),
                    "tests_passed": finding.get("tests_passed"),
                    "rollbackable": True,
                    "preapproval_active": up.is_preapproved_now(db)},
        files=files)
    proposal = up.create_proposal(
        db, owner, title=f"Bug fix: {finding['title']}"[:255],
        summary=finding.get("detail"), category="bug_fix",
        sources=[{"title": "workforce bug sweep", "url": ""}],
        files=files, section="general",
        run_gate=bool(finding.get("auto_apply")))
    auto = {"auto_applied": False,
            "reasons": ["auto-apply not requested for this finding"]}
    if finding.get("auto_apply"):
        auto = up.maybe_auto_apply(db, owner, proposal)
    return {"proposal_id": str(proposal.id), "classification": classification,
            "auto_apply": auto}


def run_bug_sweep(db: Session, owner: m.User) -> dict:
    """Sweep + create fix work. Returns findings and what was queued."""
    from . import approvals, builder_team

    findings, checks = collect_findings(db, owner)
    created_tasks, created_approvals, staged, skipped = [], [], [], []
    for finding in findings:
        if len(created_tasks) + len(created_approvals) >= MAX_FIX_TASKS_PER_SWEEP:
            skipped.append({"title": finding["title"], "reason": "sweep cap"})
            continue
        if _already_queued(db, finding["title"]):
            skipped.append({"title": finding["title"], "reason": "already queued"})
            continue
        classification = risk_policy.classify_action(
            "bug_fix", {"fix_class": finding["fix_class"]})
        finding["risk_classification"] = classification
        if finding.get("files"):
            staged.append({"title": finding["title"],
                           **stage_fix_proposal(db, owner, finding)})
            continue
        if finding["needs_approval"] or classification["risk"] == "approval" \
                and finding["fix_class"] not in risk_policy.BUG_FIX_LOW_CLASSES:
            item = approvals.create_approval(
                db, owner, title=f"Bug fix: {finding['title']}"[:255],
                kind="bug_fix", detail=finding["detail"][:2000],
                payload={"action": "bug_fix", "finding": finding},
                requested_by="workforce-bug-sweep",
                risk="high" if finding["severity"] == "high" else "medium")
            created_approvals.append({"title": finding["title"],
                                      "approval_item_id": str(item.id)})
        else:
            task = builder_team.assign_task(
                db, finding["assign_to"], finding["title"][:255],
                finding["detail"], kind=finding["task_kind"], priority=2,
                payload={"bug_sweep_finding": finding,
                         "fix_class": finding["fix_class"]})
            created_tasks.append({"title": finding["title"],
                                  "task_id": task["id"],
                                  "assigned_to": finding["assign_to"],
                                  "kind": finding["task_kind"]})
    # Higher-risk upgrade-cycle items wait as Approval Buttons (once each).
    try:
        seeded = approvals.ensure_seed_approvals(db, owner)
        # James: do everything approved — execute any approved item
        # that has no execution record (never auto-approves pending).
        approved_executed = approvals.execute_approved_unexecuted(db, owner)
        # Dec 20, 2026 owner direction (approve everything within hard
        # bounds): approve provably low-risk pending items; hard-bound
        # items stay pending. See approvals.approve_low_risk_pending.
        low_risk = approvals.approve_low_risk_pending(db, owner)
    except Exception:  # noqa: BLE001 - sweep must not fail on seeding
        seeded = []
        approved_executed = []
        low_risk = {"approved": [], "still_pending": []}
    return {"checks": checks, "findings": findings,
            "seed_approvals_created": seeded,
            "approved_executed": approved_executed,
            "low_risk_approved": low_risk["approved"],
            "still_pending_approvals": low_risk["still_pending"],
            "findings_count": len(findings),
            "fix_tasks_created": created_tasks,
            "approvals_created": created_approvals,
            "proposals_staged": staged,
            "skipped": skipped,
            "note": ("Low-risk fixes queue as fix tasks/staged proposals "
                     "(auto-apply only with tests + rollback + pre-approval "
                     "window); higher-risk fixes wait as ApprovalItems.")}
