# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Quality & Safety Filter Core (#71) — added Dec 23, 2026 evolution cycle.

adult/face-swap/paid leakage guard over directory and catalog entries; strengthened keyword sweep, honest exclusion reporting. Owner-only brain core; free/cloud only; real code paths in
core/tool_graph.py / core/search_engine.py / core/free_directory.py;
honest labels — external tools never implied to run in-app, key-pending
providers never claimed live, no spending, no credential access."""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"quality_safety_filter","number":71,"name":"Quality & Safety Filter Core","method":"adult/face-swap/paid leakage guard over directory and catalog entries; strengthened keyword sweep, honest exclusion reporting",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"quality safety filter",
 "version":"3.0","upgraded":"2026-12-23","owner_only":True}
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    from core import free_directory, tool_graph as tg
    _,entries=free_directory._load()
    bad=[e['name'] for e in entries if tg.quality_guard(e)]
    return {'quality_safety_filter':{'checked':len(entries),'flagged':len(bad),'flagged_sample':bad[:10]},'summary':f"Quality guard checked {len(entries):,} directory entries; {len(bad)} flagged.",'done':['directory guard sweep'],'missing':[],'verification':'verified-green' if not bad else 'degraded'}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
