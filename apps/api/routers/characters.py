"""Characters — Character Forge / Avatar Maker.

CRUD for original user-created characters plus their character sheets.

- ``appearance`` JSON is the single source of truth for the look (outfit,
  hairstyle, shoes, voice, face, body, skin tone, colors, accessories,
  style preset) and drives the forge preview, the avatar and the sheet.
- ``sheet`` JSON holds the character-sheet data (expressions, phonemes,
  poses, gear, palette, technical specs) as real stored data.
- Tier enforcement (via ``core.plans``, read-only): ``character_forge``
  for all access; per-tier character caps (Starter 5, Creator 21, owner
  unlimited); voice cloning requires the Creator ``voice_cloning``
  feature. Full (advanced) customization is Creator/owner; Starter gets
  the basic set.
- Sheet renders go through the model gateway (``core.gateway.route_job``,
  job_type ``image``) — stub art until an image provider key exists.
"""

from __future__ import annotations

import datetime as dt
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

import db_models as m

from core import character_options, credits, effects, gateway, plans, styles
from core.deps import get_db
from core.ids import as_uuid
from core.security import get_current_user

router = APIRouter(prefix="/characters", tags=["characters"])

# ------------------------------------------------------------------ constants
#: Sheet layout constants (mirror the reference sheet layout; the *data* is
#: per-character, stored on the row — these are only the default slots).
DEFAULT_EXPRESSIONS = ["neutral", "smile", "angry", "focused", "sad", "determined"]
DEFAULT_PHONEMES = ["A", "E", "I", "O", "U", "F/V", "TH", "L", "R", "B/M/P"]
DEFAULT_POSES = ["idle", "walking", "running", "sword draw", "battle stance",
                 "defensive block", "casting command", "kneeling"]
TURNAROUND_VIEWS = ["front", "3/4 right", "side", "back", "3/4 left", "front"]

#: Starter (basic) appearance keys. Anything under ``advanced`` in the
#: appearance payload, and voice cloning, is Creator/owner only.
BASIC_APPEARANCE_KEYS = {
    "style", "face", "body", "skin", "hair", "outfit", "shoes", "colors",
}


def default_appearance() -> dict[str, Any]:
    """Blank-slate appearance (also mirrored in ``apps/web/lib/characters.ts``)."""
    return {
        "style": styles.CINEMATIC_REALISTIC,
        "face": {"shape": "oval", "eyes": "almond", "eye_color": "brown",
                 "eyebrows": "natural", "nose": "straight", "lips": "full",
                 "facial_hair": "none"},
        "body": {"build": "athletic", "height": "average", "posture": "upright"},
        "skin": {"tone": "medium", "tone_hex": "#C68E5E"},
        "hair": {"style": "long wavy", "color": "#2B1B12", "length": "long"},
        "outfit": {"top": "tunic", "bottom": "trousers", "outerwear": "cloak",
                   "color": "#1F1B2E", "material": "leather"},
        "shoes": {"style": "boots", "color": "#1A1512"},
        "colors": {"primary": "#1F1B2E", "secondary": "#6B5B7A",
                   "accent": "#8B5CF6", "hair": "#2B1B12",
                   "skin": "#C68E5E", "outfit": "#1F1B2E"},
        "accessories": [],
        "voice": {"preset": "warm-narrator", "pitch": "medium", "speed": "normal",
                  "clone_voice_id": None, "clone_requested": False},
        "effect": {"id": "cosmic", "intensity": 0.7},
        "advanced": {"rigging": False, "animation_clips": [], "expressions_extra": []},
    }


