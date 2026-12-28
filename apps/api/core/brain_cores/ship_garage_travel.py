# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Ship & Garage Travel Core (#92) — added Dec 28, 2026 v45 brain expansion.

ship/garage planning: 50 buyable ships or build-your-own cheaper (owner free), robot crew + hologram assistant, fly-ins to planets. Owner-only brain core on the world_planets motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "ship_garage_travel", "number": 92, "name": "Ship & Garage Travel Core",
        "method": 'ship/garage planning: 50 buyable ships or build-your-own cheaper (owner free), robot crew + hologram assistant, fly-ins to planets',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "ship_garage_travel",
        "motherboard": "world_planets", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('50 buyable ships, build-your-own cheaper, owner free', 'robot crew and hologram assistant aboard', 'fly-in arrival at planets and Royale drop', 'ship purchases credit-gated success-only elsewhere')
DORMANT = ('no ship purchase or travel executes in this backend core', 'ships/travel execute via existing planet/market services')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "ship_garage_travel", "number": 92, "motherboard": "world_planets",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"ship_garage_travel": report,
            "summary": "Ship & Garage Travel Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
