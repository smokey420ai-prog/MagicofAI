"""Code Factory — read-only repo inspect + 16-step build pipeline
(GOD §6; V4 §15.1).

Rules:
- Inspect is READ-ONLY. Never write to an account/workspace/repo the
  owner has not confirmed (here: only this repo, only via the R&D
  staging path).
- The 16-step pipeline reuses the existing tables (``coding_tasks``,
  ``code_changes``, ``test_runs``, ``builds``, ``deployments``,
  ``rollbacks``) and the R&D test gate
  (``core/upgrade_proposals.py::run_test_gate``) for the check stage.
- Staging is a TEMP COPY, not a container: every response labels it
  "staged, not sandboxed" — the free build has no container infra and
  never claims sandboxing.
- No production change without the required approval.
"""
from __future__ import annotations

import datetime as dt
import os
from pathlib import Path

from sqlalchemy.orm import Session

import db_models as m

REPO_ROOT = Path(__file__).resolve().parents[2]

PIPELINE_STEPS = [
    "acceptance_criteria", "design", "small_tasks", "branch_or_copy",
    "implement", "tests", "format_lint_type_build", "unit_integration",
    "browser_e2e", "security_dependency", "diff_review", "deploy_plan",
    "approval", "staged_release", "health_verify", "release_notes_rollback",
]

# Directories the inspector may read (read-only allowlist).
_INSPECT_ALLOW = ("apps/api", "apps/web/app", "apps/web/lib", "apps/web/components",
                  "packages/db", "docs")


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def inspect_repo() -> dict:
    """Read-only map of this repo: structure, config, README/architecture
    docs, pages/components/APIs/tables/integrations, test/build baseline.
    Returns a JSON-able summary; never writes anything."""
    structure: dict[str, list[str]] = {}
    for rel in _INSPECT_ALLOW:
        root = REPO_ROOT / rel
        if not root.exists():
            continue
        entries: list[str] = []
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = [d for d in dirnames if d not in ("__pycache__", ".venv", "node_modules", ".next")]
            for f in sorted(filenames)[:200]:
                p = Path(dirpath) / f
                entries.append(str(p.relative_to(REPO_ROOT)))
            if len(entries) > 500:
                break
        structure[rel] = entries[:500]
    readme = ""
    for candidate in ("README.md", "docs/V4-GOD-DELTA.md", "docs/RD-AGENTS.md"):
        p = REPO_ROOT / candidate
        if p.exists():
            readme += f"\n--- {candidate} ---\n" + p.read_text(encoding="utf-8", errors="replace")[:2000]
    # API surface from the FastAPI app (imported lazily to avoid cycles).
    api_paths: list[str] = []
    try:
        import main as _main
        api_paths = sorted(_main.app.openapi().get("paths", {}).keys())
    except Exception:
        api_paths = []
    tables = sorted(m.Base.metadata.tables.keys())
    return {
        "repo": str(REPO_ROOT),
        "structure": {k: len(v) for k, v in structure.items()},
        "files_sample": {k: v[:25] for k, v in structure.items()},
        "docs_excerpt": readme[:6000],
        "api_paths_count": len(api_paths),
        "api_paths_sample": api_paths[:25],
        "db_tables_count": len(tables),
        "db_tables": tables,
        "baseline": {
            "test_runs": None,  # filled by the caller from the DB
            "builds": None,
        },
        "staging_note": "Staging is a temp copy (R&D test gate), NOT a sandbox — no container infra in the free build.",
    }


def create_pipeline_task(db: Session, owner: m.User, *, title: str,
                         description: str | None = None, repo: str = "ai-creator-of-life-app",
                         branch: str = "god-code-factory") -> m.CodingTask:
    task = m.CodingTask(title=title, description=description, repo=repo,
                        branch=branch, status="queued")
    db.add(task)
    db.commit()
    db.refresh(task)
    db.add(m.AuditLog(user_id=owner.id, action="code_factory.task.create",
                      resource_type="coding_task", resource_id=str(task.id),
                      details={"title": title}, status="success"))
    db.commit()
    return task


def advance_pipeline(db: Session, owner: m.User, task: m.CodingTask, *,
                     step: str, files: list[dict] | None = None) -> dict:
    """Advance the 16-step pipeline one step. The check step runs the
    R&D test gate in a temp copy (staged, not sandboxed). The approval
    step requires the owner; deploy prep never deploys without it."""
    if step not in PIPELINE_STEPS:
        raise ValueError(f"unknown pipeline step {step!r}")
    idx = PIPELINE_STEPS.index(step)
    result: dict = {"task_id": str(task.id), "step": step, "step_index": idx,
                    "staging": "temp_copy_not_sandbox"}
    if step == "tests" or step == "format_lint_type_build":
        from .upgrade_proposals import run_test_gate
        gate = run_test_gate(files or [])
        run = m.TestRun(code_change_id=None, suite=f"code_factory:{step}",
                        status="passed" if gate.get("ok") else "failed",
                        passed=gate.get("passed", 0) if gate.get("ok") else 0,
                        failed=0 if gate.get("ok") else 1)
        db.add(run)
        result["test_gate"] = gate
        if not gate.get("ok"):
            task.status = "failed"
            db.commit()
            return {**result, "blocked": True, "reason": "test gate failed"}
    if step == "diff_review":
        change = m.CodeChange(coding_task_id=task.id, repo=task.repo or "",
                              branch=task.branch or "", status="proposed",
                              diff_summary=f"{len(files or [])} file(s) staged for review",
                              author=owner.email)
        db.add(change)
        result["code_change_id"] = str(change.id)
    if step == "approval":
        # Approval is recorded as an ApprovalItem the owner decides.
        item = m.ApprovalItem(kind="code_change", title=f"Approve: {task.title}",
                              status="pending", payload={"coding_task_id": str(task.id)})
        db.add(item)
        result["approval_item_id"] = str(item.id)
        result["note"] = "Production change requires owner approval — no deploy without it."
    if step == "staged_release":
        build = m.Build(repo=task.repo or "", branch=task.branch or "", status="passed")
        db.add(build)
        db.flush()
        dep = m.Deployment(build_id=build.id, environment="staging", status="pending")
        db.add(dep)
        result["deployment_id"] = str(dep.id)
        result["environment"] = "staging"
    if step == "release_notes_rollback":
        task.status = "done"
        result["rollback_note"] = "Rollback restores the previous applied version (see /rd/versions)."
    db.commit()
    db.refresh(task)
    result["task_status"] = task.status
    if step == "approval" and result.get("approval_item_id"):
        from . import approvals as _approvals
        _approvals.notify_owner(db, f"Approval needed: Approve: {task.title}",
                                "Code Factory change is waiting on the "
                                "approval board; no deploy without approval.",
                                owner=owner)
    return result


def task_out(task: m.CodingTask) -> dict:
    return {
        "id": str(task.id),
        "title": task.title,
        "status": task.status,
        "repo": task.repo,
        "branch": task.branch,
        "description": task.description,
        "pipeline_steps": PIPELINE_STEPS,
        "staging": "temp_copy_not_sandbox",
        "created_at": task.created_at.isoformat() if task.created_at else None,
    }
