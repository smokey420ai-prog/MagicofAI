"""AI 3D Companions (Dec 19, 2026 — owner direction).

Real feature: pick/customize a companion (name, personality, voice,
effect, 3D form/colors), saved as a real Character row (so it appears
in Character Forge + Universe Library), chat with it through the model
gateway, per-companion memory persisted on the row's sheet JSON.
Tier: Creator+/trial full (``ai_3d_companions``), owner unlimited.
Honest: the web 3D view is stylized real-time three.js primitives with
idle animation + orbit/zoom + effect aura — not rigged photoreal.
"""
from __future__ import annotations

import datetime as dt
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import character_options, credits, effects, gateway, plans, styles
from core.deps import get_db
from core.gateway import GatewayError, to_http_error
from core.ids import as_uuid
from core.security import get_current_user

router = APIRouter(prefix="/v1/companions", tags=["companions"])

FORMS = character_options.FORMS
VOICES = character_options.VOICES
PERSONALITIES = character_options.PERSONALITIES

CATALOG = [
    # v45 (James, Dec 28, 2026): public guide is the user's own AI
    # assistant avatar + companion; orb-galaxy emblem, no character guide.
    {"id": "avatar-assistant", "name": "Your AI Assistant Avatar", "form": "explorer", "personality": "wise", "voice": "warm-narrator",
     "effect": "cosmic", "role": "Avatar Assistant", "look": "living-avatar",
     "tagline": "Your fully customizable avatar assistant, first wrist-phone contact.",
     "colors": {"primary": "#4c1d95", "accent": "#22d3ee"}},
    {"id": "nova", "name": "Nova", "form": "explorer", "personality": "curious", "voice": "bright-hero",
     "effect": "cosmic", "role": "Galaxy Guide", "tagline": "Star-chart navigator, always asking what's next.",
     "colors": {"primary": "#1e3a8a", "accent": "#a855f7"}},
    {"id": "titan", "name": "Titan", "form": "guardian", "personality": "loyal", "voice": "deep-commander",
     "effect": "earth", "role": "Guardian", "tagline": "Steady hands for big builds.",
     "colors": {"primary": "#44403c", "accent": "#f59e0b"}},
    {"id": "ember", "name": "Ember", "form": "sprite", "personality": "playful", "voice": "playful-scout",
     "effect": "fire", "role": "Creative Companion", "tagline": "Sparks first, polish later.",
     "colors": {"primary": "#7c2d12", "accent": "#fb923c"}},
    {"id": "sage", "name": "Sage", "form": "scholar", "personality": "calm", "voice": "soft-storyteller",
     "effect": "nature", "role": "Mentor", "tagline": "Slow down. The answer is usually the second question.",
     "colors": {"primary": "#14532d", "accent": "#4ade80"}},
    {"id": "aurora", "name": "Aurora", "form": "explorer", "personality": "warm", "voice": "soft-storyteller",
     "effect": "aurora", "role": "Calm Guide", "tagline": "Breathe. Begin again.",
     "colors": {"primary": "#134e4a", "accent": "#2dd4bf"}},
    {"id": "onyx", "name": "Onyx", "form": "guardian", "personality": "bold", "voice": "deep-commander",
     "effect": "shadow", "role": "Cyber Guardian", "tagline": "Locked down. Checked twice.",
     "colors": {"primary": "#111827", "accent": "#22d3ee"}},
    {"id": "skyra", "name": "Skyra", "form": "dragon_rider", "personality": "bold", "voice": "bright-hero",
     "effect": "lightning", "role": "Dragon Rider", "tagline": "Ride the night sky, chase the storm.",
     "colors": {"primary": "#312e81", "accent": "#e879f9"}},
]


def _companion_of(char: m.Character) -> dict[str, Any] | None:
    app = char.appearance or {}
    if not isinstance(app, dict):
        return None
    comp = app.get("companion3d") or app.get("companion2d")
    return comp if isinstance(comp, dict) else None


