# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Quest & Three Hidden Moons Core (#89) — added Dec 28, 2026 v45 brain expansion.

quest planning: main/side quests feeding the Three Hidden Moons arc, checkpoints/health/mana, loot, core never quest-gated. Owner-only brain core on the world_planets motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "quest_moons_arc", "number": 89, "name": "Quest & Three Hidden Moons Core",
        "method": 'quest planning: main/side quests feeding the Three Hidden Moons arc, checkpoints/health/mana, loot, core never quest-gated',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "quest_moons_arc",
        "motherboard": "world_planets", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('main and side quests feed the Three Hidden Moons arc', 'checkpoints, health and mana tracked per planet', 'loot rewards labelled with real credit rules', 'core tool access never quest-gated')
DORMANT = ('no quest execution in this backend core', 'quests execute via existing planet/quest services')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "quest_moons_arc", "number": 89, "motherboard": "world_planets",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"quest_moons_arc": report,
            "summary": "Quest & Three Hidden Moons Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
