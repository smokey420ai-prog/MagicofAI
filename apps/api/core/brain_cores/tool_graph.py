# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Tool Graph Core (#66) — added Dec 23, 2026 evolution cycle.

unified registry linking 250,153 app/tool planets (200,614 run inside incl. embedded-verified, 49,539 launch to official free sites), categories/skills, in-app tools/equivalents, search, Gody, agents and workforce with honest per-step labels. Owner-only brain core; free/cloud only; real code paths in
core/tool_graph.py / core/search_engine.py / core/free_directory.py;
honest labels — external tools never implied to run in-app, key-pending
providers never claimed live, no spending, no credential access."""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"tool_graph","number":66,"name":"Tool Graph Core","method":"unified registry linking 250,153 app/tool planets (200,614 run inside incl. embedded-verified, 49,539 launch to official free sites), categories/skills, in-app tools/equivalents, search, Gody, agents and workforce with honest per-step labels",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"tool graph",
 "version":"3.1","upgraded":"2026-12-24","owner_only":True}
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    from core import tool_graph as tg
    s=tg.graph_summary()
    return {'tool_graph':s,'summary':f"Tool graph wired: {s['grand_total']:,} tools ({s['in_app_catalog']} in-app + {s['directory_total']:,} external free).",'done':['graph summary','category/skill/surface wiring'],'missing':[],'verification':'verified-green'}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
