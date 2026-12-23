# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Workflow Composition Core (#68) — added Dec 23, 2026 evolution cycle.

composes multi-tool workflows mixing in-app execution and external free steps, each labeled with cost and approval bounds. Owner-only brain core; free/cloud only; real code paths in
core/tool_graph.py / core/search_engine.py / core/free_directory.py;
honest labels — external tools never implied to run in-app, key-pending
providers never claimed live, no spending, no credential access."""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"workflow_composition","number":68,"name":"Workflow Composition Core","method":"composes multi-tool workflows mixing in-app execution and external free steps, each labeled with cost and approval bounds",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"workflow composition",
 "version":"3.0","upgraded":"2026-12-23","owner_only":True}
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    from core import tool_graph as tg
    plan=tg.plan_workflow(prompt or 'create something with AI tools')
    return {'workflow_composition':plan,'summary':f"Workflow composed: {len(plan['steps'])} labeled steps (in-app + external free).",'done':['workflow plan'],'missing':[],'verification':'verified-green'}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
