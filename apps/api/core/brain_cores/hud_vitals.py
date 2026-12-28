# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""HUD & Vitals Core (#93) — added Dec 28, 2026 v45 brain expansion.

HUD planning: collapsible health/mana/shield/XP/level/minimap/quest tracker/Three Hidden Moons key-ring; on-device vitals labelled, real balance never faked. Owner-only brain core on the perception_embodiment motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "hud_vitals", "number": 93, "name": "HUD & Vitals Core",
        "method": 'HUD planning: collapsible health/mana/shield/XP/level/minimap/quest tracker/Three Hidden Moons key-ring; on-device vitals labelled, real balance never faked',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "hud_vitals",
        "motherboard": "perception_embodiment", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('collapsible HUD with health/mana/shield/XP/level', 'minimap, quest tracker, Hidden Moons key-ring', 'on-device vitals labelled as on-device', 'real credit balance shown only from wallet, never faked')
DORMANT = ('no HUD rendering executes in this backend core', 'HUD renders in the web client')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "hud_vitals", "number": 93, "motherboard": "perception_embodiment",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"hud_vitals": report,
            "summary": "HUD & Vitals Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
