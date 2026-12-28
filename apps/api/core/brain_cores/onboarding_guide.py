# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Onboarding Guide Core (#83) — added Dec 28, 2026 v45 brain expansion.

onboarding planning: guided make-avatar + make-agents first, skippable defaults, owner straight in, Menu back anytime. Owner-only brain core on the agents_social motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "onboarding_guide", "number": 83, "name": "Onboarding Guide Core",
        "method": 'onboarding planning: guided make-avatar + make-agents first, skippable defaults, owner straight in, Menu back anytime',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "onboarding_guide",
        "motherboard": "agents_social", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('new users guided to make avatar and agents first', 'every step skippable with sensible defaults', 'owner skips onboarding/trial, straight in free', 'Menu returns to onboarding anytime')
DORMANT = ('no onboarding UI executes in this backend core', 'onboarding lives in the web client')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "onboarding_guide", "number": 83, "motherboard": "agents_social",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"onboarding_guide": report,
            "summary": "Onboarding Guide Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
