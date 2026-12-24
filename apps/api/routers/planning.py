"""Planning & organization router.

- POST /planning/plans — create a plan from a goal (template decomposition)
- GET /planning/plans — list plans with progress
- GET /planning/plans/{id} — one plan with tasks
- PATCH /planning/plans/{id} — rename / status / deadline
- DELETE /planning/plans/{id}
- PATCH /planning/tasks/{id} — change task status / notes
- GET /planning/reminders — tasks due soon or overdue
- GET /planning/templates — available decomposition templates

Starter: up to 3 active plans (planning_basic). Creator/owner/trial:
unlimited (planning_full). Completing a plan fires the
``plan_completed`` automation rules.
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import credits, planning, plans, rules
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user

router = APIRouter(prefix="/planning", tags=["planning"])


class PlanIn(BaseModel):
    title: str = Field(min_length=1)
    goal: str | None = None
    studio: str = "general"
    deadline: dt.datetime | None = None
    project_id: str | None = None


class PlanPatch(BaseModel):
    title: str | None = None
    status: str | None = None
    deadline: dt.datetime | None = None


class TaskPatch(BaseModel):
    status: str | None = None
    notes: str | None = None
    title: str | None = None


def _plan_or_404(db: Session, user: m.User, plan_id: str) -> m.Plan:
    try:
        pid = as_uuid(plan_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Plan not found")
    plan = db.query(m.Plan).filter(m.Plan.id == pid, m.Plan.user_id == user.id).first()
    if plan is None:
        raise HTTPException(status_code=404, detail="Plan not found")
    return plan


def _check_plan_cap(db: Session, user: m.User) -> None:
    if plans.has_feature(db, user, "planning_full"):
        return
    plans.require_feature(db, user, "planning_basic")
    cap = plans.limits_for_tier(plans.get_user_tier(db, user)).get("plans_limit")
    if cap is not None and planning.active_plan_count(db, user) >= cap:
        raise HTTPException(
            status_code=403,
            detail=f"Starter allows {cap} active plans — upgrade to Creator ($10/mo) for unlimited plans.",
        )


@router.get("/templates")
def templates(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "planning_basic")
    return {
        studio: [{"stage": s, "title": t, "offset_days": o} for s, t, o in steps]
        for studio, steps in planning.DECOMPOSITION_TEMPLATES.items()
    }


@router.post("/plans", status_code=201)
def create_plan(payload: PlanIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    _check_plan_cap(db, user)
    if payload.studio not in planning.DECOMPOSITION_TEMPLATES:
        raise HTTPException(status_code=422, detail=f"studio must be one of {sorted(planning.DECOMPOSITION_TEMPLATES)}")
    # Credits-everywhere: creating a plan costs credits
    # ("workflow_plan", owner 0), charged only on success.
    credits.precheck(db, user, "workflow_plan")
    plan = planning.create_plan_from_goal(db, user, title=payload.title, goal=payload.goal,
                                          studio=payload.studio, deadline=payload.deadline,
                                          project_id=payload.project_id)
    credits.spend(db, user, "workflow_plan")
    return planning.plan_out(db, plan)


@router.get("/plans")
def list_plans(
    status: str | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "planning_basic")
    query = db.query(m.Plan).filter(m.Plan.user_id == user.id)
    if status:
        query = query.filter(m.Plan.status == status)
    return [planning.plan_out(db, p) for p in query.order_by(m.Plan.created_at.desc()).limit(limit).all()]


@router.get("/plans/{plan_id}")
def get_plan(plan_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "planning_basic")
    return planning.plan_out(db, _plan_or_404(db, user, plan_id))


@router.patch("/plans/{plan_id}")
def update_plan(plan_id: str, payload: PlanPatch, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "planning_basic")
    plan = _plan_or_404(db, user, plan_id)
    was_active = plan.status == "active"
    if payload.title is not None:
        plan.title = payload.title
    if payload.status is not None:
        if payload.status not in ("active", "completed", "archived"):
            raise HTTPException(status_code=422, detail="status must be active | completed | archived")
        plan.status = payload.status
    if payload.deadline is not None:
        plan.deadline = payload.deadline
    db.commit()
    db.refresh(plan)
    if was_active and plan.status == "completed":
        rules.evaluate_rules(db, "plan_completed",
                             {"user_id": str(user.id), "plan_id": str(plan.id),
                              "title": plan.title, "studio": plan.studio})
    return planning.plan_out(db, plan)


@router.delete("/plans/{plan_id}", status_code=204)
def delete_plan(plan_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "planning_basic")
    db.delete(_plan_or_404(db, user, plan_id))
    db.commit()


@router.patch("/tasks/{task_id}")
def update_task(task_id: str, payload: TaskPatch, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "planning_basic")
    try:
        tid = as_uuid(task_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Task not found")
    task = db.get(m.PlanTask, tid)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    plan = db.get(m.Plan, task.plan_id)
    if plan is None or plan.user_id != user.id:
        raise HTTPException(status_code=404, detail="Task not found")
    if payload.status is not None:
        if payload.status not in ("todo", "doing", "done"):
            raise HTTPException(status_code=422, detail="status must be todo | doing | done")
        task.status = payload.status
    if payload.notes is not None:
        task.notes = payload.notes
    if payload.title is not None:
        task.title = payload.title
    db.commit()
    db.refresh(task)
    return {"id": str(task.id), "plan_id": str(task.plan_id), "title": task.title,
            "stage": task.stage, "position": task.position, "status": task.status,
            "due_at": task.due_at.isoformat() if task.due_at else None, "notes": task.notes}


@router.get("/reminders")
def get_reminders(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "planning_basic")
    return planning.reminders(db, user)
