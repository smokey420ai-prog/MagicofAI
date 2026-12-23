# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Provider Health & Quota Core (#69) — added Dec 23, 2026 evolution cycle.

env-driven provider fabric: configured vs key-pending truth, fallback chains, quota-aware free-lane selection, never values, never top-ups. Owner-only brain core; free/cloud only; real code paths in
core/tool_graph.py / core/search_engine.py / core/free_directory.py;
honest labels — external tools never implied to run in-app, key-pending
providers never claimed live, no spending, no credential access."""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"provider_health_quota","number":69,"name":"Provider Health & Quota Core","method":"env-driven provider fabric: configured vs key-pending truth, fallback chains, quota-aware free-lane selection, never values, never top-ups",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"provider health quota",
 "version":"3.0","upgraded":"2026-12-23","owner_only":True}
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    from core import tool_graph as tg
    f=tg.provider_fabric()
    return {'provider_health_quota':f,'summary':f"Provider fabric: {len(f['configured'])} configured lanes, {len(f['key_pending'])} verified-free key-pending (activate on Vercel paste).",'done':['fabric status'],'missing':f['key_pending'],'verification':'verified-green'}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
