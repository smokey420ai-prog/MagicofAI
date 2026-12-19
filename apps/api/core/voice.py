"""Realtime speech-to-speech scaffolding (Part XIV §77).

Voice-in / voice-out pipeline over ``/ws/assistant``:

- TTS: text is routed through the model gateway (``voice`` job type) so
  cost/tiers are enforced the same as every other generation. When the
  gateway is in stub mode the response is honestly labelled stub and no
  audio is faked. When ``ELEVENLABS_API_KEY`` is set, a real ElevenLabs
  TTS call is attempted and its MP3 returned as base64; a failed call
  degrades to the labelled stub instead of failing the reply.
- STT: audio is transcribed ONLY through a real path, in this order:
  1. local faster-whisper (MIT) when the ``faster-whisper`` package is
     installed — fully local, free, no key; the tiny model downloads
     once from Hugging Face on first use;
  2. AssemblyAI when ``ASSEMBLYAI_API_KEY`` is set (free signup
     credits, finite; async job polled inside the serverless cap,
     honest pending state with transcript id if unfinished —
     core/assemblyai.py, wired Dec 19, 2026);
  3. OpenAI Whisper when ``OPENAI_API_KEY`` is set;
  4. otherwise an honest "voice input not connected yet" response.
  (Dec 10, 2026: the Groq Whisper path was removed — Groq dropped
  entirely per owner direction. No Groq STT here.)
  A transcription is never fabricated.
- TTS: ElevenLabs when ``ELEVENLABS_API_KEY`` is set. Local Kokoro-82M
  (Apache 2.0) is the documented next step for fully-local TTS — it is
  NOT wired yet because it needs numpy/soundfile, which are not installed
  in this environment (see ``voice_status()``); install with
  ``pip install kokoro soundfile numpy`` and wire a ``_kokoro_tts`` helper.

No credentials are read from any store — environment variables only.
"""

from __future__ import annotations

import base64
import re

from sqlalchemy.orm import Session

import db_models as m

from . import gateway

ELEVENLABS_TTS_URL = "https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
OPENAI_TRANSCRIPTIONS_URL = "https://api.openai.com/v1/audio/transcriptions"
DEFAULT_ELEVENLABS_VOICE_ID = "EXAVITQu4vr4xnSDxMaL"  # ElevenLabs "Sarah" — a PREMADE voice.
# The previous default ("Rachel", 21m00Tcm4TlvDq8ikWAM) is a LIBRARY voice:
# free accounts get HTTP 402 "Free users cannot use library voices via the
# API" for it (verified live Dec 10, 2026). Premade voices work on the free
# plan. _elevenlabs_tts also falls back to the first premade voice if a
# 402 is ever returned for the default again.
MAX_TTS_CHARS = 1000


def _env(name: str) -> str:
    """Process env first, then the pydantic settings (.env file) — see
    ``core.config.env_or_setting``. A key that lives only in the
    repo-root .env must still reach voice (Dec 10, 2026: the live
    ElevenLabs key was invisible here until this fallback)."""
    from core.config import env_or_setting

    return env_or_setting(name)


def _local_stt_available() -> bool:
    """Is faster-whisper importable in this environment?"""
    try:
        import faster_whisper  # noqa: F401
        return True
    except Exception:
        return False


def voice_status() -> dict:
    """What is actually connected right now (no secrets in the output)."""
    tts_key = bool(_env("ELEVENLABS_API_KEY"))
    stt_key = bool(_env("OPENAI_API_KEY"))
    assemblyai_key = bool(_env("ASSEMBLYAI_API_KEY"))
    local_stt = _local_stt_available()
    stt_provider = ("faster-whisper-local" if local_stt
                    else ("assemblyai" if assemblyai_key
                          else ("openai-whisper" if stt_key else None)))
    return {
        "tts_connected": tts_key,
        "tts_provider": "elevenlabs" if tts_key else "elevenlabs-stub",
        "tts_local_available": False,
        "tts_local_note": "Local Kokoro-82M TTS is not wired yet (needs kokoro + soundfile + numpy). "
                          "Install with: pip install kokoro soundfile numpy",
        "stt_connected": stt_key or local_stt or assemblyai_key,
        "stt_provider": stt_provider,
        "stt_local_available": local_stt,
        "stt_assemblyai_configured": assemblyai_key,
        "note": (
            "Real voice needs ELEVENLABS_API_KEY (TTS) and a speech-to-text path: "
            "local faster-whisper (pip install faster-whisper), ASSEMBLYAI_API_KEY "
            "(free credits), or OPENAI_API_KEY (Whisper STT). "
            "Without them, replies are text-only and voice calls return labelled stubs."
            if not (tts_key or local_stt) else "Voice input connected."
            if local_stt and not tts_key else "Voice fully connected."
        ),
    }


