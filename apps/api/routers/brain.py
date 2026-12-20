"""Brain Core router — ``/v1/brain/*`` (owner-only).

The Brain Core panel's API. Every route requires the owner role
(server-side, ``require_owner``) — the Brain Core and its engines/cores
are owner tools, same rule as /rd/* and /agents/*. The assistant chat
stays open to all users and uses the brain internally without exposing
internals.

Contract (the web worker builds against this — keep it exact):
- POST   /v1/brain/tasks                      -> 201 {id, kind, engine, status, plan_id, nexus_job_id, verification}
- GET    /v1/brain/tasks                      -> {tasks: [...]}
- GET    /v1/brain/tasks/{id}                 -> full task incl. plan, jobs, engine_runs, core_runs, report + per-kind sections
- GET    /v1/brain/engines                    -> {engines: [...]}
- GET    /v1/brain/cores                      -> {cores: [...]} (50 cores, ids 5-54)
- GET    /v1/brain/overview                   -> {brain, engines, cores} (all 54 numbered 1-54)
- GET    /v1/brain/motherboard                -> {plugged_in: 56, live, cores, providers, missing_keys, technologies, substrate}
- POST   /v1/brain/tasks/{id}/approve         -> {id, status}
- POST   /v1/brain/tasks/{id}/cancel          -> {id, status}
- POST   /v1/brain/engines/{engine}/build     -> same 201 shape as POST /v1/brain/tasks
- POST   /v1/brain/cycle/run                  -> {cycle_id, status, started_at}
- GET    /v1/brain/cycle                      -> {enabled, interval_hours: 2, last_run, next_run_at, runs}
- GET    /v1/brain/cycle/app-upgrade          -> {enabled, interval_hours: 24, last_run, next_run_at, runs}
- POST   /v1/brain/cycle/app-upgrade/run      -> {cycle_id, status, started_at}
- GET    /v1/brain/cycles                     -> {cycles: [{id: "core_update", interval_hours: 2, ...}, {id: "app_upgrade", interval_hours: 24, ...}]}
- GET    /v1/brain/research-stream            -> {entries: [{id, title, technology, source, source_url, found_at, summary, status, free_tier?}]}
- POST   /v1/brain/research-stream/run        -> {run_id, status, started_at} (on-demand "research now")
- GET    /v1/brain/research-stream/runs       -> {runs: [{run_id, started_at, finished_at, entries_found, status}]}
  (stream = scheduled research feed: one pass per 2-hour cycle + on-demand, NOT a second-by-second feed of the internet)
- GET    /v1/brain/paperwork/settings         -> {auto_sign: bool}
- POST   /v1/brain/paperwork/settings         -> {auto_sign: bool}
- POST   /v1/brain/withdrawals                -> {id, status: "queued"} (owner-only; queued until approved + credentials)
- GET    /v1/brain/withdrawals                -> {withdrawals: [...]} (audit log)
- GET    /v1/brain/withdrawals/debit-card     -> Stripe mode, Stripe balance, debit cards on file (last 4 only), blockers
- POST   /v1/brain/withdrawals/{id}/approve   -> debit card: executes a real Stripe Instant Payout on approval; Stripe business account: records approval against daily settlement. Blocked attempts can be retried.
- POST   /v1/brain/withdrawals/{id}/refresh   -> re-fetch the Stripe payout and sync submitted → paid / failed
"""
from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m
from core import brain, brain_cycle, brain_paperwork, brain_research_stream, brain_withdrawal, motherboard, nexus
from core.deps import SessionLocal, get_db
from core.ids import as_uuid
from core.security import require_owner
from core.tracing import idempotency_key_from

router = APIRouter(prefix="/v1/brain", tags=["brain"])


class TaskCreate(BaseModel):
    prompt: str
    kind: str | None = None
    engine: str | None = None
    scope: str = "project"
    project_id: str | None = None
    idempotency_key: str | None = None


class EngineBuild(BaseModel):
    prompt: str
    scope: str = "project"


class CycleRun(BaseModel):
    dry_run: bool = False


class PaperworkSettings(BaseModel):
    auto_sign: bool


class WithdrawalCreate(BaseModel):
    amount_cents: int = Field(gt=0)
    destination_type: str = Field(pattern="^(stripe_business|debit_card)$")


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _uuid_or_404(raw: str):
    try:
        return as_uuid(raw)
    except ValueError:
        raise HTTPException(status_code=404, detail="Brain task not found")


def _task_or_404(db: Session, owner: m.User, task_id: str) -> m.BrainTask:
    task = db.get(m.BrainTask, _uuid_or_404(task_id))
    if task is None or task.user_id != owner.id:
        raise HTTPException(status_code=404, detail="Brain task not found")
    return task


def _run_task_in_background(task_id, user_id):
    db = SessionLocal()
    try:
        user = db.get(m.User, user_id)
        if user is not None:
            brain.run_brain_task(db, user, task_id)
    finally:
        db.close()


