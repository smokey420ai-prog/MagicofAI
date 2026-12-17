# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Research Core (id ``research``, #5) — self-contained core module.

researches web / codebase / libraries, then codes from what it learned. The domain implementation lives in ``core/brain_research.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_research as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "research", "number": 5, "name": "Research Core",
    "method": "researches web / codebase / libraries, then codes from what it learned",
    "key_required": "tavily (optional)", "free_tier": None,
    "code_kind": "component", "domain": "research",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
