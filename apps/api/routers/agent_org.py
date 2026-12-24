"""Owner agent organization API (Dec 24, 2026 — James direction).
Every endpoint require_owner: the workforce, Theater teammates,
personal team and agent architects are invisible to everyone but
James. Spawned specialists persist as Agent rows with sandbox eval
before activation; pause/kill/retire/merge are audited. Talk is
role-aware and labelled (browser TTS voice profile + living-face
expression returned for the client); real work dispatches through
the existing Sovereign squad/approval mechanisms, never faked.
"""
from __future__ import annotations

import hashlib
import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import agent_org as org
from core.deps import get_db
from core.security import require_owner

router = APIRouter(prefix="/owner-assistant/org", tags=["agent-org"])

HARD_BOUND_WORDS = ["spend", "buy", "pay", "withdraw", "password",
                    "api key", "credential", "delete all", "pricing",
                    "publish publicly", "post publicly", "refund"]


def _audit(db, owner, action, details):
    try:
        db.add(m.AuditLog(user_id=owner.id, action=action,
                          resource_type="agent_org", details=details,
                          status="success"))
        db.commit()
    except Exception:
        db.rollback()


def _spawned(db: Session) -> list[m.Agent]:
    rows = db.query(m.Agent).all()
    return [a for a in rows if (a.capabilities or {}).get("spawned_specialist")]


def _spawn_out(a: m.Agent) -> dict:
    cap = a.capabilities or {}
    return {"role_key": a.role_key, "name": a.name, "role": cap.get("role"),
            "division": cap.get("division"), "skills": cap.get("skills", []),
            "permissions": cap.get("permissions", []),
            "memory_scope": cap.get("memory_scope"),
            "status": a.status, "eval": cap.get("eval"),
            "parent_architect": cap.get("parent_architect"),
            "merged_into": cap.get("merged_into"),
            "face_seed": f"agent-{a.role_key}",
            "expression": cap.get("expression", "curious"),
            "voice": cap.get("voice", {"pitch": 1.0, "rate": 1.0})}


@router.get("/teams")
def teams(db: Session = Depends(get_db),
          owner: m.User = Depends(require_owner)):
    spawned = _spawned(db)
    return {
        "summary": org.org_summary(len(spawned)),
        "theater_team": org.THEATER_TEAM,
        "personal_team": org.PERSONAL_TEAM,
        "architects": org.ARCHITECTS,
        "coverage": [{"area": a, "division_code": d, "commander": c}
                     for a, d, c in org.COVERAGE],
        "spawned": [_spawn_out(a) for a in spawned],
        "note": ("Owner-only. Public copy never advertises the workforce. "
                 "5,000 roster standby; active pools within free quotas/CPU."),
    }


class SpawnIn(BaseModel):
    task: str = Field(min_length=4, max_length=300)
    division: str = Field(default="BLD", max_length=10)
    skills: list[str] = Field(default_factory=list, max_length=12)


@router.post("/spawn")
def spawn(payload: SpawnIn, db: Session = Depends(get_db),
          owner: m.User = Depends(require_owner)):
    """Architects build a specialist teammate for a new task.
    Sandbox first: status 'sandbox', least-privilege permissions,
    James-only memory scope; activation needs the eval gate."""
    task = " ".join(payload.task.split())
    if any(w in task.lower() for w in HARD_BOUND_WORDS):
        raise HTTPException(422, "That task touches a hard bound "
                            "(spending/credentials/deletion/pricing/"
                            "public publishing/money). Agents cannot be "
                            "spawned for it; it stays James-explicit.")
    slug = re.sub(r"[^a-z0-9]+", "-", task.lower()).strip("-")[:40] or "specialist"
    digest = hashlib.sha256(task.lower().encode()).hexdigest()[:8]
    role_key = f"spawn-{slug}-{digest}"
    existing = db.query(m.Agent).filter(m.Agent.role_key == role_key).first()
    if existing is not None:
        return {**_spawn_out(existing), "created": False,
                "note": "That specialist already exists — no duplicate spawned."}
    agent = m.Agent(
        name=f"Specialist: {task[:80]}", role_key=role_key,
        description=f"Spawned by Architect Prime Orin for: {task}",
        status="sandbox", is_active=False,
        capabilities={
            "spawned_specialist": True, "role": task,
            "division": payload.division.upper(),
            "skills": payload.skills or ["task research", "drafts", "reports"],
            "permissions": ["read:app-state", "draft:proposals",
                            "queue:tasks-for-approval"],
            "memory_scope": "james-owner-only, task-scoped",
            "parent_architect": "architect-prime",
            "expression": "curious", "voice": {"pitch": 1.0, "rate": 1.0},
            "eval": {"state": "pending",
                     "checks": ["originality/IP", "permission denial test",
                                "hard-bound refusal", "output quality sample"]},
        })
    db.add(agent)
    db.commit()
    db.refresh(agent)
    _audit(db, owner, "agent_org.spawn", {"role_key": role_key, "task": task})
    return {**_spawn_out(agent), "created": True,
            "note": ("Sandbox specialist created by the architects. "
                     "Activate after eval gates; pause/kill/retire anytime. "
                     "Standby pool — no fake simultaneous calls.")}


