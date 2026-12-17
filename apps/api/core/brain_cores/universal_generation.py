# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Universal Generation Core (id ``universal_generation``, #10) — self-contained core module.

generates anything and everything via the model gateway. The domain implementation lives in ``core/brain_generation.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_generation as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "universal_generation", "number": 10, "name": "Universal Generation Core",
    "method": "generates anything and everything via the model gateway",
    "key_required": "gemini (optional)", "free_tier": None,
    "code_kind": "component", "domain": "universal generation",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