def default_sheet(appearance: dict[str, Any] | None, name: str) -> dict[str, Any]:
    """Build a sheet from an appearance (palette/gear follow the colors and
    outfit actually chosen — never hardcoded to one character)."""
    app = appearance or {}
    def _dict(v):
        return v if isinstance(v, dict) else {}
    colors = _dict(app.get("colors"))
    outfit = _dict(app.get("outfit"))
    shoes = _dict(app.get("shoes"))
    accessories = app.get("accessories") if isinstance(app.get("accessories"), list) else []
    palette = [
        {"name": "primary", "hex": colors.get("primary", "#1F1B2E")},
        {"name": "secondary", "hex": colors.get("secondary", "#6B5B7A")},
        {"name": "accent", "hex": colors.get("accent", "#8B5CF6")},
        {"name": "hair", "hex": colors.get("hair", "#2B1B12")},
        {"name": "skin", "hex": colors.get("skin", "#C68E5E")},
        {"name": "outfit", "hex": colors.get("outfit", "#1F1B2E")},
    ]
    costume = [
        {"label": (outfit.get("outerwear") or "outerwear").replace("_", " ").title(),
         "note": f"{outfit.get('material', 'cloth')} · {outfit.get('color', '')}".strip()},
        {"label": (outfit.get("top") or "top").replace("_", " ").title(),
         "note": f"{outfit.get('material', 'cloth')} top"},
        {"label": "Belt & straps", "note": "fitted, utility"},
        {"label": "Gloves", "note": "fitted"},
        {"label": (shoes.get("style") or "footwear").replace("_", " ").title(),
         "note": shoes.get("color", "")},
    ]
    gear = [{"name": acc, "detail": "personal gear"} for acc in accessories]
    return {
        "character_name": name,
        "turnaround_views": list(TURNAROUND_VIEWS),
        "expressions": list(DEFAULT_EXPRESSIONS),
        "phonemes": list(DEFAULT_PHONEMES),
        "poses": list(DEFAULT_POSES),
        "costume_details": costume,
        "gear": gear,
        "palette": palette,
        "specs": {
            "game_ready": "optimized topology",
            "pbr_materials": "metal / roughness",
            "rigged": "full body & face",
            "hair": "realistic strands",
            "cloth_simulation": "cape & leather",
            "compatible": "Unreal / Unity / Godot",
        },
    }


# ------------------------------------------------------------------- schemas
class CharacterCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    aliases: list[str] | None = None
    role: str | None = None
    alignment: str | None = None
    affiliation: str | None = None
    backstory: str | None = None
    height: str | None = None
    weight: str | None = None
    build: str | None = None
    age_range: str | None = None
    style_preset: str = styles.CINEMATIC_REALISTIC
    appearance: dict[str, Any] | None = None
    sheet: dict[str, Any] | None = None
    is_public: bool = False


class CharacterUpdate(BaseModel):
    name: str | None = None
    aliases: list[str] | None = None
    role: str | None = None
    alignment: str | None = None
    affiliation: str | None = None
    backstory: str | None = None
    height: str | None = None
    weight: str | None = None
    build: str | None = None
    age_range: str | None = None
    style_preset: str | None = None
    appearance: dict[str, Any] | None = None
    sheet: dict[str, Any] | None = None
    is_public: bool | None = None


class CharacterOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    name: str
    aliases: list[str] | None = None
    role: str | None = None
    alignment: str | None = None
    affiliation: str | None = None
    backstory: str | None = None
    height: str | None = None
    weight: str | None = None
    build: str | None = None
    age_range: str | None = None
    style_preset: str
    appearance: dict[str, Any] | None = None
    sheet: dict[str, Any] | None = None
    is_public: bool
    created_at: dt.datetime
    updated_at: dt.datetime


