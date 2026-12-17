"""Agent Factory router (GOD §5). Owner-only.

- POST /v1/agents/factory — 10-step creation (governance enforced)
- GET /v1/agents/factory/{id} — agent + versions + permissions + evals
- POST /v1/agents/factory/{id}/approve — step 10 explicit approval
- POST /v1/agents/factory/{id}/pause|retire
- POST /v1/agents/factory/{id}/evaluate — record a test/eval result
- GET /v1/agents/factory/{id}/scope-check — does the agent hold a permission?
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import agent_factory as af
from core.deps import get_db
from core.ids import as_uuid
from core.security import require_owner

router = APIRouter(prefix="/v1/agents/factory", tags=["agent-factory"])


class PermissionIn(BaseModel):
    scope_type: str
    scope_id: str
    permission: str


class CreateAgentIn(BaseModel):
    name: str = Field(min_length=1)
    role: str = Field(min_length=1)
    instructions: str = Field(min_length=1)
    model: str | None = None
    provider: str | None = None
    tools: list[str] = []
    permissions: list[PermissionIn] = []
    budget_cents: int = 1000
    runtime_seconds: int = 600
    concurrency: int = 1
    memory_policy: str = "project_scoped"
    parent_agent_id: str | None = None
    risk_class: str = "low"


class EvaluateIn(BaseModel):
    test_name: str = Field(min_length=1)
    kind: str = "functional"
    passed: bool
    score: int | None = None
    detail: dict | None = None


def _agent_or_404(db: Session, agent_id: str) -> m.Agent:
    try:
        aid = as_uuid(agent_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Agent not found")
    agent = db.get(m.Agent, aid)
    if agent is None:
        raise HTTPException(status_code=404, detail="Agent not found")
    return agent


def _agent_out(db: Session, agent: m.Agent) -> dict:
    versions = (db.query(m.AgentVersion).filter(m.AgentVersion.agent_id == agent.id)
                .order_by(m.AgentVersion.version).all())
    perms = db.query(m.AgentPermission).filter(m.AgentPermission.agent_id == agent.id).all()
    evals = (db.query(m.AgentEvaluation).filter(m.AgentEvaluation.agent_id == agent.id)
             .order_by(m.AgentEvaluation.evaluated_at.desc()).limit(20).all())
    return {
        "id": str(agent.id), "name": agent.name, "role_key": agent.role_key,
        "status": agent.status, "capabilities": agent.capabilities,
        "versions": [{"id": str(v.id), "version": v.version, "model": v.model,
                      "provider": v.provider, "tools": v.tools, "status": v.status,
                      "config": v.config} for v in versions],
        "permissions": [{"scope_type": p.scope_type, "scope_id": p.scope_id,
                         "permission": p.permission} for p in perms],
        "evaluations": [{"test_name": e.test_name, "kind": e.kind, "passed": e.passed,
                         "score": e.score, "detail": e.detail} for e in evals],
        "factory_steps": af.FACTORY_STEPS,
    }


@router.post("", status_code=201)
def create_agent(payload: CreateAgentIn, owner: m.User = Depends(require_owner),
                 db: Session = Depends(get_db)):
    try:
        result = af.create_agent(
            db, owner, name=payload.name, role=payload.role,
            instructions=payload.instructions, model=payload.model,
            provider=payload.provider, tools=payload.tools,
            permissions=[p.model_dump() for p in payload.permissions],
            budget_cents=payload.budget_cents,
            runtime_seconds=payload.runtime_seconds,
            concurrency=payload.concurrency,
            memory_policy=payload.memory_policy,
            parent_agent_id=payload.parent_agent_id,
            risk_class=payload.risk_class)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    agent = _agent_or_404(db, result["agent_id"])
    return {**_agent_out(db, agent), "creation": result}


@router.get("")
def list_agents(owner: m.User = Depends(require_owner), db: Session = Depends(get_db),
                limit: int = Query(50, ge=1, le=200)):
    agents = db.query(m.Agent).order_by(m.Agent.created_at.desc()).limit(limit).all()
    return [_agent_out(db, a) for a in agents]


@router.get("/{agent_id}")
def get_agent(agent_id: str, _owner: m.User = Depends(require_owner),
              db: Session = Depends(get_db)):
    return _agent_out(db, _agent_or_404(db, agent_id))


@router.post("/{agent_id}/approve")
def approve_agent(agent_id: str, owner: m.User = Depends(require_owner),
                  db: Session = Depends(get_db)):
    agent = _agent_or_404(db, agent_id)
    return af.approve_agent(db, owner, agent)


@router.post("/{agent_id}/pause")
def pause_agent(agent_id: str, owner: m.User = Depends(require_owner),
                db: Session = Depends(get_db)):
    return af.pause_or_retire(db, owner, _agent_or_404(db, agent_id), "pause")


@router.post("/{agent_id}/retire")
def retire_agent(agent_id: str, owner: m.User = Depends(require_owner),
                 db: Session = Depends(get_db)):
    return af.pause_or_retire(db, owner, _agent_or_404(db, agent_id), "retire")


@router.post("/{agent_id}/evaluate", status_code=201)
def evaluate_agent(agent_id: str, payload: EvaluateIn, _owner: m.User = Depends(require_owner),
                   db: Session = Depends(get_db)):
    agent = _agent_or_404(db, agent_id)
    ev = af.evaluate_agent(db, agent, test_name=payload.test_name, kind=payload.kind,
                           passed=payload.passed, score=payload.score,
                           detail=payload.detail)
    return {"id": str(ev.id), "test_name": ev.test_name, "kind": ev.kind,
            "passed": ev.passed, "score": ev.score}


@router.get("/{agent_id}/scope-check")
def scope_check(agent_id: str, scope_type: str, scope_id: str, permission: str,
                _owner: m.User = Depends(require_owner), db: Session = Depends(get_db)):
    agent = _agent_or_404(db, agent_id)
    allowed = af.check_agent_scope(db, agent, scope_type=scope_type,
                                   scope_id=scope_id, permission=permission)
    return {"agent_id": str(agent.id), "scope_type": scope_type, "scope_id": scope_id,
            "permission": permission, "allowed": allowed}
