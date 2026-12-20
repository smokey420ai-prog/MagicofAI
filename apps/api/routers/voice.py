"""Voice router — realtime speech scaffolding.

- ``POST /voice/tts`` — text to speech (gateway-routed; real audio only
  when ElevenLabs is configured, labelled stub otherwise).
- ``POST /voice/transcribe`` — audio upload as base64 JSON (no multipart
  dependency); transcribed ONLY via a real STT path (local faster-whisper,
  then AssemblyAI free credits, then OpenAI Whisper), otherwise an honest
  "not connected yet" stub. Never fakes a transcription.
- ``POST /voice/transcribe-url`` — transcribe a public audio URL via
  AssemblyAI (async job polled inside the serverless cap; honest
  pending state with transcript id if unfinished).
- ``GET /voice/transcribe/{transcript_id}`` — poll an AssemblyAI job.
- ``GET /voice/status`` — what is actually connected right now.

Tier enforcement: basic TTS is a Starter feature (``voice_studio_basic``,
capped per day); voice cloning is Creator-only (``voice_cloning``).
"""

from __future__ import annotations

import base64

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import assemblyai, plans, voice
from core.deps import get_db
from core.gateway import GatewayError, to_http_error
from core.providers import ElevenLabsAdapter, ProviderError, ProviderUnavailableError
from core.security import get_current_user

