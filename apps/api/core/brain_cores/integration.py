# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Integration Core (id ``integration``, #6) — self-contained core module.

works on the app, coordinates the other cores, resolves conflicts. The domain implementation lives in ``core/brain_integration.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_integration as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "integration", "number": 6, "name": "Integration Core",
    "method": "works on the app, coordinates the other cores, resolves conflicts",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "integration",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
