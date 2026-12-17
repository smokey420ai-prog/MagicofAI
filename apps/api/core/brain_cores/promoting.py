# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Promoting Core (id ``promoting``, #18) — self-contained core module.

promotion drafts, campaigns, calendar, social content. The domain implementation lives in ``core/brain_promoting.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_promoting as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "promoting", "number": 18, "name": "Promoting Core",
    "method": "promotion drafts, campaigns, calendar, social content",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "promoting",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
