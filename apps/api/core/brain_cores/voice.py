# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Voice Core (id ``voice``, #26) — self-contained core module.

free voice, local-first: Kokoro + faster-whisper + Edge TTS + Chatterbox. The domain implementation lives in ``core/brain_voice.py`` (this
core's own module); this registry module is its motherboard entry
point, exposing ``META``, ``run()`` and its own code-building
``build_code()`` (code in its own domain, verified by the template
engine's real syntax check).
"""
from __future__ import annotations

import db_models as m
from core import brain_voice as _impl
from core.brain_cores._common import build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "voice", "number": 26, "name": "Voice Core",
    "method": "free voice, local-first: Kokoro + faster-whisper + Edge TTS + Chatterbox",
    "key_required": None, "free_tier": {"provider": "kokoro/edge_tts/chatterbox", "limit": "Kokoro: offline, commercial-safe. Edge TTS: free, no key, 400+ voices. Chatterbox: MIT, cloning needs consent, non-commercial."},
    "code_kind": "component", "domain": "voice",
}

run = _impl.run


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
