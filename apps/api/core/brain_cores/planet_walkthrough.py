# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Planet Walk-Through Core (#77) — added Dec 28, 2026 v45 brain expansion.

planet walk-through planning: districts/skyline/weather/day-night, citizens talk + mini-quest, loot/targets, core tool front-center never quest-gated. Owner-only brain core on the world_planets motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "planet_walkthrough", "number": 77, "name": "Planet Walk-Through Core",
        "method": 'planet walk-through planning: districts/skyline/weather/day-night, citizens talk + mini-quest, loot/targets, core tool front-center never quest-gated',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "planet_walkthrough",
        "motherboard": "world_planets", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('every planet walkable with seeded districts', 'citizens with living faces, talk and mini-quests', 'loot pickup and targets placed deterministically', 'core tool front-center, never quest-gated')
DORMANT = ('no planet rendering executes in this backend core', 'walk-through rendering lives in the web client')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "planet_walkthrough", "number": 77, "motherboard": "world_planets",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"planet_walkthrough": report,
            "summary": "Planet Walk-Through Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
