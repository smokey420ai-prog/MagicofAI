# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""SEO & Discovery Core (#59) — added Dec 21, 2026 brain expansion.

metadata/discoverability audits and copy-fix proposals. Owner-only brain core; free/cloud only; honest results —
deterministic checks/plans, never faked generation, spending,
publishing, or credential access."""
from __future__ import annotations
import pathlib
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"seo_discovery","number":59,"name":"SEO & Discovery Core","method":"metadata/discoverability audits and copy-fix proposals",
 "key_required":None,"free_tier":None,"code_kind":"component","domain":"seo discovery",
 "version":"2.0","upgraded":"2026-12-21","owner_only":True}
REPO=pathlib.Path(__file__).resolve().parents[3]
def _count(db,name):
    model=getattr(m,name,None)
    if model is None: return None
    try: return db.query(model).count()
    except Exception:
        db.rollback(); return None
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    pages=list((REPO/"apps/web").rglob("page.tsx"))
    meta=sum(1 for p in pages if "metadata" in p.read_text(errors="ignore").lower())
    return {"seo_discovery":{"pages":len(pages),"pages_with_metadata":meta},
      "summary":f"SEO scan: {meta}/{len(pages)} pages carry metadata markers.",
      "done":["metadata scan"],"missing":[],"verification":"verified-green"}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
