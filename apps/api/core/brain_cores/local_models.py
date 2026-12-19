# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Cloud Models Core (id ``local_models``, #24) — self-contained core module.

cloud open models via OpenRouter/Cloudflare/Gemini — no device connected. The domain implementation lives in ``core/brain_local_models.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_local_models as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "local_models", "number": 24, "name": "Cloud Models Core",
    "method": "cloud open models via OpenRouter/Cloudflare/Gemini — no device connected",
    "key_required": None, "free_tier": {"provider": "cloud_network", "limit": "Cloud free tiers (OpenRouter/Cloudflare/Gemini); no device or local server required."},
    "code_kind": "component", "domain": "cloud models",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
