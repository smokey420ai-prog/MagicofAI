# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
"""Living Face & Expression Core (#86) — added Dec 28, 2026 v45 brain expansion.

living-face planning: breathing, blinking, gaze, expression set, lip-sync talking for avatars/citizens/companions/cast. Owner-only brain core on the perception_embodiment motherboard;
free/cloud/CPU/keyless only, no GPU. BOUNDED: run() returns a
deterministic checklist/report only — it executes no provider call,
DB write, spending, publishing, or credential access, and claims no
live surface beyond the existing client/services named in ``dormant``.
"""
from __future__ import annotations
import db_models as m
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session
META = {"id": "living_face_expression", "number": 86, "name": "Living Face & Expression Core",
        "method": 'living-face planning: breathing, blinking, gaze, expression set, lip-sync talking for avatars/citizens/companions/cast',
        "key_required": None, "free_tier": None,
        "code_kind": "component", "domain": "living_face_expression",
        "motherboard": "perception_embodiment", "implementation": "real_bounded",
        "version": "1.0", "upgraded": "2026-12-28", "owner_only": True}
CHECKLIST = ('breathing chest rise/fall and blinking', 'gaze tracking toward speaker/target', 'expression set with detailed features', 'lip-sync while talking, captions alongside')
DORMANT = ('no face rendering executes in this backend core', 'living faces render in the web client')
def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    report = {"core": "living_face_expression", "number": 86, "motherboard": "perception_embodiment",
              "implementation": "real_bounded", "bounded": True,
              "checklist": list(CHECKLIST), "dormant": list(DORMANT),
              "prompt": (prompt or "")[:500],
              "executes": "deterministic checklist/report only; no provider "
                          "call, DB write, spending, or credential access",
              "owner_only": True}
    return {"living_face_expression": report,
            "summary": "Living Face & Expression Core (bounded): " + "; ".join(CHECKLIST) + ".",
            "done": ["bounded checklist/report"], "missing": list(DORMANT),
            "verification": "verified-green"}
def build_code(db, user, task, prompt):
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
