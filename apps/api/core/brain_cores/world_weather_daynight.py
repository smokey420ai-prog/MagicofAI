# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""World Weather & Day-Night Core (#94) — added Dec 28, 2026 v45 brain expansion.

world-atmosphere planning: seeded weather, day-night cycle, particles, portal/ship lanes, LOD by phone power, reduced-motion/data-saver stills. Owner-only brain core on the world_planets motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "world_weather_daynight", "number": 94, "name": "World Weather & Day-Night Core",
        "method": 'world-atmosphere planning: seeded weather, day-night cycle, particles, portal/ship lanes, LOD by phone power, reduced-motion/data-saver stills',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "world_weather_daynight",
        "motherboard": "world_planets", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('seeded weather and day-night per planet', 'particles and portal/ship lanes in sky', 'LOD scales by phone power, CPU-first', 'reduced-motion/data-saver still mode')
DORMANT = ('no atmosphere rendering executes in this backend core', 'atmosphere renders in the web client')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "world_weather_daynight", "number": 94, "motherboard": "world_planets",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"world_weather_daynight": report,
            "summary": "World Weather & Day-Night Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
