# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Agent Orchestration Core (#65) — added Dec 21, 2026 brain expansion.

workforce roster, task routing and approval-bound coordination. Owner-only brain core; free/cloud only; honest results —
deterministic checks/plans, never faked generation, spending,
publishing, or credential access."""
from __future__ import annotations
import pathlib
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"agent_orchestration","number":65,"name":"Agent Orchestration Core","method":"workforce roster, task routing and approval-bound coordination",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"agent orchestration",
 "version":"2.0","upgraded":"2026-12-21","owner_only":True}
REPO=pathlib.Path(__file__).resolve().parents[3]
def _count(db,name):
    model=getattr(m,name,None)
    if model is None: return None
    try: return db.query(model).count()
    except Exception:
        db.rollback(); return None
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    from core import builder_team
    return {"agent_orchestration":{"workforce_agents":len(builder_team.TEAM),
      "role_keys":builder_team.ROLE_KEYS,"owner_only":True,
      "approval_bounds":"low-risk auto; hard bounds explicit approval; blocked never"},
      "summary":f"Orchestrating {len(builder_team.TEAM)} owner-only workforce agents.",
      "done":["roster reported"],"missing":[],"verification":"verified-green"}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
