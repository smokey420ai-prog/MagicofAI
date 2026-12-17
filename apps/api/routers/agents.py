"""Agent workforce router — run a multi-agent job and read its run/steps.

OWNER-ONLY (owner decision Dec 7, 2026): the agent workforce is invisible
to everyone except the owner (smokey420ai@gmail.com). Every endpoint here
requires the owner role server-side (403 for anyone else) — the workforce
is agent machinery, not a user feature. The wizard brain may still call
``core.agents.run_agent_job`` server-side for any user (see
``core/assistant_brain.py``); what is gated here is the *control surface*:
roles, runs, run lists, and run detail. The wizard assistant chat
(POST /assistant/chat) stays available to all tiers.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import agents
from core.deps import get_db
from core.ids import as_uuid
from core.security import require_owner

router = APIRouter(prefix="/agents", tags=["agents"])


class AgentRunIn(BaseModel):
    task: str = Field(min_length=1)
    department: str = Field(default="story")
    max_attempts: int = Field(default=3, ge=1, le=5)
    conversation_id: str | None = None


@router.get("/roles")
def list_roles(_owner: m.User = Depends(require_owner)):
    return {
        "roles": [
            {"role": "planner", "description": "Breaks the task into a plan, using short-term (conversation) and long-term (RAG/canon) memory."},
            {"role": "writer", "description": "Drafts the output via the model gateway, grounded in retrieved memory."},
            {"role": "critic", "description": "Scores the draft against a rubric and the §72 acceptance checks."},
            {"role": "editor", "description": "Revises the draft toward the critic's notes before the next attempt."},
        ],
        "departments": sorted(agents.DEPARTMENTS),
        "pass_threshold": agents.PASS_SCORE,
    }


@router.post("/runs", status_code=201)
def create_run(payload: AgentRunIn, user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    if payload.department not in agents.DEPARTMENTS:
        raise HTTPException(status_code=422, detail=f"department must be one of {sorted(agents.DEPARTMENTS)}")
    try:
        return agents.run_agent_job(
            db, user, task=payload.task, department=payload.department,
            max_attempts=payload.max_attempts, conversation_id=payload.conversation_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:  # gateway errors surface as HTTP via to_http_error in gateway router; here keep the message
        from core.gateway import GatewayError, to_http_error

        if isinstance(exc, GatewayError):
            raise to_http_error(exc)
        raise


@router.get("/runs")
def list_runs(
    limit: int = Query(default=20, ge=1, le=100),
    user: m.User = Depends(require_owner),
    db: Session = Depends(get_db),
):
    runs = (
        db.query(m.AgentRun)
        .filter(m.AgentRun.user_id == user.id)
        .order_by(m.AgentRun.created_at.desc())
        .limit(limit)
        .all()
    )
    return [agents.run_out(db, r) for r in runs]


@router.get("/runs/{run_id}")
def get_run(run_id: str, user: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    try:
        rid = as_uuid(run_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Agent run not found")
    run = db.query(m.AgentRun).filter(m.AgentRun.id == rid, m.AgentRun.user_id == user.id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Agent run not found")
    return agents.run_out(db, run)
