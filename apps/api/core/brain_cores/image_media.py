# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Image + Media Core (id ``image_media``, #28) — self-contained core module.

free media: Pollinations + AI Horde + browser CPU Canvas/WebM motion + CC audio sources. The domain implementation lives in ``core/brain_image_media.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_image_media as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "image_media", "number": 28, "name": "Image + Media Core",
    "method": "free media: Pollinations + AI Horde + browser CPU Canvas/WebM motion + CC audio sources",
    "key_required": None, "free_tier": {"provider": "pollinations", "limit": "Free image generation, no key, no account (published Dec 2026 — re-check; limits change)."},
    "code_kind": "component", "domain": "image and media",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
