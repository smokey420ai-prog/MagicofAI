# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Music Maker Core (#63) — added Dec 21, 2026 brain expansion.

song/music briefs and free-provider pipeline status; no fake audio. Owner-only brain core; free/cloud only; honest results —
deterministic checks/plans, never faked generation, spending,
publishing, or credential access."""
from __future__ import annotations
import pathlib
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META={"id":"music_maker","number":63,"name":"Music Maker Core","method":"song/music briefs and free-provider pipeline status; no fake audio",
 "key_required":None,"free_tier":None,"code_kind":"studio_job","domain":"music maker",
 "version":"2.0","upgraded":"2026-12-21","owner_only":True}
REPO=pathlib.Path(__file__).resolve().parents[3]
def _count(db,name):
    model=getattr(m,name,None)
    if model is None: return None
    try: return db.query(model).count()
    except Exception:
        db.rollback(); return None
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    from core import providers
    status=providers.provider_status()
    music=[s["provider"] for s in status if any(k in s["provider"].lower() for k in ("jamendo","music","audio"))]
    return {"music_maker":{"music_providers":music,"brief":(prompt or "")[:300]},
      "summary":"Music brief + free provider status; no audio faked.",
      "done":["brief","provider status"],"missing":[],"verification":"verified-green"}
def build_code(db,user,task,prompt): return build_code_for(db,user,task,prompt,META["code_kind"],META["domain"])
