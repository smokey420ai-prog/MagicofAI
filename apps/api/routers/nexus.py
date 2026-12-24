"""NEXUS CORE router — durable jobs, SUPER AI plans, autonomy modes
(GOD §§4, 14; V4 §§34-35). All routes under /v1.

- POST /v1/nexus/jobs — create a durable job (idempotent)
- GET /v1/nexus/jobs[/{id}] — list / one job (user-scoped; owner sees all)
- POST /v1/nexus/jobs/{id}/start|complete|cancel|retry
- GET /v1/nexus/jobs/{id}/events — the job's event trail
- POST /v1/nexus/plans — draft a SUPER AI plan from a goal
- GET /v1/nexus/plans/{id} — one plan
- POST /v1/nexus/plans/{id}/approve — approve + materialize jobs
- GET/POST /v1/nexus/autonomy — autonomy mode 1-5 (owner-only)
- POST /v1/nexus/pause-all — global pause (owner-only)
- GET /v1/nexus/status — the single §50 status feed
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import credits, nexus
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user, require_owner
from core.tracing import idempotency_key_from

router = APIRouter(prefix="/v1/nexus", tags=["nexus"])


class JobIn(BaseModel):
    title: str = Field(min_length=1)
    description: str | None = None
    kind: str = "general"
    workflow_id: str | None = None
    plan_id: str | None = None
    depends_on: list[str] = []
    verification_criteria: str | None = None
    risk_class: str = "low"
    max_attempts: int = 3
    timeout_seconds: int = 600
    idempotency_key: str | None = None


class CompleteIn(BaseModel):
    outcome: str  # succeeded | failed | cancelled
    evidence: dict | None = None
    error_class: str | None = None
    error_detail: str | None = None


class PlanIn(BaseModel):
    goal: str = Field(min_length=1)
    autonomy_mode: int | None = None


class AutonomyIn(BaseModel):
    mode: int = Field(ge=1, le=5)


class PauseIn(BaseModel):
    paused: bool
    reason: str | None = None


def _job_or_404(db: Session, user: m.User, job_id: str) -> m.NexusTask:
    try:
        jid = as_uuid(job_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Job not found")
    q = db.query(m.NexusTask).filter(m.NexusTask.id == jid)
    if user.role != "owner":
        q = q.filter(m.NexusTask.user_id == user.id)
    job = q.first()
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.post("/jobs", status_code=201)
def create_job(payload: JobIn, request: Request, user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    if payload.risk_class not in nexus.RISK_CLASSES:
        raise HTTPException(status_code=422, detail=f"unknown risk class {payload.risk_class!r}")
    mode = nexus.get_autonomy_mode(db)
    if nexus.risk_needs_explicit_approval(payload.risk_class, mode):
        raise HTTPException(status_code=422, detail=(
            f"risk class {payload.risk_class} needs explicit approval at autonomy mode {mode} — "
            "create a plan and approve it first"))
    _idem = idempotency_key_from(request, payload.idempotency_key)
    _existing = None
    if _idem:
        _existing = db.query(m.NexusTask).filter(
            m.NexusTask.user_id == user.id,
            m.NexusTask.idempotency_key == _idem).first()
    if _existing is None:
        credits.precheck(db, user, "nexus_job_create")
    try:
        job = nexus.create_task(
            db, user, payload.title,
            workflow_id=as_uuid(payload.workflow_id) if payload.workflow_id else None,
            plan_id=as_uuid(payload.plan_id) if payload.plan_id else None,
            description=payload.description, kind=payload.kind,
            idempotency_key=_idem,
            depends_on=payload.depends_on,
            verification_criteria=payload.verification_criteria,
            risk_class=payload.risk_class, max_attempts=payload.max_attempts,
            timeout_seconds=payload.timeout_seconds)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    if _existing is None:
        credits.spend(db, user, "nexus_job_create")  # replay never double-charges
    return nexus.task_out(job)


@router.get("/jobs")
def list_jobs(user: m.User = Depends(get_current_user), db: Session = Depends(get_db),
              status: str | None = Query(None), limit: int = Query(50, ge=1, le=200)):
    q = db.query(m.NexusTask).order_by(m.NexusTask.created_at.desc())
    if user.role != "owner":
        q = q.filter(m.NexusTask.user_id == user.id)
    if status:
        q = q.filter(m.NexusTask.status == status)
    return [nexus.task_out(t) for t in q.limit(limit).all()]


@router.get("/jobs/{job_id}")
def get_job(job_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return nexus.task_out(_job_or_404(db, user, job_id))


@router.get("/jobs/{job_id}/events")
def job_events(job_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = _job_or_404(db, user, job_id)
    events = (db.query(m.TaskEvent).filter(m.TaskEvent.task_id == job.id)
              .order_by(m.TaskEvent.created_at).all())
    return [{"id": str(e.id), "event_type": e.event_type, "actor": e.actor,
             "detail": e.detail, "created_at": e.created_at.isoformat() if e.created_at else None}
            for e in events]


@router.post("/jobs/{job_id}/start")
def start_job(job_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = _job_or_404(db, user, job_id)
    credits.precheck(db, user, "nexus_job_run")
    try:
        job = nexus.start_task(db, job, actor=str(user.id))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    credits.spend(db, user, "nexus_job_run")
    return nexus.task_out(job)


@router.post("/jobs/{job_id}/complete")
def complete_job(job_id: str, payload: CompleteIn, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    job = _job_or_404(db, user, job_id)
    try:
        job = nexus.complete_task(db, job, outcome=payload.outcome,
                                  evidence=payload.evidence,
                                  error_class=payload.error_class,
                                  error_detail=payload.error_detail,
                                  actor=str(user.id))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return nexus.task_out(job)


@router.post("/jobs/{job_id}/cancel")
def cancel_job(job_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = _job_or_404(db, user, job_id)
    try:
        job = nexus.cancel_task(db, job, actor=str(user.id))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return nexus.task_out(job)


@router.post("/jobs/{job_id}/retry")
def retry_job(job_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = _job_or_404(db, user, job_id)
    credits.precheck(db, user, "nexus_job_run")
    try:
        job = nexus.retry_task(db, job, actor=str(user.id))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    credits.spend(db, user, "nexus_job_run")
    return nexus.task_out(job)


# ---------------------------------------------------------------------- plans
@router.post("/plans", status_code=201)
def create_plan(payload: PlanIn, user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    credits.precheck(db, user, "workflow_plan")
    plan = nexus.create_plan(db, user, payload.goal, autonomy_mode=payload.autonomy_mode)
    credits.spend(db, user, "workflow_plan")
    return nexus.plan_out(plan)


@router.get("/plans/{plan_id}")
def get_plan(plan_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        pid = as_uuid(plan_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Plan not found")
    q = db.query(m.SuperPlan).filter(m.SuperPlan.id == pid)
    if user.role != "owner":
        q = q.filter(m.SuperPlan.user_id == user.id)
    plan = q.first()
    if plan is None:
        raise HTTPException(status_code=404, detail="Plan not found")
    return nexus.plan_out(plan)


@router.post("/plans/{plan_id}/approve")
def approve_plan(plan_id: str, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    try:
        pid = as_uuid(plan_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Plan not found")
    q = db.query(m.SuperPlan).filter(m.SuperPlan.id == pid)
    if user.role != "owner":
        q = q.filter(m.SuperPlan.user_id == user.id)
    plan = q.first()
    if plan is None:
        raise HTTPException(status_code=404, detail="Plan not found")
    try:
        plan, workflow = nexus.approve_plan(db, plan, approver=user)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {**nexus.plan_out(plan), "workflow_id": str(workflow.id)}


# ------------------------------------------------- autonomy / pause / status
@router.get("/autonomy")
def get_autonomy(user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    mode = nexus.get_autonomy_mode(db)
    return {"mode": mode, "name": nexus.AUTONOMY_MODES[mode],
            "paused": nexus.is_paused(db),
            "modes": nexus.AUTONOMY_MODES}


@router.post("/autonomy")
def set_autonomy(payload: AutonomyIn, _owner: m.User = Depends(require_owner),
                 db: Session = Depends(get_db)):
    mode = nexus.set_autonomy_mode(db, payload.mode)
    return {"mode": mode, "name": nexus.AUTONOMY_MODES[mode]}


@router.post("/pause-all")
def pause_all(payload: PauseIn, owner: m.User = Depends(require_owner),
              db: Session = Depends(get_db)):
    paused = nexus.set_paused(db, payload.paused, reason=payload.reason)
    db.add(m.AuditLog(user_id=owner.id, action="nexus.pause_all",
                      resource_type="system", resource_id="god",
                      details={"paused": paused, "reason": payload.reason}, status="success"))
    db.commit()
    return {"paused": paused}


@router.get("/status")
def status(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return nexus.status_feed(db)
