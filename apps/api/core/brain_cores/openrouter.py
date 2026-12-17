# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""OpenRouter Core (id ``openrouter``, #25) — self-contained core module.

free-model variety: one key for many :free models. The domain implementation lives in ``core/brain_openrouter.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_openrouter as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "openrouter", "number": 25, "name": "OpenRouter Core",
    "method": "free-model variety: one key for many :free models",
    "key_required": "openrouter", "free_tier": {"provider": "openrouter", "limit": "Free models (:free): 20 req/min, 50/day. 1,000/day only after a one-time $10 top-up — NOT spent by this build (published Dec 2026 — re-check; limits change)."},
    "code_kind": "component", "domain": "openrouter",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
