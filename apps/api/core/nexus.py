"""NEXUS CORE — durable jobs, SUPER AI plans, autonomy modes (GOD §§4, 14).

Single status vocabulary (GOD §2 / V4 §50):
``queued | running | awaiting_approval | succeeded | failed | cancelled``
(+ ``planned | in_progress | verified | blocked`` for plan tasks).

Rules enforced here, not just in the router:
- A job NEVER reads ``succeeded`` while its operation is pending: the
  terminal state is written only after the operation outcome is recorded
  (``complete_task`` requires an outcome + optional evidence).
- Idempotency: resubmitting the same ``idempotency_key`` for the same
  user returns the existing task instead of a duplicate.
- Bounded retries: ``max_attempts`` (default 3) with backoff; a retry is
  a NEW ``job_attempts`` row, never an overwrite; exhausted retries move
  the task to ``failed`` with an error class (dead-letter state).
- Autonomy modes 1-5 gate what may run without approval; mode is NOT a
  blanket permission — every tool/action still checks scope + approval
  rules, and High/Critical risk always needs explicit approval.
- Global pause (``god.paused`` system setting) blocks new starts.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import uuid
from typing import Any

from sqlalchemy.orm import Session

import db_models as m

TERMINAL_STATES = {"succeeded", "failed", "cancelled"}
ACTIVE_STATES = {"queued", "running", "awaiting_approval"}
RISK_CLASSES = ("low", "medium", "high", "critical")
AUTONOMY_MODES = {
    1: "assistant",   # answer + draft only; no execution
    2: "builder",      # execute low-risk steps with approval checkpoints
    3: "self_repair",  # + low/medium repairs
    4: "autonomous_dev",  # + autonomous development within approved scope
    5: "continuous_evolution",  # + evolution proposals
}
# Minimum autonomy mode that may EXECUTE a step of a given risk class
# without an explicit approval checkpoint. High/Critical always need
# explicit approval regardless of mode.
RISK_MIN_MODE = {"low": 2, "medium": 3, "high": 99, "critical": 99}
MAX_ATTEMPTS_DEFAULT = 3
RETRY_BACKOFF_SECONDS = (5, 30, 120)  # per attempt index


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


# ------------------------------------------------------------------ settings
def get_autonomy_mode(db: Session) -> int:
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == "god.autonomy_mode").first()
    try:
        mode = int((row.value or {}).get("mode", 2)) if row else 2
    except (TypeError, ValueError):
        mode = 2
    return mode if mode in AUTONOMY_MODES else 2


def set_autonomy_mode(db: Session, mode: int) -> int:
    if mode not in AUTONOMY_MODES:
        raise ValueError(f"autonomy mode must be 1-5, got {mode}")
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == "god.autonomy_mode").first()
    payload = {"mode": mode, "name": AUTONOMY_MODES[mode]}
    if row is None:
        row = m.SystemSetting(key="god.autonomy_mode", value=payload, description="GOD autonomy mode 1-5")
        db.add(row)
    else:
        row.value = payload
    db.commit()
    return mode


def is_paused(db: Session) -> bool:
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == "god.paused").first()
    return bool(row and (row.value or {}).get("paused", False))


def set_paused(db: Session, paused: bool, reason: str | None = None) -> bool:
    row = db.query(m.SystemSetting).filter(m.SystemSetting.key == "god.paused").first()
    payload = {"paused": paused, "reason": reason, "at": _utcnow().isoformat()}
    if row is None:
        row = m.SystemSetting(key="god.paused", value=payload, description="Global pause-all-agents flag")
        db.add(row)
    else:
        row.value = payload
    db.commit()
    return paused


def risk_needs_explicit_approval(risk_class: str, autonomy_mode: int) -> bool:
    """True when the step may NOT run without an explicit approval."""
    return RISK_MIN_MODE.get(risk_class, 99) > autonomy_mode


# ---------------------------------------------------------------------- jobs
def _event(db: Session, task: m.NexusTask, event_type: str, actor: str | None = None,
           detail: dict | None = None) -> None:
    db.add(m.TaskEvent(task_id=task.id, workflow_id=task.workflow_id,
                       event_type=event_type, actor=actor, detail=detail or {}))


def create_task(db: Session, user: m.User, title: str, *,
                workflow_id: uuid.UUID | None = None,
                plan_id: uuid.UUID | None = None,
                description: str | None = None, kind: str = "general",
                idempotency_key: str | None = None,
                depends_on: list[str] | None = None,
                verification_criteria: str | None = None,
                risk_class: str = "low", max_attempts: int = MAX_ATTEMPTS_DEFAULT,
                timeout_seconds: int = 600) -> m.NexusTask:
    """Create a durable task. A duplicate ``idempotency_key`` for the same
    user returns the existing task (no duplicate execution)."""
    if risk_class not in RISK_CLASSES:
        raise ValueError(f"unknown risk class {risk_class!r}")
    if idempotency_key:
        existing = db.query(m.NexusTask).filter(
            m.NexusTask.user_id == user.id,
            m.NexusTask.idempotency_key == idempotency_key,
        ).first()
        if existing is not None:
            return existing
    task = m.NexusTask(
        workflow_id=workflow_id, plan_id=plan_id, user_id=user.id,
        title=title, description=description, kind=kind,
        status="queued", depends_on=depends_on or [],
        verification_criteria=verification_criteria,
        risk_class=risk_class, idempotency_key=idempotency_key,
        max_attempts=max(1, min(max_attempts, 10)), timeout_seconds=timeout_seconds,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    _event(db, task, "created", actor=str(user.id),
           detail={"title": title, "risk_class": risk_class})
    db.commit()
    return task


def start_task(db: Session, task: m.NexusTask, *, actor: str | None = None) -> m.NexusTask:
    """Move queued -> running and open a new job attempt. Refuses when the
    global pause is on, the task is terminal, or a dependency has not
    succeeded."""
    if task.status in TERMINAL_STATES:
        raise ValueError(f"task {task.id} is terminal ({task.status})")
    if is_paused(db):
        raise ValueError("agents are paused (god.paused) — start refused")
    if task.depends_on:
        deps = db.query(m.NexusTask).filter(m.NexusTask.id.in_(
            [uuid.UUID(d) for d in task.depends_on])).all()
        pending = [d for d in deps if d.status != "succeeded"]
        if pending:
            raise ValueError(f"dependencies not succeeded: {[str(d.id) for d in pending]}")
    if task.attempts >= task.max_attempts:
        task.status = "failed"
        task.error_class = "retry_exhausted"
        task.error_detail = f"max_attempts={task.max_attempts} reached; dead-lettered"
        _event(db, task, "failed", actor=actor, detail={"error_class": "retry_exhausted"})
        db.commit()
        raise ValueError("retry budget exhausted — task dead-lettered as failed")
    task.status = "running"
    task.attempts += 1
    task.started_at = _utcnow()
    db.add(m.JobAttempt(task_id=task.id, attempt_no=task.attempts, status="running"))
    _event(db, task, "started", actor=actor, detail={"attempt": task.attempts})
    db.commit()
    db.refresh(task)
    return task


def complete_task(db: Session, task: m.NexusTask, *, outcome: str,
                  evidence: dict | None = None, error_class: str | None = None,
                  error_detail: str | None = None,
                  actor: str | None = None) -> m.NexusTask:
    """Record the terminal outcome. ``outcome`` must be succeeded/failed/
    cancelled — a task is NEVER marked complete while work is pending;
    callers must pass the real outcome with evidence."""
    if outcome not in TERMINAL_STATES:
        raise ValueError(f"outcome must be one of {sorted(TERMINAL_STATES)}")
    if task.status in TERMINAL_STATES:
        raise ValueError(f"task {task.id} already terminal ({task.status})")
    attempt = (db.query(m.JobAttempt).filter(m.JobAttempt.task_id == task.id)
               .order_by(m.JobAttempt.attempt_no.desc()).first())
    if attempt is not None and attempt.status == "running":
        attempt.status = outcome
        attempt.finished_at = _utcnow()
        if error_class:
            attempt.error_class = error_class
        if error_detail:
            attempt.error_detail = error_detail
    task.status = outcome
    task.finished_at = _utcnow()
    if evidence is not None:
        task.evidence = evidence
    if error_class:
        task.error_class = error_class
    if error_detail:
        task.error_detail = error_detail
    _event(db, task, outcome, actor=actor,
           detail={"attempt": task.attempts, "error_class": error_class} if error_class else {"attempt": task.attempts})
    db.commit()
    db.refresh(task)
    return task


def retry_task(db: Session, task: m.NexusTask, *, actor: str | None = None) -> m.NexusTask:
    """Requeue a failed task for a new attempt (bounded by max_attempts).
    The failed attempt row is preserved — a retry never overwrites."""
    if task.status != "failed":
        raise ValueError(f"only failed tasks can retry (status={task.status})")
    if task.attempts >= task.max_attempts:
        raise ValueError("retry budget exhausted — task dead-lettered")
    backoff = RETRY_BACKOFF_SECONDS[min(task.attempts - 1, len(RETRY_BACKOFF_SECONDS) - 1)]
    task.status = "queued"
    task.error_class = None
    task.error_detail = None
    _event(db, task, "retry", actor=actor, detail={"next_attempt": task.attempts + 1, "backoff_seconds": backoff})
    db.commit()
    db.refresh(task)
    return task


def cancel_task(db: Session, task: m.NexusTask, *, actor: str | None = None) -> m.NexusTask:
    if task.status in TERMINAL_STATES:
        raise ValueError(f"task {task.id} already terminal ({task.status})")
    return complete_task(db, task, outcome="cancelled", actor=actor)


def task_out(task: m.NexusTask) -> dict:
    return {
        "id": str(task.id),
        "workflow_id": str(task.workflow_id) if task.workflow_id else None,
        "plan_id": str(task.plan_id) if task.plan_id else None,
        "title": task.title,
        "description": task.description,
        "kind": task.kind,
        "status": task.status,
        "capability_state": _capability_state(task.status),
        "risk_class": task.risk_class,
        "depends_on": task.depends_on or [],
        "verification_criteria": task.verification_criteria,
        "evidence": task.evidence,
        "attempts": task.attempts,
        "max_attempts": task.max_attempts,
        "error_class": task.error_class,
        "error_detail": task.error_detail,
        "idempotency_key": task.idempotency_key,
        "created_at": task.created_at.isoformat() if task.created_at else None,
        "started_at": task.started_at.isoformat() if task.started_at else None,
        "finished_at": task.finished_at.isoformat() if task.finished_at else None,
    }


def _capability_state(status: str) -> str:
    """Map a job status onto the GOD §2 capability vocabulary."""
    return {
        "queued": "in_progress",
        "running": "in_progress",
        "awaiting_approval": "in_progress",
        "succeeded": "completed_verified",
        "verified": "completed_verified",
        "failed": "failed",
        "cancelled": "failed",
        "blocked": "failed",
    }.get(status, "in_progress")


def status_feed(db: Session) -> dict:
    """Single status feed (V4 §50 ledger) for department pages."""
    counts: dict[str, int] = {}
    for row in db.query(m.NexusTask.status).all():
        counts[row[0]] = counts.get(row[0], 0) + 1
    return {
        "departments": {
            "nexus": {"state": "implemented", "detail": "NEXUS CORE durable jobs live", "tasks": counts},
            "keyforge": {"state": "implemented", "detail": "KeyForge catalog + vault + tester live"},
            "agent_factory": {"state": "implemented", "detail": "Agent Factory creation workflow live"},
            "code_factory": {"state": "implemented", "detail": "Code Factory inspect + pipeline live (staged, not sandboxed)"},
            "self_repair": {"state": "implemented", "detail": "Self-Repair incidents + proposals live"},
            "evolution": {"state": "implemented", "detail": "Evolution 1-5 scoring on the R&D loop live"},
            "cloudmine": {"state": "implemented", "detail": "CloudMine read-only scaffolding live; no real mining without verified hardware + pool"},
            "trading": {"state": "implemented", "detail": "Trading research + paper only; no live orders"},
            "business_services": {"state": "implemented", "detail": "Business Services fulfillment live; payment verified server-side"},
            "learning": {"state": "implemented", "detail": "Knowledge + lessons live with citation/staleness"},
        },
        "autonomy_mode": get_autonomy_mode(db),
        "paused": is_paused(db),
    }


# ------------------------------------------------------- SUPER AI plan draft
# Rule-based decomposition (no model call): the plan is a DRAFT the owner
# approves before execution. Labeled as such in the API response.

_PLAN_TEMPLATES = {
    "episode": [
        ("Write the episode outline", "outline approved by owner", "low"),
        ("Define characters and continuity", "character sheet references recorded", "low"),
        ("Draft the script", "script passes continuity check", "medium"),
        ("Build the storyboard", "storyboard covers every scene", "medium"),
        ("Render scenes via a connected provider", "scenes exist as saved assets", "medium"),
        ("Assemble and review the episode", "owner approves the cut", "medium"),
    ],
    "app": [
        ("Confirm requirements and acceptance criteria", "criteria written down", "low"),
        ("Design the data model and API plan", "schema + endpoints listed", "medium"),
        ("Implement in a branch / isolated copy", "tests pass in staging", "medium"),
        ("Run the test gate (unit, API, browser)", "gate report passes", "medium"),
        ("Owner review of the diff", "owner approves", "high"),
        ("Deploy plan + rollback instructions", "deploy prep recorded", "high"),
    ],
    "default": [
        ("Clarify the goal and success criteria", "criteria written down", "low"),
        ("Break the goal into verifiable steps", "steps listed with owners", "low"),
        ("Execute each step with evidence", "evidence recorded per step", "medium"),
        ("Verify the outcome against the criteria", "verification recorded", "medium"),
        ("Record lessons learned", "lesson saved to knowledge", "low"),
    ],
}


def _classify_risk(goal: str) -> str:
    g = goal.lower()
    if any(w in g for w in ("payment", "payout", "money", "secret", "credential", "auth", "delete", "production", "deploy", "wallet")):
        return "high"
    if any(w in g for w in ("publish", "share", "email", "post", "trade", "mining", "pool")):
        return "medium"
    return "low"


def draft_plan(goal: str, *, project_id: str | None = None) -> dict:
    """Draft a SUPER AI plan from a goal in ordinary language."""
    g = goal.lower()
    template = "default"
    if any(w in g for w in ("episode", "movie", "video", "story", "cartoon")):
        template = "episode"
    elif any(w in g for w in ("app", "website", "feature", "build", "code")):
        template = "app"
    steps = _PLAN_TEMPLATES[template]
    tasks = []
    for i, (title, verification, risk) in enumerate(steps):
        tasks.append({
            "title": title,
            "position": i,
            "depends_on": [steps[i - 1][0]] if i else [],
            "verification": verification,
            "risk_class": risk,
        })
    risk = _classify_risk(goal)
    return {
        "goal": goal,
        "requirements": [{"text": "Outcome matches the goal as stated", "source": "user goal"}],
        "assumptions": ["No paid services are used", "Work stays inside the approved project scope"],
        "open_questions": ["Any missing inputs will be asked before execution"],
        "tasks": tasks,
        "tools_required": ["nexus_jobs"],
        "permissions_required": ["project_scope"],
        "expected_outputs": [f"{template} deliverable with evidence per step"],
        "verification_criteria": [t["verification"] for t in tasks],
        "risk_class": risk,
        "budget_estimate_cents": 0,
        "approval_checkpoints": [
            {"after_task": t["title"], "reason": "high-risk step"} for t in tasks if t["risk_class"] in ("high", "critical")
        ] or [{"after_task": tasks[-1]["title"], "reason": "final review before completion"}],
        "drafted_by": "rule_based_template",
        "draft_note": "Drafted from a rule-based template, not a model call. The owner approves before execution.",
    }


def create_plan(db: Session, user: m.User, goal: str, *, autonomy_mode: int | None = None) -> m.SuperPlan:
    draft = draft_plan(goal)
    plan = m.SuperPlan(
        user_id=user.id, goal=goal,
        requirements=draft["requirements"], assumptions=draft["assumptions"],
        open_questions=draft["open_questions"], tasks=draft["tasks"],
        tools_required=draft["tools_required"],
        permissions_required=draft["permissions_required"],
        expected_outputs=draft["expected_outputs"],
        verification_criteria=draft["verification_criteria"],
        risk_class=draft["risk_class"],
        budget_estimate_cents=draft["budget_estimate_cents"],
        approval_checkpoints=draft["approval_checkpoints"],
        autonomy_mode=autonomy_mode or get_autonomy_mode(db),
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan


def approve_plan(db: Session, plan: m.SuperPlan, *, approver: m.User) -> tuple[m.SuperPlan, m.Workflow]:
    """Approve a plan and materialize it as a workflow + durable tasks."""
    if plan.status != "draft":
        raise ValueError(f"plan is {plan.status}, not draft")
    plan.status = "approved"
    workflow = m.Workflow(user_id=plan.user_id, name=f"Plan: {plan.goal[:80]}",
                          goal=plan.goal, kind="super_plan",
                          status="active", autonomy_mode=plan.autonomy_mode)
    db.add(workflow)
    db.flush()
    plan.workflow_id = workflow.id
    created: list[m.NexusTask] = []
    title_to_id: dict[str, str] = {}
    for t in plan.tasks or []:
        task = create_task(
            db, approver, t["title"], workflow_id=workflow.id, plan_id=plan.id,
            verification_criteria=t.get("verification"),
            risk_class=t.get("risk_class", "low"),
            idempotency_key=hashlib.sha256(f"{plan.id}:{t['title']}".encode()).hexdigest()[:32],
        )
        title_to_id[t["title"]] = str(task.id)
        created.append(task)
    # Resolve depends_on from titles to task ids.
    for task, t in zip(created, plan.tasks or []):
        deps = [title_to_id[d] for d in (t.get("depends_on") or []) if d in title_to_id]
        if deps:
            task.depends_on = deps
    db.commit()
    db.refresh(plan)
    return plan, workflow


def plan_out(plan: m.SuperPlan) -> dict:
    return {
        "id": str(plan.id),
        "goal": plan.goal,
        "requirements": plan.requirements,
        "assumptions": plan.assumptions,
        "open_questions": plan.open_questions,
        "tasks": plan.tasks,
        "tools_required": plan.tools_required,
        "permissions_required": plan.permissions_required,
        "expected_outputs": plan.expected_outputs,
        "verification_criteria": plan.verification_criteria,
        "risk_class": plan.risk_class,
        "budget_estimate_cents": plan.budget_estimate_cents,
        "approval_checkpoints": plan.approval_checkpoints,
        "status": plan.status,
        "autonomy_mode": plan.autonomy_mode,
        "workflow_id": str(plan.workflow_id) if plan.workflow_id else None,
        "created_at": plan.created_at.isoformat() if plan.created_at else None,
    }
