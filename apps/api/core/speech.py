"""Speech for every agent, assistant, and the brain (Dec 13, 2026).

Owner direction: all agents, all AI assistants, and even the AI brain
can do speech-to-speech or text-to-speech.

Design (free paths first, honest labels, no fake audio):
- Every speaker (Gody, companions, member agents, the builder team,
  the brain/cores) has a voice profile: a distinct browser/Edge voice
  name + rate/pitch, and an ElevenLabs premade-voice path when the key
  is connected (per-profile speed/stability; owner can assign a real
  ElevenLabs voice id per speaker from the owner page).
- ``speak`` returns real MP3 (base64) when ElevenLabs is connected;
  otherwise it returns a labelled browser-speech instruction
  (``speechSynthesis`` voice/rate/pitch) so the client speaks with the
  device's free voices — never silent fake audio.
- ``speech_to_speech`` transcribes through the real STT path
  (faster-whisper local / Whisper key-gated; browser recognition
  transcript accepted from the client), replies in the speaker's
  persona through the real gateway, then speaks the reply.
- Permissions: regular users only ever hear Gody, their own companions
  and their own member agents. Builder-team/brain/core voices are
  owner-only, enforced here server-side. ElevenLabs cloning stays
  paid-gated with the voice-consent gate (unchanged, in core.voice).
"""

from __future__ import annotations

import base64

from fastapi import HTTPException
from sqlalchemy.orm import Session

import db_models as m

from . import plans, v11, voice

#: Voice profiles. ``browser_voice`` is a speechSynthesis/Edge voice
#: name hint (clients pick the closest installed voice); ``rate`` and
#: ``pitch`` differentiate speakers on every path.
VOICE_PROFILES: dict[str, dict] = {
    "gody": {"label": "Gody (wizard assistant)", "browser_voice": "Microsoft Christopher Online (Natural) - English (United States)",
             "rate": 0.92, "pitch": 0.8, "persona": "Gody, the wise wizard assistant of Magic of AI"},
    "brain": {"label": "AI Brain / Motherboard", "browser_voice": "Microsoft Eric Online (Natural) - English (United States)",
              "rate": 0.95, "pitch": 0.6, "persona": "the Magic of AI brain, speaking for its 72 cores"},
    "builder": {"label": "Builder Agent", "browser_voice": "Microsoft Guy Online (Natural) - English (United States)",
                "rate": 1.0, "pitch": 0.9, "persona": "the Builder Agent who implements Magic of AI features"},
    "tester": {"label": "Tester / QA Agent", "browser_voice": "Microsoft Aria Online (Natural) - English (United States)",
               "rate": 1.02, "pitch": 1.0, "persona": "the Tester/QA Agent who runs Magic of AI tests and reports failures honestly"},
    "researcher": {"label": "Researcher Agent", "browser_voice": "Microsoft Jenny Online (Natural) - English (United States)",
                   "rate": 0.98, "pitch": 1.05, "persona": "the Researcher Agent who researches AI improvements for Magic of AI"},
    "designer": {"label": "Designer Agent", "browser_voice": "Microsoft Michelle Online (Natural) - English (United States)",
                 "rate": 0.96, "pitch": 1.1, "persona": "the Designer Agent who guards the Galaxy theme of Magic of AI"},
    "release": {"label": "Release Agent", "browser_voice": "Microsoft Roger Online (Natural) - English (United States)",
                "rate": 0.94, "pitch": 0.85, "persona": "the Release Agent who tracks Magic of AI launch readiness"},
    "learning": {"label": "Learning Agent", "browser_voice": "Microsoft Ava Online (Natural) - English (United States)",
                 "rate": 0.97, "pitch": 1.0, "persona": "the Learning Agent who distills lessons into the Magic of AI memory banks"},
    "ops": {"label": "Ops / Health Agent", "browser_voice": "Microsoft Brian Online (Natural) - English (United States)",
            "rate": 1.0, "pitch": 0.85, "persona": "the Ops/Health Agent who watches Magic of AI key health, evals and errors and queues fixes"},
    "promo": {"label": "Promo Agent", "browser_voice": "Microsoft Emma Online (Natural) - English (United States)",
              "rate": 1.03, "pitch": 1.1, "persona": "the Promo Agent who drafts Magic of AI promotion copy for owner approval and never posts"},
    "finance": {"label": "Finance-watch Agent", "browser_voice": "Microsoft Andrew Online (Natural) - English (United States)",
                "rate": 0.95, "pitch": 0.8, "persona": "the Finance-watch Agent who reports Magic of AI revenue and costs read-only and never moves money"},
    "support": {"label": "Support Agent", "browser_voice": "Microsoft Sonia Online (Natural) - English (United States)",
                "rate": 0.98, "pitch": 1.05, "persona": "the Support Agent who drafts Magic of AI support replies for owner review"},
    "nova": {"label": "Nova — Idea Agent", "browser_voice": "Microsoft Aria Online (Natural) - English (United States)",
             "rate": 1.02, "pitch": 1.15, "persona": "Nova, the Idea Agent who researches trends and pitches ranked ideas for Magic of AI"},
    "security": {"label": "Security Agent", "browser_voice": "Microsoft Christopher Online (Natural) - English (United States)",
                 "rate": 0.95, "pitch": 0.75, "persona": "the Security Agent who audits Magic of AI owner gating and approval bounds"},
    "data": {"label": "Data Agent", "browser_voice": "Microsoft Eric Online (Natural) - English (United States)",
             "rate": 0.98, "pitch": 0.9, "persona": "the Data Agent who watches Magic of AI database and backup health"},
    "seo": {"label": "SEO Agent", "browser_voice": "Microsoft Jenny Online (Natural) - English (United States)",
            "rate": 1.0, "pitch": 1.05, "persona": "the SEO Agent who audits Magic of AI discoverability"},
    "voice_ops": {"label": "Voice Agent", "browser_voice": "Microsoft Ava Online (Natural) - English (United States)",
                  "rate": 0.97, "pitch": 1.1, "persona": "the Voice Agent who checks Magic of AI speech health"},
    "media": {"label": "Media Agent", "browser_voice": "Microsoft Emma Online (Natural) - English (United States)",
              "rate": 1.0, "pitch": 1.05, "persona": "the Media Agent who checks Magic of AI image/video/music pipelines"},
    "marketplace": {"label": "Marketplace Agent", "browser_voice": "Microsoft Andrew Online (Natural) - English (United States)",
                    "rate": 0.98, "pitch": 0.9, "persona": "the Marketplace Agent who watches Magic of AI marketplace health read-only"},
    "community": {"label": "Community Agent", "browser_voice": "Microsoft Sonia Online (Natural) - English (United States)",
                  "rate": 0.99, "pitch": 1.05, "persona": "the Community Agent who watches Magic of AI social safety signals"},
    "docs": {"label": "Docs Agent", "browser_voice": "Microsoft Michelle Online (Natural) - English (United States)",
             "rate": 0.98, "pitch": 1.0, "persona": "the Docs Agent who keeps Magic of AI documentation current"},
    "growth": {"label": "Growth Agent", "browser_voice": "Microsoft Brian Online (Natural) - English (United States)",
               "rate": 1.0, "pitch": 0.9, "persona": "the Growth Agent who reports Magic of AI aggregate growth read-only"},
    "companion": {"label": "Companion (default)", "browser_voice": "Microsoft Ana Online (Natural) - English (United States)",
                  "rate": 1.0, "pitch": 1.15, "persona": "a friendly AI companion inside Magic of AI"},
    "member_agent": {"label": "My Agent (default)", "browser_voice": "Microsoft Davis Online (Natural) - English (United States)",
                     "rate": 1.0, "pitch": 0.95, "persona": "a personal AI agent inside Magic of AI"},
}

