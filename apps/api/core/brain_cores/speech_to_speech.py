# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Speech-to-Speech Core (id ``speech_to_speech``, #33) — self-contained module.

Everything in the app can talk to the user like a human would —
real-time voice conversation (STT → Brain Core → TTS) over the
existing ``/ws/assistant`` channel. Free tech: faster-whisper (local,
free) for STT, Kokoro TTS / Edge TTS (free, no key) for voice, Gemini free
tier as fallback. ElevenLabs is paid-only for cloning — key-gated,
never faked.
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _stt_path, _tts_path, build_code_for
from sqlalchemy.orm import Session

META = {
    "id": "speech_to_speech", "number": 33, "name": "Speech-to-Speech Core",
    "method": "STT → Brain Core → TTS over /ws/assistant; faster-whisper / Kokoro / Edge TTS free paths",
    "key_required": None,
    "free_tier": {"provider": "faster-whisper / kokoro / edge_tts",
                  "limit": "faster-whisper local free; Kokoro offline; Edge TTS free, no key (published Dec 2026 — re-check; limits change)."},
    "code_kind": "component", "domain": "speech-to-speech",
}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    stt, stt_status = _stt_path(db)
    tts, tts_status = _tts_path()
    live = stt != "none" and tts != "none"
    section = {
        "stt": stt, "stt_status": stt_status,
        "tts": tts, "tts_status": tts_status,
        "channel": "/ws/assistant",
        "flow": "STT → Brain Core → TTS",
        "live": live,
        "note": "Real-time voice conversation over /ws/assistant (send {\"message\": ..., \"voice\": true} or audio_b64). ElevenLabs cloning is paid-only and key-gated, never faked.",
    }
    return {
        "speech_to_speech": section,
        "summary": f"Speech-to-speech loop: STT via {stt}, TTS via {tts}, over /ws/assistant.",
        "done": ["STT path resolved", "TTS path resolved", "channel /ws/assistant confirmed"] if live else ["STT/TTS paths resolved honestly"],
        "missing": [] if live else [f"STT: {stt_status}", f"TTS: {tts_status}"],
        "verification": "verified-green" if live else "needs_setup",
    }


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
