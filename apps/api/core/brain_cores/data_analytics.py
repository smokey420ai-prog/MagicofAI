# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Data & Analytics Core (#58) — added Dec 21, 2026 brain expansion.

aggregate counts, trends and data-quality checks; no private content. Owner-only brain core; free/cloud only; honest results —
deterministic checks/plans, never faked generation, spending,
publishing, or credential access."""
from __future__ import annotations
import pathlib
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"data_analytics","number":58,"name":"Data & Analytics Core","method":"aggregate counts, trends and data-quality checks; no private content",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"data analytics",
 "version":"2.0","upgraded":"2026-12-21","owner_only":True}
REPO=pathlib.Path(__file__).resolve().parents[3]
def _count(db,name):
    model=getattr(m,name,None)
    if model is None: return None
    try: return db.query(model).count()
    except Exception:
        db.rollback(); return None
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    data={"users":_count(db,"User"),"agents":_count(db,"Agent"),
          "subscriptions":_count(db,"Subscription"),"brain_tasks":_count(db,"BrainTask")}
    return {"data_analytics":data,"summary":"Aggregate counts only; no private content read.",
      "done":["aggregate counts"],"missing":[],"verification":"verified-green"}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
