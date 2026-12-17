# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Long-Context Core (id ``long_context``, #23) — self-contained core module.

Gemini free tier: Flash/Flash-Lite, up to 1M-token context. The domain implementation lives in ``core/brain_long_context.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_long_context as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "long_context", "number": 23, "name": "Long-Context Core",
    "method": "Gemini free tier: Flash/Flash-Lite, up to 1M-token context",
    "key_required": "google_ai", "free_tier": {"provider": "google_ai", "limit": "Flash / Flash-Lite, up to 1M-token context, per-model quotas, no card (published Dec 2026 — re-check; limits change)", "catch": "Free-tier prompts may be used by Google to improve its products."},
    "code_kind": "component", "domain": "long context",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
