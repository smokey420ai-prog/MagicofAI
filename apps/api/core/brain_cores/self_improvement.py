# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Self-Improvement Core (id ``self_improvement``, #8) — self-contained core module.

better prompts, routing, evals, code via R&D + Evolution. The domain implementation lives in ``core/brain_self_improvement.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_self_improvement as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "self_improvement", "number": 8, "name": "Self-Improvement Core",
    "method": "better prompts, routing, evals, code via R&D + Evolution",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "self-improvement",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
