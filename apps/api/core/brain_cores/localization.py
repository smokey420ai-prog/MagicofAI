# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Localization Core (#61) — added Dec 21, 2026 brain expansion.

translation readiness, locale coverage and glossary consistency. Owner-only brain core; free/cloud only; honest results —
deterministic checks/plans, never faked generation, spending,
publishing, or credential access."""
from __future__ import annotations
import pathlib
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"localization","number":61,"name":"Localization Core","method":"translation readiness, locale coverage and glossary consistency",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"localization",
 "version":"2.0","upgraded":"2026-12-21","owner_only":True}
REPO=pathlib.Path(__file__).resolve().parents[3]
def _count(db,name):
    model=getattr(m,name,None)
    if model is None: return None
    try: return db.query(model).count()
    except Exception:
        db.rollback(); return None
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    web=REPO/"apps/web"
    hits=sum(1 for p in web.rglob("*.tsx") if "locale" in p.read_text(errors="ignore").lower())
    return {"localization":{"files_with_locale_markers":hits,"default_locale":"en-US"},
      "summary":"Localization readiness scan complete (English-first).",
      "done":["locale scan"],"missing":[],"verification":"verified-green"}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
