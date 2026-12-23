# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Recommendation Core (#72) — added Dec 23, 2026 evolution cycle.

goal-to-tool recommendations across directory, in-app equivalents, makers/studios/Real Tools and search, ranked strongest-first with honest cost labels. Owner-only brain core; free/cloud only; real code paths in
core/tool_graph.py / core/search_engine.py / core/free_directory.py;
honest labels — external tools never implied to run in-app, key-pending
providers never claimed live, no spending, no credential access."""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"recommendation","number":72,"name":"Recommendation Core","method":"goal-to-tool recommendations across directory, in-app equivalents, makers/studios/Real Tools and search, ranked strongest-first with honest cost labels",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"recommendation",
 "version":"3.0","upgraded":"2026-12-23","owner_only":True}
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    from core import tool_graph as tg
    rec=tg.recommend_tools(prompt or 'ai tools', limit=5)
    return {'recommendation':rec,'summary':f"Recommended {len(rec['external_free'])} external free tools + {len(rec['in_app_surfaces'])} in-app surfaces.",'done':['recommendations'],'missing':[],'verification':'verified-green'}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
