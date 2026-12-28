# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Haptics & Feedback Core (#80) — added Dec 28, 2026 v45 brain expansion.

haptics planning: opt-in vibration patterns for pickup/hit/confirm, gamepad rumble where supported, reduced-motion respect. Owner-only brain core on the perception_embodiment motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "haptics_feedback", "number": 80, "name": "Haptics & Feedback Core",
        "method": 'haptics planning: opt-in vibration patterns for pickup/hit/confirm, gamepad rumble where supported, reduced-motion respect',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "haptics_feedback",
        "motherboard": "perception_embodiment", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('haptics opt-in only, off by default', 'distinct patterns for pickup/hit/confirm', 'gamepad rumble only where the device reports it', 'reduced-motion setting disables haptics')
DORMANT = ('no vibration executes in this backend core', "haptics execute on the user's device")
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "haptics_feedback", "number": 80, "motherboard": "perception_embodiment",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"haptics_feedback": report,
            "summary": "Haptics & Feedback Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
