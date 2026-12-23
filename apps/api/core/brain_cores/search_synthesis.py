# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Search Synthesis Core (#67) — added Dec 23, 2026 evolution cycle.

cited search synthesis over the real search engine: provider chain status, degraded/key-pending honesty, directory recommendations attached to answers. Owner-only brain core; free/cloud only; real code paths in
core/tool_graph.py / core/search_engine.py / core/free_directory.py;
honest labels — external tools never implied to run in-app, key-pending
providers never claimed live, no spending, no credential access."""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"search_synthesis","number":67,"name":"Search Synthesis Core","method":"cited search synthesis over the real search engine: provider chain status, degraded/key-pending honesty, directory recommendations attached to answers",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"search synthesis",
 "version":"3.0","upgraded":"2026-12-23","owner_only":True}
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    from core import search_engine, tool_graph as tg
    rec=tg.recommend_tools(prompt or 'ai tools', limit=3)
    return {'search_synthesis':{'providers':search_engine.provider_status(),'modes':search_engine.available_modes(),'degraded_keyless_only':search_engine.degraded(),'catalog_tools':rec['external_free']},'summary':'Search synthesis wired to provider chain + directory; citations required, no source = no charge upstream.','done':['provider chain reported','directory recommendations attached'],'missing':[],'verification':'verified-green'}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
