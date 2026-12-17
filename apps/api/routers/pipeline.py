"""Phase 2 proof pipeline router: story -> character sheet -> image -> saved project.

Tier enforcement (server-side): Starter gets ``proof_pipeline_basic``
(capped runs/day); Creator/owner/trial get ``proof_pipeline_full``.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import pipeline, plans, rules as rules_engine
from core.deps import get_db
from core.gateway import GatewayError, to_http_error
from core.ids import as_uuid
from core.security import get_current_user

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


class PipelineRunIn(BaseModel):
    brief: str = Field(min_length=10, description="The story brief, e.g. 'A lighthouse keeper on Mars finds a door that wasn't there yesterday.'")
    title: str | None = None


def _check_cap(db: Session, user: m.User) -> None:
    if plans.has_feature(db, user, "proof_pipeline_full"):
        return
    plans.require_feature(db, user, "proof_pipeline_basic")
    cap = plans.limits_for_tier(plans.get_user_tier(db, user)).get("pipeline_runs_per_day")
    if cap is not None and pipeline.daily_pipeline_count(db, user) >= cap:
        raise HTTPException(
            status_code=429,
            detail=f"Daily proof-pipeline cap reached ({cap}/day on Starter). "
                   "Upgrade to Creator ($10/mo) for more runs.",
        )


@router.post("/runs", status_code=201)
def create_run(payload: PipelineRunIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    _check_cap(db, user)
    try:
        return pipeline.run_proof_pipeline(db, user, brief=payload.brief, title=payload.title)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except GatewayError as exc:
        raise to_http_error(exc)


@router.get("/projects")
def list_projects(
    limit: int = Query(default=20, ge=1, le=100),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "proof_pipeline_basic")
    rows = (
        db.query(m.Project)
        .filter(m.Project.user_id == user.id)
        .order_by(m.Project.created_at.desc())
        .limit(limit)
        .all()
    )
    return [pipeline.project_out(p) for p in rows]


@router.get("/projects/{project_id}")
def get_project(project_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "proof_pipeline_basic")
    try:
        pid = as_uuid(project_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Project not found")
    row = db.query(m.Project).filter(m.Project.id == pid, m.Project.user_id == user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Project not found")
    return pipeline.project_out(row)


@router.post("/projects/{project_id}/publish")
def publish_project(project_id: str, user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    """Mark a saved project published. Publishing auto-fires the
    ``project_published`` automation rules (e.g. prepare social posts)
    in addition to the explicit ``POST /rules/fire`` endpoint; rule
    runs are recorded in ``rule_runs``."""
    plans.require_feature(db, user, "proof_pipeline_basic")
    try:
        pid = as_uuid(project_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Project not found")
    row = db.query(m.Project).filter(m.Project.id == pid, m.Project.user_id == user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Project not found")
    row.status = "published"
    db.commit()
    db.refresh(row)
    try:
        rules_engine.evaluate_rules(db, "project_published", {
            "user_id": str(user.id), "project_id": str(row.id),
            "title": row.title, "kind": row.kind,
        })
    except Exception:  # noqa: BLE001 - rules never break publishing
        pass
    return pipeline.project_out(row)