def split_sentences(text: str) -> list[str]:
    """Split reply text into speakable sentences for streaming TTS."""
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", text.strip()) if p.strip()]
    return parts or ([text.strip()] if text.strip() else [])


def _first_premade_voice_id(key: str) -> str | None:
    """First premade voice on the account (GET /v1/voices). Premade voices
    work on the free plan; library voices return 402 for free accounts."""
    import httpx

    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.get("https://api.elevenlabs.io/v1/voices",
                              headers={"xi-api-key": key})
        if resp.status_code != 200:
            return None
        for v in resp.json().get("voices", []) or []:
            if v.get("category") == "premade" and v.get("voice_id"):
                return v["voice_id"]
    except Exception:
        return None
    return None


def _elevenlabs_tts(text: str, voice_id: str) -> bytes | None:
    """Real ElevenLabs TTS call. Returns MP3 bytes or None on any failure.

    If the voice is a library voice on a free account, ElevenLabs returns
    402 paid_plan_required — retry once with the first premade voice on
    the account (they work on the free plan)."""
    import httpx

    key = _env("ELEVENLABS_API_KEY")
    if not key:
        return None
    try:
        with httpx.Client(timeout=30.0) as client:
            resp = client.post(
                ELEVENLABS_TTS_URL.format(voice_id=voice_id),
                headers={"xi-api-key": key, "Content-Type": "application/json",
                         "Accept": "audio/mpeg"},
                json={"text": text, "model_id": "eleven_multilingual_v2",
                      "voice_settings": {"stability": 0.5, "similarity_boost": 0.75}},
            )
            if resp.status_code == 402:
                fallback = _first_premade_voice_id(key)
                if fallback and fallback != voice_id:
                    resp = client.post(
                        ELEVENLABS_TTS_URL.format(voice_id=fallback),
                        headers={"xi-api-key": key, "Content-Type": "application/json",
                                 "Accept": "audio/mpeg"},
                        json={"text": text, "model_id": "eleven_multilingual_v2",
                              "voice_settings": {"stability": 0.5, "similarity_boost": 0.75}},
                    )
        if resp.status_code != 200:
            return None
        return resp.content or None
    except Exception:
        return None


def synthesize(
    db: Session,
    user: m.User,
    text: str,
    voice_clone: bool = False,
    voice_id: str | None = None,
) -> dict:
    """Text -> speech. Gateway-routed (tier + cost ledger); real audio only
    when ElevenLabs is configured, labelled stub otherwise."""
    text = (text or "").strip()
    if not text:
        raise ValueError("text must not be empty")
    if voice_clone:
        from . import consent as _consent
        from . import plans

        plans.require_feature(db, user, "voice_cloning")
        # Cloned-voice use is consent-gated: revoked voice consent
        # blocks TTS with a cloned voice (V4 §10.2/§41.3).
        _consent.require_active_consent(db, user, "voice")
    text = text[:MAX_TTS_CHARS]

    # Gateway call: enforces the voice tier gate + daily budget/quota and
    # records the would-be cost, even while the provider is a stub.
    result = gateway.route_job(
        db, user, job_type="voice", tier="standard", prompt=text, voice_clone=voice_clone,
    )
    audio_b64: str | None = None
    provider = result["provider"]
    audio = _elevenlabs_tts(text, voice_id or DEFAULT_ELEVENLABS_VOICE_ID) if _env("ELEVENLABS_API_KEY") else None
    if audio:
        audio_b64 = base64.b64encode(audio).decode("ascii")
        provider = "elevenlabs"
    return {
        "stub": audio_b64 is None,
        "provider": provider,
        "model": result["model"],
        "text": text,
        "audio_b64": audio_b64,
        "audio_format": "mp3" if audio_b64 else None,
        "voice_clone": voice_clone,
        "sentences": split_sentences(text),
        "detail": (
            "Voice output not connected yet — set ELEVENLABS_API_KEY to enable real "
            "text-to-speech. No audio was generated; the text reply is real."
            if audio_b64 is None else "Real ElevenLabs audio."
        ),
    }