# ------------------------------------------------------------------- helpers
def _get_or_404(db: Session, user: m.User, character_id: str) -> m.Character:
    try:
        cid = as_uuid(character_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Character not found")
    char = db.query(m.Character).filter(
        m.Character.id == cid, m.Character.user_id == user.id).first()
    if char is None:
        raise HTTPException(status_code=404, detail="Character not found")
    return char


def _check_voice_clone(db: Session, user: m.User, appearance: dict[str, Any] | None) -> None:
    """Voice cloning is Creator-only (plans.voice_cloning)."""
    voice = (appearance or {}).get("voice", {}) or {}
    if not isinstance(voice, dict):
        raise HTTPException(status_code=422, detail="appearance.voice must be an object")
    if voice.get("clone_voice_id") or voice.get("clone_requested"):
        plans.require_feature(db, user, "voice_cloning")


def _check_advanced(db: Session, user: m.User, appearance: dict[str, Any] | None) -> None:
    """Advanced customization (rigging/animation) is Creator/owner only."""
    advanced = (appearance or {}).get("advanced", {}) or {}
    if not isinstance(advanced, dict):
        raise HTTPException(status_code=422, detail="appearance.advanced must be an object")
    if advanced.get("rigging") or advanced.get("animation_clips"):
        plans.require_feature(db, user, "avatar_rigging_animation")


def _check_effect(db: Session, user: m.User, appearance: dict[str, Any] | None) -> None:
    """Signature effects are tier-gated server-side: Starter gets the basic
    set (arcane/fire/ice/nature/cosmic); Creator-only effects need the
    dedicated Creator ``avatar_effects_full`` flag."""
    effect = (appearance or {}).get("effect", {}) or {}
    # Accept both the canonical {"id": ..., "intensity": ...} object the
    # web customizer sends and a bare string id ("cosmic"). A non-object,
    # non-string value is a 422, never an unhandled 500 (Dec 7 verify).
    if isinstance(effect, str):
        effect_id = effect
    elif isinstance(effect, dict):
        effect_id = effect.get("id")
    else:
        raise HTTPException(status_code=422, detail="appearance.effect must be an effect id string or {id, intensity}")
    if not effect_id:
        return
    if not effects.is_valid_effect(effect_id):
        raise HTTPException(status_code=422, detail=f"Unknown effect '{effect_id}'")
    if effects.effect_tier(effect_id) == "creator":
        plans.require_feature(db, user, "avatar_effects_full")


def _check_options(appearance: dict[str, Any] | None) -> None:
    if appearance and appearance.get("options") is not None:
        try:
            appearance["options"] = character_options.validate_options(
                appearance["options"])
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))


def _character_out(char: m.Character) -> dict[str, Any]:
    return CharacterOut.model_validate(char).model_dump(mode="json")


# ------------------------------------------------------------------ endpoints
@router.get("/styles/presets", summary="List image style presets")
def list_style_presets():
    """Style presets from ``core.styles`` (cinematic-realistic, stylized-cartoon)."""
    return {"presets": styles.list_presets()}


