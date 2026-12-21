# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Quality Assurance Core (#57) — added Dec 21, 2026 brain expansion.

eval/regression/bug-sweep orchestration with honest failure reporting. Owner-only brain core; free/cloud only; honest results —
deterministic checks/plans, never faked generation, spending,
publishing, or credential access."""
from __future__ import annotations
import pathlib
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"quality_assurance","number":57,"name":"Quality Assurance Core","method":"eval/regression/bug-sweep orchestration with honest failure reporting",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"quality assurance",
 "version":"2.0","upgraded":"2026-12-21","owner_only":True}
REPO=pathlib.Path(__file__).resolve().parents[3]
def _count(db,name):
    model=getattr(m,name,None)
    if model is None: return None
    try: return db.query(model).count()
    except Exception:
        db.rollback(); return None
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    from core import eval_suite
    ev=eval_suite.run_eval_suite(db)
    return {"quality_assurance":{"passed":ev["passed"],"total":ev["total"],"ok":ev["ok"],
      "failing":[c["name"] for c in ev["checks"] if not c["ok"]]},
      "summary":f"QA evals {ev['passed']}/{ev['total']} passed.",
      "done":["eval suite run"],"missing":[],"verification":"verified-green" if ev["ok"] else "honest-failures-reported"}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