def _local_stt_transcribe(audio_bytes: bytes, filename: str) -> str | None:
    """Local faster-whisper transcription. Returns text, or None when the
    package is missing or the call fails (caller degrades honestly)."""
    import os as _os
    import tempfile

    try:
        from faster_whisper import WhisperModel
    except Exception:
        return None
    suffix = _os.path.splitext(filename or "audio.webm")[1] or ".webm"
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name
        model = WhisperModel("tiny", device="cpu", compute_type="int8")
        segments, _info = model.transcribe(tmp_path)
        text = " ".join(seg.text.strip() for seg in segments).strip()
        return text or None
    except Exception:
        return None
    finally:
        if tmp_path:
            try:
                _os.unlink(tmp_path)
            except Exception:
                pass


def transcribe(audio_bytes: bytes, filename: str = "audio.webm") -> dict:
    """Audio -> text, ONLY via a real STT path. Never fakes a transcription."""
    if not audio_bytes:
        return {"transcribed": False, "text": None,
                "detail": "No audio was received."}
    # 1) local faster-whisper (free, no key)
    local_text = _local_stt_transcribe(audio_bytes, filename)
    if local_text:
        return {"transcribed": True, "text": local_text, "stub": False,
                "provider": "faster-whisper-local",
                "detail": "Real local faster-whisper transcription."}
    # 2) AssemblyAI (free signup credits, finite; async job polled
    # within the serverless cap — honest pending state, never faked).
    if _env("ASSEMBLYAI_API_KEY"):
        from core import assemblyai

        try:
            result = assemblyai.transcribe_bytes(audio_bytes, poll_budget_s=35)
        except RuntimeError as exc:
            result = {"transcribed": False, "pending": False,
                      "detail": f"{exc}; no text was produced."}
        if result.get("transcribed") or result.get("pending"):
            return result
        # Completed-empty / error / exhausted credits: fall through to
        # Whisper if configured, else report AssemblyAI's honest error.
        if not _env("OPENAI_API_KEY"):
            return {"transcribed": False, "text": None, "stub": False,
                    "provider": "assemblyai",
                    "transcript_id": result.get("transcript_id"),
                    "status": result.get("status"),
                    "detail": result.get("detail")
                    or "AssemblyAI produced no text."}
    # 3) OpenAI Whisper (paid, key-gated). (Dec 10, 2026: the Groq Whisper
    # path was removed — Groq dropped entirely per owner direction.)
    key = _env("OPENAI_API_KEY")
    if not key:
        return {
            "transcribed": False,
            "text": None,
            "stub": True,
            "detail": "Voice input not connected yet — no speech-to-text provider is "
                      "configured. Install faster-whisper locally (pip install faster-whisper), "
                      "set ASSEMBLYAI_API_KEY (free credits), or set OPENAI_API_KEY "
                      "to enable Whisper transcription. "
                      "No transcription was attempted and none is shown.",
        }
    import httpx

    try:
        with httpx.Client(timeout=120.0) as client:
            resp = client.post(
                OPENAI_TRANSCRIPTIONS_URL,
                headers={"Authorization": f"Bearer {key}"},
                files={"file": (filename, audio_bytes)},
                data={"model": "whisper-1"},
            )
        if resp.status_code != 200:
            return {"transcribed": False, "text": None, "stub": True,
                    "detail": f"Whisper transcription failed (HTTP {resp.status_code}); no text was produced."}
        text = (resp.json().get("text") or "").strip()
        return {"transcribed": bool(text), "text": text or None, "stub": False,
                "provider": "openai-whisper",
                "detail": "Real Whisper transcription." if text else "Whisper returned no text."}
    except Exception as exc:  # noqa: BLE001 - degrade to honest stub
        return {"transcribed": False, "text": None, "stub": True,
                "detail": f"Whisper transcription errored ({exc}); no text was produced."}