def _out(char: m.Character) -> dict[str, Any]:
    comp = _companion_of(char) or {}
    sheet = char.sheet or {}
    memory = sheet.get("companion_memory", []) if isinstance(sheet, dict) else []
    return {
        "id": str(char.id), "name": char.name, "role": char.role,
        "backstory": char.backstory,
        "form": comp.get("form", "wizard"),
        "personality": comp.get("personality", "warm"),
        "voice": comp.get("voice", "warm-narrator"),
        "effect": comp.get("effect", "arcane"),
        "colors": comp.get("colors", {"primary": "#4c1d95", "accent": "#22d3ee"}),
        "mode": comp.get("mode", "3d"),
        "style": comp.get("style"),
        "appearance": comp.get("appearance"),
        "art": comp.get("art"),
        "options": comp.get("options", {}),
        "is_public": bool(char.is_public),
        "memory_count": len(memory),
        "memory": memory[-20:],
        "created_at": char.created_at.isoformat() if char.created_at else None,
        "in_universe": True,
        "note": ("2D companion art generated in your chosen style; chat + talk-to-talk with memory."
                 if comp.get("mode") == "2d" else
                 "Stylized real-time 3D companion (three.js primitives, idle animation, orbit/zoom, effect aura) — not rigged photoreal."),
    }


