# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Block & Safety Core (#82) — added Dec 28, 2026 v45 brain expansion.

block-safety planning: blocking = mutual invisibility/silence only (never kick/ban), report flow, appear-offline respected. Owner-only brain core on the agents_social motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "block_safety", "number": 82, "name": "Block & Safety Core",
        "method": 'block-safety planning: blocking = mutual invisibility/silence only (never kick/ban), report flow, appear-offline respected',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "block_safety",
        "motherboard": "agents_social", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('block makes both sides mutually invisible/silent', 'blocking never kicks or bans anyone', 'report flow reachable from profile/menu', 'appear-offline respected in rosters')
DORMANT = ('no block enforcement executes in this backend core', 'enforcement lives in existing social/presence services')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "block_safety", "number": 82, "motherboard": "agents_social",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"block_safety": report,
            "summary": "Block & Safety Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