def _run_cycle_in_background(cycle_id, user_id, dry_run: bool):
    db = SessionLocal()
    try:
        user = db.get(m.User, user_id)
        if user is not None:
            brain_cycle.execute_cycle_row(db, user, cycle_id, dry_run=dry_run)
    finally:
        db.close()


def _run_app_upgrade_in_background(cycle_id, user_id, dry_run: bool):
    db = SessionLocal()
    try:
        user = db.get(m.User, user_id)
        if user is not None:
            brain_cycle.execute_app_upgrade_cycle_row(db, user, cycle_id, dry_run=dry_run)
    finally:
        db.close()


@router.post("/tasks", status_code=201)
def create_task(payload: TaskCreate, request: Request, background: BackgroundTasks,
                owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    if payload.scope not in ("app", "project"):
        raise HTTPException(status_code=422, detail="scope must be app | project")
    if payload.engine and payload.engine not in ("auto", "template", "multiagent", "tdd_repair"):
        raise HTTPException(status_code=422, detail="engine must be auto | template | multiagent | tdd_repair")
    if payload.kind and payload.kind not in m.BRAIN_KINDS:
        raise HTTPException(status_code=422, detail=f"kind must be one of {list(m.BRAIN_KINDS)}")
    key = idempotency_key_from(request, payload.idempotency_key)
    task = brain.create_brain_task(db, owner, prompt=payload.prompt, kind=payload.kind,
                                   engine=payload.engine, scope=payload.scope,
                                   project_id=payload.project_id, idempotency_key=key)
    if task.status == "queued":
        background.add_task(_run_task_in_background, task.id, owner.id)
    return brain.task_out(task)


@router.get("/tasks")
def list_tasks(owner: m.User = Depends(require_owner), db: Session = Depends(get_db),
               limit: int = Query(50, ge=1, le=200)):
    tasks = (db.query(m.BrainTask).filter(m.BrainTask.user_id == owner.id)
             .order_by(m.BrainTask.created_at.desc()).limit(limit).all())
    return {"tasks": [brain.task_out(t) for t in tasks]}


@router.get("/engines")
def list_engines(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return {"engines": brain.engines_status(db)}


@router.get("/cores")
def list_cores(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return {"cores": brain.core_status(db)}


@router.get("/overview")
def get_overview(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return brain.overview(db)


@router.get("/motherboard")
def get_motherboard(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return motherboard.status(db)


@router.get("/cycle")
def get_cycle(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return brain_cycle.cycle_status(db)


@router.post("/cycle/run", status_code=201)
def run_cycle(payload: CycleRun, background: BackgroundTasks,
              owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    if payload.dry_run:
        # Dry runs are fast (detect + draft only) — run synchronously.
        result = brain_cycle.run_cycle(db, owner, dry_run=True)
        return {"cycle_id": result["cycle_id"], "status": result["status"],
                "started_at": result["started_at"]}
    cycle = m.BrainCycle(kind="self_update", status="running", dry_run=False, findings={}, proposals=[], applied=[], queued=[])
    db.add(cycle)
    db.commit()
    db.refresh(cycle)
    background.add_task(_run_cycle_in_background, cycle.id, owner.id, False)
    return {"cycle_id": str(cycle.id), "status": "running",
            "started_at": cycle.started_at.isoformat()}


@router.get("/cycles")
def get_cycles(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return brain_cycle.cycles_status(db)


@router.get("/cycle/app-upgrade")
def get_app_upgrade_cycle(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return brain_cycle.app_upgrade_status(db)


@router.post("/cycle/app-upgrade/run", status_code=201)
def run_app_upgrade_cycle(payload: CycleRun, background: BackgroundTasks,
                            owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    if payload.dry_run:
        result = brain_cycle.run_app_upgrade_cycle(db, owner, dry_run=True)
        return {"cycle_id": result["cycle_id"], "status": result["status"],
                "started_at": result["started_at"]}
    cycle = m.BrainCycle(kind="app_upgrade", status="running", dry_run=False, findings={}, proposals=[], applied=[], queued=[])
    db.add(cycle)
    db.commit()
    db.refresh(cycle)
    background.add_task(_run_app_upgrade_in_background, cycle.id, owner.id, False)
    return {"cycle_id": str(cycle.id), "status": "running",
            "started_at": cycle.started_at.isoformat()}


@router.get("/research-stream")
def get_research_stream(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    # Scheduled research feed (2-hour cycle + on-demand), NOT a
    # second-by-second feed of the whole internet.
    return {"entries": brain_research_stream.list_entries(db)}


@router.post("/research-stream/run", status_code=201)
def run_research_stream(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    result = brain_research_stream.run_stream(db, owner, origin="manual")
    return {"run_id": result["run_id"], "status": result["status"],
            "started_at": result["started_at"]}


@router.get("/research-stream/runs")
def get_research_stream_runs(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return {"runs": brain_research_stream.list_runs(db)}


@router.get("/paperwork/settings")
def get_paperwork_settings(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return {"auto_sign": brain_paperwork.get_auto_sign(db)}


@router.post("/paperwork/settings")
def set_paperwork_settings(payload: PaperworkSettings,
                           owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    return {"auto_sign": brain_paperwork.set_auto_sign(db, payload.auto_sign)}


@router.get("/withdrawals/debit-card")
def debit_card_status(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Debit-card withdrawal readiness: Stripe mode, Stripe balance
    (available + instant-available), debit cards on file (brand + last
    4 only), and the honest blockers when setup is incomplete. No money
    moves here."""
    return brain_withdrawal.debit_card_status(db, owner)


@router.post("/withdrawals", status_code=201)
def create_withdrawal(payload: WithdrawalCreate,
                      owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Create a withdrawal request. QUEUED only — no money moves. The
    withdrawal button exists ONLY on the owner's account, and each
    withdrawal needs the owner's explicit approval for THAT withdrawal."""
    try:
        return brain_withdrawal.request_withdrawal(
            db, owner, payload.amount_cents, payload.destination_type)
    except Exception as exc:  # noqa: BLE001 - e.g. insufficient available funds
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/withdrawals")
def list_withdrawals(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Full audit log of the owner's withdrawal requests."""
    return {"withdrawals": brain_withdrawal.list_withdrawals(db, owner)}


class ApproveWithdrawalIn(BaseModel):
    passkey: str | None = None


@router.post("/withdrawals/{withdrawal_id}/approve")
def approve_withdrawal(withdrawal_id: str, payload: ApproveWithdrawalIn | None = None,
                       owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Approve a specific withdrawal. Executes ONLY if payout credentials
    exist; otherwise the request stays QUEUED with reason
    ``no_payout_credentials``. For a debit card, approval EXECUTES a
    real Stripe Instant Payout to the owner's eligible debit card —
    the returned status is the execution outcome (submitted / paid /
    failed, or still approved with a blocker reason). Approving again
    after a blocked attempt retries the execution; a payout that
    already submitted is never created twice."""
    # Passkey gate (Dec 19, 2026): owner session + explicit approve +
    # passkey. Wrong/missing passkey = no approval, no money moves.
    from core.passkey import require_passkey
    require_passkey(db, owner, payload.passkey if payload else None)
    try:
        payout_id = as_uuid(withdrawal_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Withdrawal request not found")
    try:
        return brain_withdrawal.approve_withdrawal(db, owner, payout_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Withdrawal request not found")


@router.post("/withdrawals/{withdrawal_id}/refresh")
def refresh_withdrawal(withdrawal_id: str,
                       owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    """Re-fetch a submitted payout from Stripe and sync the local
    lifecycle (submitted → paid / failed). Safe to call repeatedly."""
    try:
        payout_id = as_uuid(withdrawal_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Withdrawal request not found")
    try:
        return brain_withdrawal.refresh_withdrawal(db, owner, payout_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Withdrawal request not found")


@router.get("/tasks/{task_id}")
def get_task(task_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    task = _task_or_404(db, owner, task_id)
    return brain.task_detail_out(db, task)


@router.post("/tasks/{task_id}/approve")
def approve_task(task_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    task = _task_or_404(db, owner, task_id)
    if task.status not in ("awaiting_approval", "queued", "running"):
        raise HTTPException(status_code=422, detail=f"task is {task.status}; only queued/running/awaiting_approval tasks can be approved")
    task.approved_at = _utcnow()
    task.approved_by = owner.email
    task.status = "succeeded"
    db.commit()
    db.refresh(task)
    return {"id": str(task.id), "status": task.status,
            "note": "Brain task approved. Any staged Code Factory proposal still needs its own decision at PATCH /owner/approvals/{id}."}


@router.post("/tasks/{task_id}/cancel")
def cancel_task(task_id: str, owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    task = _task_or_404(db, owner, task_id)
    if task.status not in ("queued", "running", "awaiting_approval"):
        raise HTTPException(status_code=422, detail=f"task is {task.status}; only queued/running/awaiting_approval tasks can be cancelled")
    task.status = "cancelled"
    db.commit()
    if task.nexus_job_id:
        job = db.get(m.NexusTask, task.nexus_job_id)
        if job is not None:
            try:
                nexus.cancel_task(db, job, actor="brain")
            except Exception:
                pass
    db.refresh(task)
    return {"id": str(task.id), "status": task.status}


@router.post("/engines/{engine}/build", status_code=201)
def build_with_engine(engine: str, payload: EngineBuild, request: Request,
                      background: BackgroundTasks,
                      owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    if engine not in ("template", "multiagent", "tdd_repair"):
        raise HTTPException(status_code=422, detail="engine must be template | multiagent | tdd_repair")
    if payload.scope not in ("app", "project"):
        raise HTTPException(status_code=422, detail="scope must be app | project")
    key = idempotency_key_from(request, None)
    task = brain.create_brain_task(db, owner, prompt=payload.prompt, kind="code",
                                   engine=engine, scope=payload.scope, idempotency_key=key)
    if task.status == "queued":
        background.add_task(_run_task_in_background, task.id, owner.id)
    return brain.task_out(task)
