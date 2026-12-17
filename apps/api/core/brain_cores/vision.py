# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Vision Core (id ``vision``, #27) — self-contained core module.

free vision: Gemini free-tier + Ollama local vision. The domain implementation lives in ``core/brain_vision.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_vision as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "vision", "number": 27, "name": "Vision Core",
    "method": "free vision: Gemini free-tier + Ollama local vision",
    "key_required": "google_ai", "free_tier": {"provider": "google_ai", "limit": "Gemini free tier: 2.5 Flash vision, per-model quotas (published Dec 2026 — re-check; limits change)."},
    "code_kind": "component", "domain": "vision",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