OWNER_ONLY_SPEAKERS = {"brain", "builder", "tester", "researcher", "designer", "release",
                       "learning", "ops", "promo", "finance", "support", "nova",
                       "security", "data", "seo", "voice_ops", "media",
                       "marketplace", "community", "docs", "growth"}


def _assignments(db: Session) -> dict:
    row = db.query(m.SystemSetting).filter(
        m.SystemSetting.key == "voice_assignments").first()
    return dict(row.value or {}) if row else {}


def profile_for(db: Session, speaker: str) -> dict:
    base = VOICE_PROFILES.get(speaker) or VOICE_PROFILES["member_agent"]
    assigned = _assignments(db).get(speaker) or {}
    return {**base, "speaker": speaker,
            "elevenlabs_voice_id": assigned.get("elevenlabs_voice_id"),
            "browser_voice": assigned.get("browser_voice") or base["browser_voice"],
            "rate": assigned.get("rate", base["rate"]),
            "pitch": assigned.get("pitch", base["pitch"])}


def check_speaker(db: Session, user: m.User, speaker: str) -> str:
    """Resolve + authorize a speaker. Returns the profile key.

    Member agents: ``member-agent:<id>`` must belong to the caller.
    Companions: ``companion:<anything>`` uses the companion profile.
    Builder/brain/core speakers are owner-only (403 for members)."""
    if speaker.startswith("member-agent:"):
        agent_id = speaker.split(":", 1)[1]
        v11.own_agent(db, user, agent_id)  # 404 cross-user
        return "member_agent"
    if speaker.startswith("companion"):
        return "companion"
    if speaker.startswith("core-") or speaker in OWNER_ONLY_SPEAKERS:
        if not plans.is_owner(user):
            raise HTTPException(status_code=403,
                                detail="That voice belongs to the owner-only AI team.")
        return "brain" if speaker.startswith("core-") else speaker
    if speaker == "gody":
        return "gody"
    raise HTTPException(status_code=422, detail=f"Unknown speaker '{speaker}'.")


