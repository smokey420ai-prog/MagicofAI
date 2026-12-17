# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Voice Maker Core (id ``voice_maker``, #38) — self-contained module.

Builds voices — narration, character voices, cartoon voices. Free
tech: Kokoro TTS (offline), Edge TTS (free, no key, 400+ voices),
Chatterbox cloning (MIT, free). ElevenLabs cloning is paid-only and
key-gated; cloning always needs the existing voice-consent gate.
"""
from __future__ import annotations

import db_models as m
from core import brain_voice
from core.brain_cores._common import _name, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "voice_maker", "number": 38, "name": "Voice Maker Core",
    "method": "builds voice presets over Kokoro TTS / Edge TTS / Chatterbox; ElevenLabs cloning paid-only, consent-gated",
    "key_required": None,
    "free_tier": {"provider": "kokoro / edge_tts / chatterbox",
                  "limit": "Kokoro: offline, commercial-safe. Edge TTS: free, no key, 400+ voices. Chatterbox: MIT, cloning needs consent, non-commercial."},
    "code_kind": "component", "domain": "voice making",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    voice_run = brain_voice.run(db, user, task, prompt)
    voice = voice_run.get("voice") if isinstance(voice_run.get("voice"), dict) else {}
    path = voice.get("path", voice_run.get("path", "unknown"))
    consent = voice.get("consent", voice_run.get("consent"))
    name = _name(prompt, "Narrator Voice")
    section = {
        "voice": {"name": name, "path": path, "preset": {"pitch": "medium", "speed": 1.0, "style": "warm narrator"}},
        "path": path,
        "consent": consent,
        "note": "Cloning always needs the existing voice-consent gate; ElevenLabs cloning is paid-only and key-gated.",
    }
    return {
        "voice_maker": section,
        "summary": voice_run.get("summary", f"Voice '{name}' built via {path}."),
        "done": voice_run.get("done", []),
        "missing": voice_run.get("missing", []),
        "verification": voice_run.get("verification", "unverified"),
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
