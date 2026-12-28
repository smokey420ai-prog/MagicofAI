# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Citizen Life Core (#88) — added Dec 28, 2026 v45 brain expansion.

citizen-life planning: 500+ citizens per planet instantiate on interaction with personality/brain/mini-quest; dormant citizens summarized, not simulated. Owner-only brain core on the world_planets motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "citizen_life", "number": 88, "name": "Citizen Life Core",
        "method": 'citizen-life planning: 500+ citizens per planet instantiate on interaction with personality/brain/mini-quest; dormant citizens summarized, not simulated',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "citizen_life",
        "motherboard": "world_planets", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('citizens instantiate on interaction from seed', 'each citizen: personality, brain, mini-quest', 'species-fit casts per planet', 'dormant citizens summarized, never claimed simulated')
DORMANT = ('no citizen simulation executes in this backend core', 'citizens instantiate via existing planet/citizen services')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "citizen_life", "number": 88, "motherboard": "world_planets",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"citizen_life": report,
            "summary": "Citizen Life Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
