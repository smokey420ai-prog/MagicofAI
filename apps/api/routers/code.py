"""Code Factory router (GOD §6; V4 §15.1). Owner-only.

- POST /v1/code/inspect — read-only repo map (never writes)
- POST /v1/code/tasks — create a 16-step pipeline task
- GET /v1/code/tasks[/{id}] — list / one task
- POST /v1/code/tasks/{id}/advance — advance one pipeline step
  (test steps run the R&D test gate on a temp copy — staged, not
  sandboxed; deploy prep never deploys without owner approval)
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import code_factory as cf
from core.deps import get_db
from core.ids import as_uuid
from core.security import require_owner

router = APIRouter(prefix="/v1/code", tags=["code-factory"])


class TaskIn(BaseModel):
    title: str = Field(min_length=1)
    description: str | None = None
    repo: str = "ai-creator-of-life-app"
    branch: str = "god-code-factory"


class AdvanceIn(BaseModel):
    step: str = Field(min_length=1)
    files: list[dict] = []


def _task_or_404(db: Session, task_id: str) -> m.CodingTask:
    try:
        tid = as_uuid(task_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Coding task not found")
    task = db.get(m.CodingTask, tid)
    if task is None:
        raise HTTPException(status_code=404, detail="Coding task not found")
    return task


@router.post("/inspect")
def inspect(owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    report = cf.inspect_repo()
    report["baseline"]["test_runs"] = db.query(m.TestRun).count()
    report["baseline"]["builds"] = db.query(m.Build).count()
    report["baseline"]["deployments"] = db.query(m.Deployment).count()
    return report


@router.post("/tasks", status_code=201)
def create_task(payload: TaskIn, owner: m.User = Depends(require_owner),
                db: Session = Depends(get_db)):
    task = cf.create_pipeline_task(db, owner, title=payload.title,
                                   description=payload.description,
                                   repo=payload.repo, branch=payload.branch)
    return cf.task_out(task)


@router.get("/tasks")
def list_tasks(_owner: m.User = Depends(require_owner), db: Session = Depends(get_db),
               limit: int = Query(50, ge=1, le=200)):
    tasks = db.query(m.CodingTask).order_by(m.CodingTask.created_at.desc()).limit(limit).all()
    return [cf.task_out(t) for t in tasks]


@router.get("/tasks/{task_id}")
def get_task(task_id: str, _owner: m.User = Depends(require_owner),
             db: Session = Depends(get_db)):
    return cf.task_out(_task_or_404(db, task_id))


@router.post("/tasks/{task_id}/advance")
def advance_task(task_id: str, payload: AdvanceIn, owner: m.User = Depends(require_owner),
                 db: Session = Depends(get_db)):
    task = _task_or_404(db, task_id)
    try:
        return cf.advance_pipeline(db, owner, task, step=payload.step, files=payload.files)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
