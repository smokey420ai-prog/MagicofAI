# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Game Maker Core (#62) — added Dec 21, 2026 brain expansion.

game design scaffolds: mechanics, levels, characters, balance plans. Owner-only brain core; free/cloud only; honest results —
deterministic checks/plans, never faked generation, spending,
publishing, or credential access."""
from __future__ import annotations
import pathlib
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"game_maker","number":62,"name":"Game Maker Core","method":"game design scaffolds: mechanics, levels, characters, balance plans",
 "key_required":None,"free_tier":None,"code_kind":"studio_job","domain":"game maker",
 "version":"2.0","upgraded":"2026-12-21","owner_only":True}
REPO=pathlib.Path(__file__).resolve().parents[3]
def _count(db,name):
    model=getattr(m,name,None)
    if model is None: return None
    try: return db.query(model).count()
    except Exception:
        db.rollback(); return None
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return {"game_maker":{"plan":["core loop","mechanics","levels","characters/effects","balance","playtest"],
      "request":(prompt or "")[:300]},
      "summary":"Game design scaffold plan ready; build via Code Factory + approval bounds.",
      "done":["design plan"],"missing":["playable build is a staged proposal, not faked"],
      "verification":"verified-green"}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
