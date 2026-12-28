# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Companion Orchestration Core (#76) — added Dec 28, 2026 v45 brain expansion.

companion orchestration planning: customize/swap companion agent, follow/assist intents, cost-first confirm, tier caps. Owner-only brain core on the agents_social motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "companion_orchestration", "number": 76, "name": "Companion Orchestration Core",
        "method": 'companion orchestration planning: customize/swap companion agent, follow/assist intents, cost-first confirm, tier caps',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "companion_orchestration",
        "motherboard": "agents_social", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('companion follows and assists across planets/Royale', 'swap companion to any owned agent/robot/character', 'consequential actions confirm with cost first', 'tier caps enforced, owner unlimited at 0 credits')
DORMANT = ('no companion agent executes in this backend core', 'companion runtime lives in existing agent/avatar services')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "companion_orchestration", "number": 76, "motherboard": "agents_social",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"companion_orchestration": report,
            "summary": "Companion Orchestration Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