def speak(db: Session, user: m.User, speaker: str, text: str) -> dict:
    """Text-to-speech for any authorized speaker. Real MP3 when
    ElevenLabs is connected; labelled browser-speech fallback else."""
    key = check_speaker(db, user, speaker)
    profile = profile_for(db, key)
    text = (text or "").strip()[:1000]
    if not text:
        raise HTTPException(status_code=422, detail="text must not be empty")
    result = voice.synthesize(
        db, user, text,
        voice_id=profile.get("elevenlabs_voice_id") or voice.DEFAULT_ELEVENLABS_VOICE_ID)
    return {
        "speaker": speaker, "profile": key, "label": profile["label"],
        "text": text,
        "audio_b64": result.get("audio_b64"),
        "audio_format": result.get("audio_format"),
        "provider": result.get("provider"),
        "stub": bool(result.get("stub")),
        "browser_speech": {
            "voice_name": profile["browser_voice"],
            "rate": profile["rate"], "pitch": profile["pitch"],
        },
        "detail": ("Real ElevenLabs audio in this speaker's voice."
                   if result.get("audio_b64") else
                   "No server voice connected — speak with the device's free "
                   "browser voice using browser_speech settings. No audio faked."),
    }


def speech_to_speech(db: Session, user: m.User, speaker: str,
                     audio_b64: str | None = None,
                     transcript: str | None = None) -> dict:
    """Speech-to-speech: hear (real STT or client browser-recognition
    transcript), reply in persona via the real gateway, speak it."""
    key = check_speaker(db, user, speaker)
    profile = profile_for(db, key)
    heard = (transcript or "").strip()
    stt_provider = "browser-recognition" if heard else None
    if not heard and audio_b64:
        try:
            raw = base64.b64decode(audio_b64)
        except Exception:
            raise HTTPException(status_code=422, detail="audio_b64 is not valid base64")
        heard_result = voice.transcribe(raw)
        if not heard_result.get("transcribed"):
            return {"speaker": speaker, "heard": None, "reply": None,
                    "stub": True, "detail": heard_result.get("detail"),
                    "browser_speech": {"voice_name": profile["browser_voice"],
                                       "rate": profile["rate"], "pitch": profile["pitch"]}}
        heard = heard_result["text"]
        stt_provider = heard_result.get("provider")
    if not heard:
        raise HTTPException(
            status_code=422,
            detail="Send audio_b64 or a browser-recognition transcript.")
    prompt = (f"You are {profile['persona']}. The user just said by voice: "
              f"\"{heard[:1000]}\"\nReply helpfully in 1-3 spoken sentences. "
              f"Plain spoken words only, no markdown.")
    reply, provider, model = v11.real_text(db, user, prompt)
    spoken = speak(db, user, speaker, reply)
    return {"speaker": speaker, "heard": heard, "stt_provider": stt_provider,
            "reply": reply, "provider": provider, "model": model,
            "audio_b64": spoken["audio_b64"], "audio_format": spoken["audio_format"],
            "stub": spoken["stub"], "browser_speech": spoken["browser_speech"],
            "detail": spoken["detail"]}


def voice_catalog(db: Session, user: m.User) -> dict:
    owner = plans.is_owner(user)
    speakers = []
    for key, base in VOICE_PROFILES.items():
        if key in OWNER_ONLY_SPEAKERS and not owner:
            continue
        p = profile_for(db, key)
        speakers.append({"speaker": key, "label": p["label"],
                         "browser_voice": p["browser_voice"],
                         "rate": p["rate"], "pitch": p["pitch"],
                         "elevenlabs_voice_assigned": bool(p.get("elevenlabs_voice_id")),
                         "owner_only": key in OWNER_ONLY_SPEAKERS})
    return {"speakers": speakers, "status": voice.voice_status(),
            "note": "Every agent, assistant and the brain can speak. "
                    "Server audio is real ElevenLabs when connected; "
                    "otherwise the device's free browser voice speaks."}


def assign_voice(db: Session, speaker: str, elevenlabs_voice_id: str | None = None,
                 browser_voice: str | None = None, rate: float | None = None,
                 pitch: float | None = None) -> dict:
    if speaker not in VOICE_PROFILES:
        raise HTTPException(status_code=422, detail=f"Unknown speaker '{speaker}'.")
    row = db.query(m.SystemSetting).filter(
        m.SystemSetting.key == "voice_assignments").first()
    value = dict(row.value or {}) if row else {}
    entry = dict(value.get(speaker) or {})
    for k, v in (("elevenlabs_voice_id", elevenlabs_voice_id),
                 ("browser_voice", browser_voice), ("rate", rate), ("pitch", pitch)):
        if v is not None:
            entry[k] = v
    value[speaker] = entry
    if row is None:
        db.add(m.SystemSetting(key="voice_assignments", value=value,
                               description="Owner-assigned voices per speaker"))
    else:
        row.value = value
    db.commit()
    return {"speaker": speaker, "profile": profile_for(db, speaker)}