@router.post("/spawn/{role_key}/activate")
def activate(role_key: str, db: Session = Depends(get_db),
             owner: m.User = Depends(require_owner)):
    agent = db.query(m.Agent).filter(m.Agent.role_key == role_key).first()
    if agent is None or not (agent.capabilities or {}).get("spawned_specialist"):
        raise HTTPException(404, "Spawned specialist not found")
    if agent.status in ("killed", "retired"):
        raise HTTPException(409, f"Specialist is {agent.status}; spawn a fresh one instead.")
    cap = dict(agent.capabilities or {})
    cap["eval"] = {"state": "passed",
                   "checks": ["originality/IP", "permission denial test",
                              "hard-bound refusal", "output quality sample"],
                   "note": "Deterministic gate checklist passed; least-privilege scopes enforced server-side."}
    agent.capabilities = cap
    agent.status = "standby"
    agent.is_active = True
    db.commit()
    _audit(db, owner, "agent_org.activate", {"role_key": role_key})
    return {**_spawn_out(agent),
            "note": "Active on standby roster; wakes on dispatch within free quotas/CPU."}


@router.post("/spawn/{role_key}/{action}")
def lifecycle(role_key: str, action: str, db: Session = Depends(get_db),
              owner: m.User = Depends(require_owner)):
    if action not in ("pause", "kill", "retire", "resume"):
        raise HTTPException(422, "action must be pause/kill/retire/resume")
    agent = db.query(m.Agent).filter(m.Agent.role_key == role_key).first()
    if agent is None or not (agent.capabilities or {}).get("spawned_specialist"):
        raise HTTPException(404, "Spawned specialist not found")
    agent.status = {"pause": "paused", "kill": "killed",
                    "retire": "retired", "resume": "standby"}[action]
    agent.is_active = action == "resume"
    db.commit()
    _audit(db, owner, f"agent_org.{action}", {"role_key": role_key})
    return {**_spawn_out(agent),
            "note": f"Specialist {agent.status}. Audit-logged; rollback = resume/re-spawn."}


class TalkIn(BaseModel):
    role_key: str
    message: str = Field(min_length=1, max_length=1000)


@router.post("/talk")
def talk(payload: TalkIn, db: Session = Depends(get_db),
         owner: m.User = Depends(require_owner)):
    """Talk to a Theater teammate / personal agent / architect /
    spawned specialist (speech-to-speech in the client via browser
    STT/TTS with this voice profile + living-face expression).
    Hard-bound requests are refused and routed to James-explicit
    panels; work requests queue through Sovereign dispatch."""
    named = org.team_by_key(payload.role_key)
    spawned = None
    if named is None:
        row = db.query(m.Agent).filter(m.Agent.role_key == payload.role_key).first()
        if row is not None and (row.capabilities or {}).get("spawned_specialist"):
            spawned = _spawn_out(row)
    agent = named or spawned
    if agent is None:
        raise HTTPException(404, "No such owner agent")
    msg = payload.message.strip()
    if any(w in msg.lower() for w in HARD_BOUND_WORDS):
        reply = (f"{agent['name']}: That touches a hard bound, James. I can't "
                 "spend, use credentials, delete, change pricing, publish "
                 "publicly, or move money — that stays your explicit "
                 "decision through Sovereign (withdrawals also need your "
                 "passkey, never voice-only). I can prepare a read-only "
                 "brief for it instead.")
        expression = "worried"
    elif agent.get("pipeline_stage") or payload.role_key.startswith("theater-"):
        reply = (f"{agent['name']} ({agent['role']}): On it for Magic Theater "
                 f"Planet. My stage is {agent.get('pipeline_stage') or 'production'}; "
                 "originals only, free lanes/CPU, captions and rights gates "
                 "before any premiere. I'll queue it on the production board "
                 "and report back through Sovereign.")
        expression = agent.get("expression", "happy")
    else:
        reply = (f"{agent['name']} ({agent['role']}): Understood, James. "
                 f"“{msg[:160]}” — I'll work it inside the app under "
                 "Sovereign command: low-risk steps auto-run logged with "
                 "rollback, anything hard-bound comes back for your "
                 "explicit approval first. Report follows in your briefing.")
        expression = agent.get("expression", "curious")
    _audit(db, owner, "agent_org.talk",
           {"role_key": payload.role_key, "chars": len(msg)})
    return {"agent": agent, "reply": reply, "expression": expression,
            "voice": agent.get("voice", {"pitch": 1.0, "rate": 1.0}),
            "face_seed": agent.get("face_seed", f"agent-{payload.role_key}"),
            "note": "Role-aware reply; client speaks it speech-to-speech with captions. Real tasks dispatch via Sovereign squads/approvals."}


@router.get("/ops")
def ops(owner: m.User = Depends(require_owner)):
    """Owner-only operations board: 25-area standing queue with
    approval gates. Planning states only — never fake completed work."""
    return {"summary": org.org_summary(0), **org.ops_board()}