router = APIRouter(prefix="/voice", tags=["voice"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
MIN_CLONE_BYTES = 10_000  # ~1s of compressed speech; ElevenLabs wants ~10s+ of clear audio


class TtsIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    voice_clone: bool = False
    voice_id: str | None = None


@router.get("/status")
def status(user: m.User = Depends(get_current_user)):
    return voice.voice_status()


@router.post("/tts")
def tts(payload: TtsIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "voice_studio_basic")
    if payload.voice_clone:
        plans.require_feature(db, user, "voice_cloning")
    try:
        return voice.synthesize(db, user, payload.text,
                                voice_clone=payload.voice_clone, voice_id=payload.voice_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except GatewayError as exc:
        raise to_http_error(exc)


class TranscribeIn(BaseModel):
    audio_b64: str = Field(min_length=1, description="Base64-encoded audio bytes")
    filename: str = "audio.webm"


@router.post("/transcribe")
def transcribe(
    payload: TranscribeIn,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "voice_studio_basic")
    try:
        data = base64.b64decode(payload.audio_b64, validate=True)
    except Exception:
        raise HTTPException(status_code=422, detail="audio_b64 is not valid base64")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Audio upload is limited to 10 MB")
    if not data:
        raise HTTPException(status_code=422, detail="Empty audio upload")
    return voice.transcribe(data, filename=payload.filename or "audio.webm")


class TranscribeUrlIn(BaseModel):
    audio_url: str = Field(min_length=8, max_length=2048,
                           description="Public http(s) URL of the audio/video to transcribe")


@router.post("/transcribe-url")
def transcribe_url(
    payload: TranscribeUrlIn,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Real AssemblyAI transcription of a public audio URL.

    Async job polled within the serverless cap; if AssemblyAI has not
    finished, returns an honest pending state with the transcript id
    to poll at GET /voice/transcribe/{transcript_id}. Free signup
    credits are finite — exhaustion surfaces as an honest error.
    """
    plans.require_feature(db, user, "voice_studio_basic")
    if not assemblyai.assemblyai_configured():
        raise HTTPException(
            status_code=503,
            detail="Transcription by URL is not configured yet "
                   "(no AssemblyAI API key) — nothing was submitted.")
    try:
        return assemblyai.transcribe_url(payload.audio_url)
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/transcribe/{transcript_id}")
def transcribe_status(
    transcript_id: str,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Poll an AssemblyAI transcript job; honest current status."""
    plans.require_feature(db, user, "voice_studio_basic")
    if not assemblyai.assemblyai_configured():
        raise HTTPException(
            status_code=503,
            detail="AssemblyAI is not configured yet — no job was checked.")
    try:
        return assemblyai.get_transcript(transcript_id)
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


class CloneIn(BaseModel):
    name: str = Field(min_length=1, max_length=100, description="Name for the cloned voice")
    audio_b64: str = Field(min_length=1, description="Base64-encoded voice sample (MP3/WAV, ~10s+ of clear speech)")
    filename: str = "voice-sample.mp3"
    description: str = ""


class CloneOut(BaseModel):
    cloned: bool
    voice_id: str | None = None
    name: str | None = None
    detail: str


@router.get("/clones")
def list_clones(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Cloned voices, read from the durable ``voice_clones`` table —
    a row exists only after ElevenLabs returned a real ``voice_id``.

    With a key configured, the provider's own voice list is included
    separately as ``provider_voices`` (for cross-checking); without a
    key the persisted list is still returned and the detail says the
    provider is not connected. No voices are ever invented.
    """
    plans.require_feature(db, user, "voice_studio_basic")
    rows = (db.query(m.VoiceClone).filter(m.VoiceClone.user_id == user.id)
            .order_by(m.VoiceClone.created_at.desc()).all())
    clones = [{"id": str(r.id), "voice_id": r.voice_id, "name": r.name,
               "provider": r.provider, "is_active": r.is_active,
               "created_at": r.created_at.isoformat() if r.created_at else None}
              for r in rows]
    adapter = ElevenLabsAdapter()
    if not adapter.is_configured():
        return {"cloned": bool(clones), "clones": clones, "voices": [], "stub": True,
                "detail": (f"{len(clones)} persisted cloned voice(s). "
                           "Voice cloning is not connected yet — set ELEVENLABS_API_KEY. "
                           "Cloning also needs a paid ElevenLabs plan; the free plan cannot clone.")}
    try:
        provider_voices = adapter.list_voices()
    except ProviderError as exc:
        raise HTTPException(status_code=502, detail=f"ElevenLabs voice list failed: {exc}")
    return {"cloned": bool(clones), "clones": clones, "voices": provider_voices,
            "stub": False,
            "detail": (f"{len(clones)} persisted cloned voice(s); "
                       f"{len(provider_voices)} voice(s) on the connected ElevenLabs account.")}


@router.post("/clone", response_model=CloneOut)
def clone_voice(
    payload: CloneIn,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Clone a voice from a short audio sample.

    Creator-only (``voice_cloning``) AND ElevenLabs-key-gated AND
    voice-consent-gated (``consent_records`` kind="voice" — revoked
    consent blocks the clone). The ElevenLabs free plan has NO cloning:
    when the provider reports the feature unavailable (401/403) this
    returns an honest 402 explaining a paid ElevenLabs plan is required
    — a cloned voice is NEVER faked. The uploaded sample is sent to
    ElevenLabs only and is not stored. A successful clone is persisted
    in ``voice_clones`` (``GET /voice/clones`` reads from that table).
    """
    plans.require_feature(db, user, "voice_cloning")
    from core import consent as _consent

    _consent.require_active_consent(db, user, "voice")
    try:
        data = base64.b64decode(payload.audio_b64, validate=True)
    except Exception:
        raise HTTPException(status_code=422, detail="audio_b64 is not valid base64")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Audio upload is limited to 10 MB")
    if len(data) < MIN_CLONE_BYTES:
        raise HTTPException(
            status_code=422,
            detail="Voice sample is too short — upload at least ~10 seconds of clear speech "
                   "(ElevenLabs cloning needs a real sample to copy from).")
    adapter = ElevenLabsAdapter()
    if not adapter.is_configured():
        raise HTTPException(
            status_code=503,
            detail="Voice cloning is not connected yet — set ELEVENLABS_API_KEY. "
                   "Note: cloning also needs a paid ElevenLabs plan; the free plan "
                   "(10,000 credits/mo) cannot clone. No voice was created.")
    try:
        record = adapter.create_voice_clone(
            payload.name, [(payload.filename or "voice-sample.mp3", data)],
            description=payload.description or "")
    except ProviderUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except ProviderError as exc:
        msg = str(exc)
        if "401" in msg or "403" in msg:
            raise HTTPException(
                status_code=402,
                detail="ElevenLabs refused the clone (HTTP 401/403): the connected "
                       "ElevenLabs plan cannot clone voices. The free plan has NO "
                       "cloning — a paid ElevenLabs plan is required. No voice was "
                       f"created and nothing was charged here.")
        if "422" in msg:
            raise HTTPException(
                status_code=422,
                detail=f"ElevenLabs rejected the voice sample: {msg[:300]}")
        raise HTTPException(status_code=502, detail=f"ElevenLabs clone failed: {msg[:300]}")
    voice_id = record.get("voice_id")
    if not voice_id:
        raise HTTPException(
            status_code=502,
            detail="ElevenLabs did not return a voice id — no cloned voice was created.")
    # Persist the clone: the durable record of this provider voice_id.
    # Idempotent on voice_id (unique) — a re-delivered success reuses
    # the existing row instead of duplicating it.
    existing = db.query(m.VoiceClone).filter(m.VoiceClone.voice_id == voice_id).first()
    if existing is None:
        db.add(m.VoiceClone(user_id=user.id, voice_id=voice_id,
                            name=payload.name, provider="elevenlabs"))
        db.commit()
    return CloneOut(
        cloned=True, voice_id=voice_id, name=payload.name,
        detail=f"Real cloned voice created via ElevenLabs (voice_id {voice_id}) "
               "and saved to your cloned voices. Use this voice_id for TTS. "
               "Cloned voices are a paid ElevenLabs feature.",
    )


class TalkIn(BaseModel):
    """Talk-to-talk (speech-to-speech) everywhere — Dec 19, 2026."""
    text: str | None = Field(default=None, max_length=4000)
    audio_b64: str | None = None
    filename: str = "audio.webm"
    context: str = Field(default="app", max_length=200)
    agent_name: str = Field(default="Gody", max_length=80)
    companion_id: str | None = None
    speak: bool = True


@router.post("/talk")
def talk(payload: TalkIn, user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """One talk-to-talk turn: (audio -> AssemblyAI STT) -> reply via
    gateway/companion memory -> ElevenLabs TTS audio. Browser speech
    recognition/TTS are client fallbacks when cloud returns no text/audio.
    Credits: the gateway chat job charges 1 credit; TTS here does not
    double-charge. Honest errors, never faked transcription/audio."""
    plans.require_feature(db, user, "speech_to_speech")
    heard = (payload.text or "").strip()
    stt = None
    if not heard and payload.audio_b64:
        try:
            data = base64.b64decode(payload.audio_b64, validate=True)
        except Exception:
            raise HTTPException(status_code=422, detail="audio_b64 is not valid base64")
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Audio upload is limited to 10 MB")
        stt = voice.transcribe(data, filename=payload.filename or "audio.webm")
        heard = (stt.get("text") or "").strip()
        if not heard:
            return {"heard": None, "reply": None, "audio_b64": None, "stt": stt,
                    "detail": stt.get("detail") or "I couldn't hear that — try again closer to the mic."}
    if not heard:
        raise HTTPException(status_code=422, detail="Say something or send text.")

    voice_preset = None
    if payload.companion_id:
        from routers.companions import _companion_of, _get as _get_companion, companion_reply
        plans.require_feature(db, user, "ai_3d_companions")
        char = _get_companion(db, user, payload.companion_id)
        voice_preset = (_companion_of(char) or {}).get("voice")
        out = companion_reply(db, user, char, heard)
        reply = out["reply"]
    else:
        from core import gateway as _gw
        from core.gateway import GatewayError as _GE, to_http_error as _to_http
        prompt = (
            f"You are {payload.agent_name}, the voice assistant inside Magic of AI "
            f"(current screen/context: {payload.context}). You are an AI, never claim "
            "to be human. Answer helpfully in 1-4 spoken sentences, conversational, "
            f"no markdown lists. User said: {heard}")
        from core import credits as _credits
        _mark = _credits.pending_mark(db)
        try:
            result = _gw.route_job(db, user, job_type="chat", tier="standard", prompt=prompt)
        except _GE as exc:
            _credits.refund_since(db, user, _mark, "gateway_job",
                                  "gateway failure")
            raise _to_http(exc)
        if result.get("stub"):
            _credits.refund_since(db, user, _mark, "gateway_job",
                                  "model stub — no real reply")
        reply = (result.get("output") or "").strip() or "I'm here — say that again and I'll help."

    audio_b64 = None
    tts_detail = "Speech output off for this turn."
    if payload.speak:
        try:
            tts = voice.synthesize(db, user, reply[:1000], charge_credits=False,
                                   voice_preset=voice_preset)
            audio_b64 = tts.get("audio_b64")
            tts_detail = tts.get("detail")
        except Exception as exc:  # honest degrade to browser TTS
            tts_detail = f"Cloud voice unavailable ({exc}); browser voice fallback."
    return {"heard": heard, "reply": reply, "audio_b64": audio_b64,
            "audio_format": "mp3" if audio_b64 else None,
            "stt": stt, "tts_detail": tts_detail,
            "agent_name": payload.agent_name, "context": payload.context,
            "voice_preset": voice_preset}
