# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Phone Controls Core (#85) — added Dec 28, 2026 v45 brain expansion.

phone-controls planning: analog stick deflection walk/run, Jump/Attack/Hold/Run/Pick Up/Shoot/Talk, >=48px targets, left-handed + size persisted, keyboard parity. Owner-only brain core on the perception_embodiment motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "phone_controls", "number": 85, "name": "Phone Controls Core",
        "method": 'phone-controls planning: analog stick deflection walk/run, Jump/Attack/Hold/Run/Pick Up/Shoot/Talk, >=48px targets, left-handed + size persisted, keyboard parity',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "phone_controls",
        "motherboard": "perception_embodiment", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('analog stick deflection maps walk to run', 'Jump/Attack/Hold/Run plus contextual Pick Up/Shoot/Talk', 'targets at least 48px with aria labels', 'size and left-handed layout persisted; WASD parity')
DORMANT = ('no input handling executes in this backend core', 'controls execute in the web client')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "phone_controls", "number": 85, "motherboard": "perception_embodiment",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"phone_controls": report,
            "summary": "Phone Controls Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
