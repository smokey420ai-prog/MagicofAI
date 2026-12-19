"""Voice Core (id ``voice``, #26) — free voice, local-first.

Built on the existing voice scaffolding (``core.voice``): Kokoro TTS
(offline, open-source, commercial-safe), faster-whisper STT (local),
Edge TTS (free, no key, 400+ neural voices), Chatterbox cloning
(MIT, free). Speech-to-speech, narration, captions.

Paths are reported honestly from what is actually installed/configured
right now (``voice.voice_status()`` + import probes) — a path that is
not installed is reported as missing with its install step, never
faked. Voice cloning needs consent (the existing consent gate) and
stays non-commercial per the free plans.
"""
from __future__ import annotations

import db_models as m
from core import voice as voice_mod
from sqlalchemy.orm import Session


def _importable(name: str) -> bool:
    try:
        __import__(name)
        return True
    except Exception:
        return False


def _consent_for_clone(db: Session, user: m.User) -> dict:
    """Cloned-voice consent gate: a revocable consent record must exist
    for the owner before any cloning path is offered."""
    rows = db.query(m.ConsentRecord).filter(
        m.ConsentRecord.user_id == user.id,
        m.ConsentRecord.granted.is_(True),
        m.ConsentRecord.revoked_at.is_(None)).all()
    kinds = {r.kind for r in rows}
    return {"voice_clone": "voice" in kinds,
            "consent_records": len(rows)}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    status = voice_mod.voice_status()
    lowered = prompt.lower()
    kokoro = _importable("kokoro")
    edge_tts = _importable("edge_tts")
    chatterbox = _importable("chatterbox")
    faster_whisper = voice_mod._local_stt_available()
    consent = _consent_for_clone(db, user)
    if "clone" in lowered:
        path = "chatterbox"
        available = chatterbox and consent["voice_clone"]
        detail = ("Chatterbox cloning (MIT, free) from ~7s of audio with emotion control. "
                  "Consent is required and stays non-commercial per the free plans.")
        missing = []
        if not chatterbox:
            missing.append("Chatterbox is not installed (pip install chatterbox-tts) — cloning path unavailable.")
        if not consent["voice_clone"]:
            missing.append("Voice-clone consent is not granted — record consent before cloning (existing consent gate).")
    elif "transcrib" in lowered or "speech to text" in lowered or "stt" in lowered:
        assemblyai = bool(status.get("stt_assemblyai_configured"))
        path = "faster_whisper" if faster_whisper else "assemblyai"
        available = faster_whisper or assemblyai
        detail = ("faster-whisper local speech-to-text (free, offline)."
                  if faster_whisper else
                  "AssemblyAI speech-to-text (free signup credits, finite; "
                  "async jobs with honest pending state).")
        missing = [] if available else ["No STT path configured: install faster-whisper locally or set ASSEMBLYAI_API_KEY (free credits)."]
    else:
        path = "kokoro" if kokoro else ("edge_tts" if edge_tts else "elevenlabs")
        available = kokoro or edge_tts or status.get("tts_connected", False)
        detail = ("Kokoro TTS (offline, 82M params, commercial-safe) preferred; Edge TTS (free, no key, "
                  "400+ voices) as the keyless fallback; ElevenLabs when its key is configured.")
        missing = []
        if not kokoro:
            missing.append("Kokoro is not installed (pip install kokoro soundfile numpy) — local offline TTS unavailable.")
        if not edge_tts:
            missing.append("Edge TTS is not installed (pip install edge-tts) — free keyless TTS unavailable.")
        if not status.get("tts_connected"):
            missing.append("ElevenLabs TTS key is not configured (free plan is non-commercial only).")
    return {
        "voice": {"path": path, "available": bool(available), "consent": consent,
                  "status": status, "paths": {"kokoro": kokoro, "edge_tts": edge_tts,
                                             "chatterbox": chatterbox, "faster_whisper": faster_whisper,
                                             "assemblyai": bool(status.get("stt_assemblyai_configured"))},
                  "detail": detail,
                  "note": "Voice paths are reported from what is actually installed/configured — nothing is faked. Cloning needs consent and stays non-commercial per the free plans."},
        "summary": f"Voice path '{path}' is {'available' if available else 'not available'} ({detail})",
        "done": [f"Voice path '{path}' checked against real installed/configured providers."],
        "missing": missing,
        "verification": "verified-green" if available else "needs_setup",
    }
