"""Rules & automation router — owner-configured routines.

- GET /rules — list rules (owner only)
- POST /rules — create a rule (owner only)
- PATCH /rules/{id} — edit / enable / disable (owner only)
- DELETE /rules/{id} (owner only)
- GET /rules/runs — rule evaluation audit trail (owner only)
- POST /rules/fire — fire an event and evaluate matching rules
  (owner only; this is how studio events reach the engine until
  studio routers call ``core.rules.evaluate_rules`` directly)

Rules never call a model or a paid service — actions are local logic
(see core/rules.py).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import plans, rules
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user

router = APIRouter(prefix="/rules", tags=["rules"])


class RuleIn(BaseModel):
    name: str = Field(min_length=1)
    trigger: str
    action: str
    config: dict | None = None
    is_active: bool = True


class RulePatch(BaseModel):
    name: str | None = None
    trigger: str | None = None
    action: str | None = None
    config: dict | None = None
    is_active: bool | None = None


class FireIn(BaseModel):
    trigger: str
    event: dict | None = None


def _require_owner(db: Session, user: m.User) -> None:
    plans.require_feature(db, user, "rules_engine")


def _rule_out(rule: m.AutomationRule) -> dict:
    return {
        "id": str(rule.id), "name": rule.name, "trigger": rule.trigger,
        "action": rule.action, "config": rule.config or {}, "is_active": rule.is_active,
        "run_count": rule.run_count,
        "last_run_at": rule.last_run_at.isoformat() if rule.last_run_at else None,
        "created_at": rule.created_at.isoformat() if rule.created_at else None,
        "updated_at": rule.updated_at.isoformat() if rule.updated_at else None,
    }


def _rule_or_404(db: Session, rule_id: str) -> m.AutomationRule:
    try:
        rid = as_uuid(rule_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Rule not found")
    rule = db.get(m.AutomationRule, rid)
    if rule is None:
        raise HTTPException(status_code=404, detail="Rule not found")
    return rule


@router.get("")
def list_rules(
    trigger: str | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_owner(db, user)
    query = db.query(m.AutomationRule)
    if trigger:
        query = query.filter(m.AutomationRule.trigger == trigger)
    return [_rule_out(r) for r in query.order_by(m.AutomationRule.created_at.desc()).limit(limit).all()]


@router.post("", status_code=201)
def create_rule(payload: RuleIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_owner(db, user)
    if payload.trigger not in rules.TRIGGERS:
        raise HTTPException(status_code=422, detail=f"trigger must be one of {rules.TRIGGERS}")
    if payload.action not in rules.ACTIONS:
        raise HTTPException(status_code=422, detail=f"action must be one of {rules.ACTIONS}")
    rule = m.AutomationRule(created_by_id=user.id, name=payload.name, trigger=payload.trigger,
                            action=payload.action, config=payload.config or {},
                            is_active=payload.is_active)
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return _rule_out(rule)


@router.patch("/{rule_id}")
def update_rule(rule_id: str, payload: RulePatch, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_owner(db, user)
    rule = _rule_or_404(db, rule_id)
    if payload.trigger is not None and payload.trigger not in rules.TRIGGERS:
        raise HTTPException(status_code=422, detail=f"trigger must be one of {rules.TRIGGERS}")
    if payload.action is not None and payload.action not in rules.ACTIONS:
        raise HTTPException(status_code=422, detail=f"action must be one of {rules.ACTIONS}")
    if payload.name is not None:
        rule.name = payload.name
    if payload.trigger is not None:
        rule.trigger = payload.trigger
    if payload.action is not None:
        rule.action = payload.action
    if payload.config is not None:
        rule.config = payload.config
    if payload.is_active is not None:
        rule.is_active = payload.is_active
    db.commit()
    db.refresh(rule)
    return _rule_out(rule)


@router.delete("/{rule_id}", status_code=204)
def delete_rule(rule_id: str, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_owner(db, user)
    db.delete(_rule_or_404(db, rule_id))
    db.commit()


@router.get("/runs")
def list_runs(
    rule_id: str | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_owner(db, user)
    query = db.query(m.RuleRun)
    if rule_id:
        try:
            query = query.filter(m.RuleRun.rule_id == as_uuid(rule_id))
        except ValueError:
            raise HTTPException(status_code=422, detail="rule_id must be a UUID")
    return [{
        "id": str(r.id), "rule_id": str(r.rule_id) if r.rule_id else None,
        "trigger": r.trigger, "event": r.event or {}, "status": r.status,
        "detail": r.detail, "created_at": r.created_at.isoformat() if r.created_at else None,
    } for r in query.order_by(m.RuleRun.created_at.desc()).limit(limit).all()]


@router.post("/fire")
def fire_event(payload: FireIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_owner(db, user)
    try:
        outcomes = rules.evaluate_rules(db, payload.trigger, payload.event or {})
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {"trigger": payload.trigger, "outcomes": outcomes}


@router.get("/meta")
def meta(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_owner(db, user)
    return {"triggers": list(rules.TRIGGERS), "actions": list(rules.ACTIONS)}
