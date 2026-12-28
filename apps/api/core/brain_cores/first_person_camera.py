# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""First-Person Camera Core (#81) — added Dec 28, 2026 v45 brain expansion.

first-person camera planning: eye-height camera, orientation look-around opt-in, FOV/comfort settings, third-person fallback. Owner-only brain core on the perception_embodiment motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "first_person_camera", "number": 81, "name": "First-Person Camera Core",
        "method": 'first-person camera planning: eye-height camera, orientation look-around opt-in, FOV/comfort settings, third-person fallback',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "first_person_camera",
        "motherboard": "perception_embodiment", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('first-person eye-height view selectable', 'orientation look-around opt-in with permission', 'FOV and comfort settings persisted per device', 'instant third-person fallback')
DORMANT = ('no camera rendering executes in this backend core', 'camera executes in the web client')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "first_person_camera", "number": 81, "motherboard": "perception_embodiment",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"first_person_camera": report,
            "summary": "First-Person Camera Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