@router.get("/effects", summary="List signature effects with availability for the caller")
def list_effects(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The effects library (``core.effects``). ``available`` is computed
    server-side from the caller's tier: Starter sees the basic set,
    Creator/trial/owner see the full library."""
    can_full = plans.has_feature(db, user, "avatar_effects_full")
    out = []
    for effect in effects.list_effects():
        item = dict(effect)
        item["available"] = effect["tier"] == "starter" or can_full
        out.append(item)
    return {"tier": plans.get_user_tier(db, user), "effects": out}


@router.get("/options", summary="Character/companion/avatar options catalog (Cycle 5)")
def character_options_catalog(user: m.User = Depends(get_current_user),
                              db: Session = Depends(get_db)):
    return {"options": character_options.CATALOG,
            "styles": styles.list_presets(),
            "effects": effects.list_effects()}


@router.get("/roster", summary="List the 21-avatar starter roster from the API")
def list_roster(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The 21 V4 starter personalities (§5/§39) as real ``characters``
    rows — the web reads the roster from here, not from a static list.
    All are ORIGINAL designs (no Rick Sanchez / Jon Snow / Michonne
    likenesses). ``Atlas`` (Owner AI Assistant concept) is owner-only:
    non-owners see the other 20."""
    plans.require_feature(db, user, "character_forge")
    # Roster rows are owner-seeded characters carrying a ``roster_id``
    # in their appearance JSON. Filter in Python (not a JSON SQL
    # expression) so sqlite + postgres behave identically.
    rows = db.query(m.Character).order_by(m.Character.created_at.asc()).all()
    roster = [c for c in rows if (c.appearance or {}).get("roster_id")]
    is_owner = plans.is_owner(user)
    out = []
    for char in roster:
        if (char.appearance or {}).get("owner_only") and not is_owner:
            continue
        item = _character_out(char)
        item["roster_id"] = (char.appearance or {}).get("roster_id")
        item["owner_only"] = bool((char.appearance or {}).get("owner_only"))
        out.append(item)
    return {"roster": out, "count": len(out),
            "note": "Original designs only — no copyrighted likenesses."}


@router.get("", response_model=list[CharacterOut])
def list_characters(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "character_forge")
    chars = (db.query(m.Character).filter(m.Character.user_id == user.id)
             .order_by(m.Character.created_at.desc()).all())
    return [_character_out(c) for c in chars]


@router.post("", response_model=CharacterOut, status_code=status.HTTP_201_CREATED)
def create_character(payload: CharacterCreate, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    plans.require_feature(db, user, "character_forge")
    tier = plans.get_user_tier(db, user)
    limit = plans.limits_for_tier(tier).get("characters")
    if limit is not None:
        count = db.query(m.Character).filter(m.Character.user_id == user.id).count()
        if count >= limit:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Character limit reached ({count}/{limit} on the {tier} plan). "
                       "Upgrade to Creator ($10/mo) for up to 21 characters.",
            )
    if payload.style_preset and not styles.is_valid_preset(payload.style_preset):
        raise HTTPException(status_code=422, detail=f"Unknown style_preset '{payload.style_preset}'")
    _check_voice_clone(db, user, payload.appearance)
    _check_advanced(db, user, payload.appearance)
    _check_effect(db, user, payload.appearance)
    _check_options(payload.appearance)
    appearance = payload.appearance or default_appearance()
    appearance.setdefault("style", payload.style_preset)
    appearance.setdefault("effect", effects.default_effect(payload.role))
    char = m.Character(
        user_id=user.id, name=payload.name, aliases=payload.aliases, role=payload.role,
        alignment=payload.alignment, affiliation=payload.affiliation,
        backstory=payload.backstory, height=payload.height, weight=payload.weight,
        build=payload.build, age_range=payload.age_range,
        style_preset=payload.style_preset, appearance=appearance,
        sheet=payload.sheet or default_sheet(appearance, payload.name),
        is_public=payload.is_public,
    )
    db.add(char)
    db.commit()
    db.refresh(char)
    return _character_out(char)


@router.get("/{character_id}", response_model=CharacterOut)
def get_character(character_id: str, user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    return _character_out(_get_or_404(db, user, character_id))


@router.patch("/{character_id}", response_model=CharacterOut)
def update_character(character_id: str, payload: CharacterUpdate,
                     user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "character_forge")
    char = _get_or_404(db, user, character_id)
    if payload.style_preset and not styles.is_valid_preset(payload.style_preset):
        raise HTTPException(status_code=422, detail=f"Unknown style_preset '{payload.style_preset}'")
    _check_voice_clone(db, user, payload.appearance)
    _check_advanced(db, user, payload.appearance)
    _check_effect(db, user, payload.appearance)
    _check_options(payload.appearance)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(char, key, value)
    if payload.appearance is not None and payload.sheet is None:
        # Appearance changed: rebuild the derived sheet slots (palette, gear,
        # costume) so the sheet always matches the current look.
        char.sheet = default_sheet(char.appearance, char.name)
    db.commit()
    db.refresh(char)
    return _character_out(char)


@router.delete("/{character_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_character(character_id: str, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    char = _get_or_404(db, user, character_id)
    db.delete(char)
    db.commit()
    return None


@router.get("/{character_id}/sheet")
def get_character_sheet(character_id: str, user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """The character's sheet data (stored on the row; defaults derived from
    the appearance when the row predates sheets)."""
    char = _get_or_404(db, user, character_id)
    sheet = char.sheet or default_sheet(char.appearance, char.name)
    return {"character_id": str(char.id), "name": char.name,
            "style_preset": char.style_preset, "sheet": sheet,
            "appearance": char.appearance}


@router.post("/{character_id}/sheet/render")
def render_character_sheet(character_id: str, user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    """Request sheet renders (turnaround + expressions) via the model gateway.

    Honest stub until an image provider key exists: the gateway returns a
    ``stub: true`` result and the frontend renders labelled placeholder art.
    """
    char = _get_or_404(db, user, character_id)
    preset = styles.get_preset(char.style_preset) or styles.get_preset(styles.CINEMATIC_REALISTIC)
    base_prompt = (
        f"Character sheet for original character '{char.name}' "
        f"({char.role or 'adventurer'}): 360-degree turnaround, facial expressions, "
        f"action poses, costume detail, color palette"
    )
    prompt = styles.prompt_for(char.style_preset, base_prompt)
    try:
        result = gateway.route_job(db, user, job_type="image", tier="standard",
                                   prompt=prompt, project_id=None, studio="character_forge")
    except gateway.GatewayError as exc:
        raise gateway.to_http_error(exc)
    return {"character_id": str(char.id), "style_preset": preset,
            "negative_prompt": preset["negative_prompt"] if preset else None,
            "gateway": result,
            "note": "Stub render — connect an image provider for real renders. "
                    "The sheet page shows labelled placeholder art until then."}


class CharacterArtIn(BaseModel):
    style: str | None = None  # any preset incl. 2d-* styles
    appearance: str | None = Field(default=None, max_length=500)


@router.post("/{character_id}/art")
def generate_character_art(character_id: str, payload: CharacterArtIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    """Generate character art in any style incl. 2D realistic/cartoon/
    anime/chibi/comic/painterly/pixel via the free FLUX ->
    Pollinations -> AI Horde chain. Saved to Universe (AiCreation)."""
    plans.require_feature(db, user, "character_forge")
    credits.precheck(db, user, "character")
    char = _get_or_404(db, user, character_id)
    style_id = payload.style or char.style_preset or "2d-anime"
    if not styles.is_valid_preset(style_id):
        raise HTTPException(status_code=422, detail=f"Unknown style '{style_id}'")
    appearance = payload.appearance or char.backstory or char.role or char.name
    _opts = (char.appearance or {}).get("options") if isinstance(char.appearance, dict) else None
    _eff = ((char.appearance or {}).get("effect") or {})
    _frag = character_options.prompt_fragment(
        _opts, _eff.get("id") if isinstance(_eff, dict) else _eff)
    prompt = styles.prompt_for(
        style_id, f"{char.name}, {appearance}" + (f", {_frag}" if _frag else ""))
    from core.wallpapers import _fetch_image
    image_bytes, content_type, url, provider, license_ = _fetch_image(prompt, 768, 1024)
    row = m.AiCreation(
        user_id=user.id, kind="character_2d" if style_id.startswith("2d-") else "character_art",
        title=f"{char.name} ({style_id})"[:200], prompt=prompt[:2000],
        style=style_id, aspect="3:4", width=768, height=1024,
        provider=provider, provider_url=url, license=license_,
        content_type=content_type, image_bytes=image_bytes,
        meta={"character_id": str(char.id)})
    db.add(row)
    char.style_preset = style_id
    db.commit()
    db.refresh(row)
    charged = credits.spend(db, user, "character")
    return {"character_id": str(char.id), "creation_id": str(row.id),
            "credits_charged": charged,
            "provider": provider, "style": style_id,
            "image_url": f"/v1/makers/creations/{row.id}/image",
            "sheet_url": f"/characters/{char.id}/sheet", "in_universe": True}



class CharacterShareIn(BaseModel):
    is_public: bool = True
    share_url: str = ""


@router.post("/{character_id}/share")
def share_character(character_id: str, payload: CharacterShareIn,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    """Share/unshare a character (Universe/gallery visibility) and
    return a free QR code for the share link. Nothing is posted to
    external platforms — sharing stays in-app until James approves."""
    plans.require_feature(db, user, "character_forge")
    char = _get_or_404(db, user, character_id)
    char.is_public = payload.is_public
    db.commit()
    qr = None
    if payload.is_public:
        from core import free_tools
        try:
            qr = free_tools.invoke(
                "qr_code",
                {"data": payload.share_url or f"magic-of-ai character {char.name}"}
            )["result"]
        except Exception as exc:  # noqa: BLE001 - honest QR failure
            qr = {"error": f"QR unavailable: {exc}"[:200]}
    return {"character_id": str(char.id), "is_public": char.is_public,
            "in_universe": True, "qr": qr,
            "note": "In-app share only; external posting needs approval."}
