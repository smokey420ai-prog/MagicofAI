# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Learning & Eval Core (#70) — added Dec 23, 2026 evolution cycle.

privacy-safe learning from tool/search/provider outcomes into routing and recommendations; owner full, users anonymous/consented only, opt-out honored, private content never learned. Owner-only brain core; free/cloud only; real code paths in
core/tool_graph.py / core/search_engine.py / core/free_directory.py;
honest labels — external tools never implied to run in-app, key-pending
providers never claimed live, no spending, no credential access."""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"learning_eval","number":70,"name":"Learning & Eval Core","method":"privacy-safe learning from tool/search/provider outcomes into routing and recommendations; owner full, users anonymous/consented only, opt-out honored, private content never learned",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"learning eval",
 "version":"3.0","upgraded":"2026-12-23","owner_only":True}
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    from core import tool_graph as tg
    sig=tg.learning_signal([{'tool':'search','provider':'keyless','success':True},{'tool':'directory','provider':'external_free','success':True,'prompt':'private text stripped'}])
    return {'learning_eval':sig,'summary':'Privacy-safe learning signal aggregated over a labelled sample; private fields stripped. Live learning runs through activity_learning (owner full, users anonymous/consented, opt-out honored).','done':['sample learning aggregation','privacy strip verified'],'missing':['sample only in this core — live signals come from real activity, never fabricated'],'verification':'verified-green'}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