def _get(db: Session, user: m.User, companion_id: str) -> m.Character:
    try:
        cid = as_uuid(companion_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Companion not found")
    char = (db.query(m.Character)
            .filter(m.Character.id == cid, m.Character.user_id == user.id).first())
    if char is None or _companion_of(char) is None:
        raise HTTPException(status_code=404, detail="Companion not found")
    return char


@router.get("/catalog")
def catalog(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {
        "companions": CATALOG, "forms": list(FORMS), "voices": list(VOICES),
        "personalities": list(PERSONALITIES),
        "effects": [{"id": e["id"], "name": e["name"], "tier": e["tier"]} for e in effects.list_effects()],
        "modes": ["3d", "2d"],
        "options": character_options.CATALOG,
        "styles_all": [{"id": k, "name": v["name"],
                        "dimension": v.get("dimension", "2d")}
                       for k, v in styles.STYLE_PRESETS.items()],
        "styles_2d": [{"id": k, "name": v[0]} for k, v in styles.TWO_D_STYLES.items()],
        "unlocked": plans.has_feature(db, user, "ai_3d_companions"),
        "tier_note": "AI 3D + 2D Companions are full on Creator ($10/mo), Pro, Studio, Universe ($70/mo, everything), the 7-day free trial, and owner (unlimited).",
    }


@router.get("")
def list_companions(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (db.query(m.Character).filter(m.Character.user_id == user.id)
            .order_by(m.Character.created_at.desc()).all())
    return {"companions": [_out(r) for r in rows if _companion_of(r)],
            "unlocked": plans.has_feature(db, user, "ai_3d_companions")}


class CompanionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    form: str = "wizard"
    personality: str = "warm"
    voice: str = "warm-narrator"
    effect: str = "arcane"
    role: str | None = Field(default=None, max_length=120)
    backstory: str | None = Field(default=None, max_length=2000)
    colors: dict[str, str] | None = None
    mode: str = "3d"  # "3d" | "2d" (Dec 20, 2026)
    style: str | None = None  # 2D style preset id
    appearance: str | None = Field(default=None, max_length=500)
    options: dict | None = None  # pose/outfit/traits/memory (Cycle 5)
    is_public: bool = False  # share to Universe/gallery


@router.post("", status_code=201)
def create_companion(payload: CompanionCreate,
                     user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "ai_3d_companions")
    if payload.form not in FORMS:
        raise HTTPException(status_code=422, detail=f"form must be one of {list(FORMS)}")
    if payload.personality not in PERSONALITIES:
        raise HTTPException(status_code=422, detail=f"personality must be one of {list(PERSONALITIES)}")
    if payload.voice not in VOICES:
        raise HTTPException(status_code=422, detail=f"voice must be one of {list(VOICES)}")
    if not effects.is_valid_effect(payload.effect):
        raise HTTPException(status_code=422, detail="Unknown effect")
    if payload.mode not in ("3d", "2d"):
        raise HTTPException(status_code=422, detail="mode must be '3d' or '2d'")
    style_2d = payload.style or "2d-anime"
    if payload.mode == "2d" and style_2d not in styles.TWO_D_STYLES:
        raise HTTPException(status_code=422,
                            detail=f"style must be one of {list(styles.TWO_D_STYLES)}")
    # Character cap still applies (Creator 21, owner unlimited).
    if not plans.is_owner(user):
        limit = plans.LIMITS.get(plans.get_user_tier(db, user), {}).get("characters")
        count = db.query(m.Character).filter(m.Character.user_id == user.id).count()
        if limit is not None and count >= limit:
            raise HTTPException(status_code=403,
                                detail=f"Character limit reached ({limit} on your plan).")
    try:
        options = character_options.validate_options(payload.options)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    colors = {"primary": "#4c1d95", "accent": "#22d3ee"}
    if payload.colors:
        for k in ("primary", "accent"):
            v = payload.colors.get(k)
            if isinstance(v, str) and v.startswith("#") and len(v) == 7:
                colors[k] = v
    char = m.Character(
        user_id=user.id, name=payload.name.strip(),
        role=payload.role or ("AI 2D Companion" if payload.mode == "2d" else "AI 3D Companion"),
        backstory=payload.backstory or f"{payload.name} — a {payload.personality} AI {payload.mode.upper()} companion in Magic of AI.",
        style_preset=style_2d if payload.mode == "2d" else "cinematic-realistic",
        appearance={
            ("companion2d" if payload.mode == "2d" else "companion3d"): {
                "mode": payload.mode, "style": style_2d if payload.mode == "2d" else None,
                "appearance": payload.appearance,
                "form": payload.form, "personality": payload.personality,
                "voice": payload.voice, "effect": payload.effect, "colors": colors,
                "options": options},
            "voice": {"preset": payload.voice, "pitch": "medium", "speed": "normal",
                      "clone_voice_id": None, "clone_requested": False},
            "effect": {"id": payload.effect, "intensity": 0.8},
            "colors": {"primary": colors["primary"], "accent": colors["accent"]},
        },
        sheet={"companion_memory": [
            {"role": "memory_fact", "content": f}
            for f in options.get("memory_facts", [])]},
        is_public=payload.is_public,
    )
    db.add(char)
    db.commit()
    db.refresh(char)
    return _out(char)


class CompanionChat(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


def companion_reply(db: Session, user: m.User, char: m.Character, message: str) -> dict[str, Any]:
    """Chat with memory; gateway-routed (1 credit via gateway_job)."""
    comp = _companion_of(char) or {}
    sheet = dict(char.sheet or {})
    memory = list(sheet.get("companion_memory", []))
    recent = "\n".join(f"{t.get('role')}: {t.get('content')}" for t in memory[-10:])
    prompt = (
        f"You are {char.name}, an AI 3D companion in Magic of AI. Role: {char.role}. "
        f"Personality: {comp.get('personality', 'warm')}. "
        f"Traits: {', '.join((comp.get('options') or {}).get('traits', [])) or 'none set'}. "
        f"Catchphrase: {(comp.get('options') or {}).get('catchphrase') or 'none'}. "
        f"Backstory: {char.backstory or ''} "
        "You are an AI companion, never claim to be human. Reply in character, warmly and "
        "concisely (2-5 sentences unless asked for more). Remember the conversation below.\n"
        f"Conversation so far:\n{recent or '(new conversation)'}\nUser: {message}\n{char.name}:"
    )
    try:
        result = gateway.route_job(db, user, job_type="chat", tier="standard", prompt=prompt)
    except GatewayError as exc:
        raise to_http_error(exc)
    # Stub reply: gateway never charged it (charge on real success).
    reply = (result.get("output") or "").strip()
    if not reply:
        reply = f"I'm {char.name} — my voice is warming up. Try asking me again in a moment."
    now = dt.datetime.now(dt.timezone.utc).isoformat()
    memory = (memory + [{"role": "user", "content": message, "at": now},
                        {"role": "companion", "content": reply, "at": now}])[-40:]
    sheet["companion_memory"] = memory
    char.sheet = sheet
    db.commit()
    return {"reply": reply, "companion": _out(char), "stub": bool(result.get("stub")),
            "voice_preset": comp.get("voice", "warm-narrator"),
            "provider": None if not plans.is_owner(user) else result.get("provider")}


@router.post("/{companion_id}/chat")
def chat_companion(companion_id: str, payload: CompanionChat,
                   user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "ai_3d_companions")
    credits.precheck(db, user, "companion_art")
    char = _get(db, user, companion_id)
    return companion_reply(db, user, char, payload.message.strip())


@router.get("/{companion_id}")
def get_companion(companion_id: str,
                  user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _out(_get(db, user, companion_id))


class CompanionUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    form: str | None = None
    personality: str | None = None
    voice: str | None = None
    effect: str | None = None
    role: str | None = Field(default=None, max_length=120)
    backstory: str | None = Field(default=None, max_length=2000)
    colors: dict[str, str] | None = None
    options: dict | None = None
    is_public: bool | None = None


@router.patch("/{companion_id}")
def update_companion(companion_id: str, payload: CompanionUpdate,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "ai_3d_companions")
    char = _get(db, user, companion_id)
    if payload.form is not None and payload.form not in FORMS:
        raise HTTPException(status_code=422, detail=f"form must be one of {list(FORMS)}")
    if payload.personality is not None and payload.personality not in PERSONALITIES:
        raise HTTPException(status_code=422, detail=f"personality must be one of {list(PERSONALITIES)}")
    if payload.voice is not None and payload.voice not in VOICES:
        raise HTTPException(status_code=422, detail=f"voice must be one of {list(VOICES)}")
    if payload.effect is not None and not effects.is_valid_effect(payload.effect):
        raise HTTPException(status_code=422, detail="Unknown effect")
    if payload.name is not None:
        char.name = payload.name.strip()
    if payload.role is not None:
        char.role = payload.role
    if payload.backstory is not None:
        char.backstory = payload.backstory
    if payload.is_public is not None:
        char.is_public = payload.is_public
    appearance = dict(char.appearance or {})
    mode_key = "companion2d" if appearance.get("companion2d") else "companion3d"
    comp = dict(appearance.get(mode_key) or {})
    for field in ("form", "personality", "voice", "effect"):
        value = getattr(payload, field)
        if value is not None:
            comp[field] = value
    if payload.colors:
        colors = dict(comp.get("colors") or {})
        for k in ("primary", "accent"):
            v = payload.colors.get(k)
            if isinstance(v, str) and v.startswith("#") and len(v) == 7:
                colors[k] = v
        comp["colors"] = colors
        appearance["colors"] = colors
    if payload.options is not None:
        try:
            comp["options"] = character_options.validate_options(payload.options)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))
    appearance[mode_key] = comp
    if payload.voice is not None:
        voice_cfg = dict(appearance.get("voice") or {})
        voice_cfg["preset"] = payload.voice
        appearance["voice"] = voice_cfg
    if payload.effect is not None:
        appearance["effect"] = {"id": payload.effect, "intensity": 0.8}
    char.appearance = appearance
    db.commit()
    db.refresh(char)
    return _out(char)


@router.delete("/{companion_id}", status_code=204)
def delete_companion(companion_id: str,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    char = _get(db, user, companion_id)
    db.delete(char)
    db.commit()
    return None


class CompanionArtIn(BaseModel):
    style: str | None = None
    appearance: str | None = Field(default=None, max_length=500)


@router.post("/{companion_id}/art")
def generate_companion_art(companion_id: str, payload: CompanionArtIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    """Generate 2D companion art in the chosen style (any realism)
    via the free FLUX -> Pollinations -> AI Horde chain. Saved as an
    AiCreation (Universe) + on the companion; charge only on success."""
    plans.require_feature(db, user, "ai_3d_companions")
    char = _get(db, user, companion_id)
    comp = dict(_companion_of(char) or {})
    style_id = payload.style or comp.get("style") or "2d-anime"
    if not styles.is_valid_preset(style_id):
        raise HTTPException(status_code=422,
                            detail=f"style must be one of {list(styles.STYLE_PRESETS)}")
    appearance = payload.appearance or comp.get("appearance") or char.backstory or char.name
    prompt = styles.prompt_for(
        style_id,
        f"{char.name}, {comp.get('personality', 'warm')} companion, {appearance}, "
        + character_options.prompt_fragment(comp.get("options"),
                                            comp.get("effect", "arcane")))
    from core.wallpapers import _fetch_image
    image_bytes, content_type, url, provider, license_ = _fetch_image(prompt, 768, 1024)
    row = m.AiCreation(
        user_id=user.id, kind="companion_2d", title=f"{char.name} ({style_id})"[:200],
        prompt=prompt[:2000], style=style_id, aspect="3:4", width=768, height=1024,
        provider=provider, provider_url=url, license=license_,
        content_type=content_type, image_bytes=image_bytes,
        meta={"companion_id": str(char.id), "mode": "2d"})
    db.add(row)
    appearance_cfg = dict(char.appearance or {})
    comp.update({"mode": "2d", "style": style_id, "appearance": appearance,
                 "art": {"creation_id": str(row.id), "provider": provider,
                         "style": style_id}})
    appearance_cfg["companion2d"] = comp
    char.appearance = appearance_cfg
    char.style_preset = style_id
    db.commit()
    db.refresh(row)
    charged = credits.spend(db, user, "companion_art")
    return {"companion": _out(char), "creation_id": str(row.id),
            "credits_charged": charged,
            "provider": provider, "style": style_id,
            "image_url": f"/v1/makers/creations/{row.id}/image",
            "in_universe": True}
