"""Image style presets for character + assistant renders.

Import-safe: plain data, no side effects, no provider calls. The model
gateway (``apps/api/core/gateway.py``, owned by a parallel worker) imports
these presets to build render prompts; this module never calls a provider.

Two canonical presets:
- ``cinematic-realistic`` — generated characters, matching the character
  sheet look: cinematic lighting, realistic detail, filmic color. This is
  also the look of the on-screen assistant: the realistic Magic of AI
  wizard (weathered face, grey beard, starry hat, violet robes, glowing
  orb staff).
- ``stylized-cartoon`` — mascot / sticker art: bold outlines, flat-shaded
  cartoon, Galaxy violet/cyan/pink glow. NOT the on-screen assistant
  (he follows the realistic wizard look since Dec 7, 2026).

Pricing is unchanged ($5 Starter / $10 Creator / owner free); presets are
not a paid feature — both are available on every tier that can generate.
"""

from __future__ import annotations

from typing import Any

#: Canonical preset ids. Keep in sync with the web ``style`` field on
#: ``Character.appearance`` and with ``apps/web/lib/characters.ts``.
CINEMATIC_REALISTIC = "cinematic-realistic"
STYLIZED_CARTOON = "stylized-cartoon"

STYLE_PRESETS: dict[str, dict[str, Any]] = {
    CINEMATIC_REALISTIC: {
        "id": CINEMATIC_REALISTIC,
        "name": "Cinematic Realistic",
        "description": (
            "Film-still character renders: cinematic lighting, realistic skin "
            "and fabric detail, filmic color grade. Use for generated "
            "characters and character sheets (360° turnaround, expressions, "
            "poses)."
        ),
        "use_for": ["character", "character_sheet", "turnaround", "expression", "pose"],
        "prompt_suffix": (
            "cinematic film still, dramatic studio lighting, realistic detail, "
            "filmic color grade, shallow depth of field, high-end character "
            "concept art, dark cosmic background with subtle violet nebula glow"
        ),
        "negative_prompt": (
            "cartoon, flat shading, outline, low detail, blurry, deformed hands, "
            "extra fingers, watermark, text, logo"
        ),
        "recommended_aspect": "3:4 portrait for turnaround cells, 1:1 for expressions",
        "recommended_model_notes": (
            "fal.ai flux-pro (reasoning tier) or flux-schnell (standard); "
            "stability sd3-large as fallback. No provider keys are connected "
            "yet — renders return labelled stub art until one is."
        ),
        "palette_hint": ["#0a0a12", "#7c3aed", "#a855f7", "#22d3ee"],
    },
    STYLIZED_CARTOON: {
        "id": STYLIZED_CARTOON,
        "name": "Stylized Cartoon",
        "description": (
            "Bold-outline flat-shaded cartoon mascot / sticker art: "
            "Galaxy violet/cyan/pink glow rim, starfield-friendly colors, "
            "friendly exaggerated proportions. For mascot and sticker "
            "renders — the on-screen assistant himself follows the "
            "realistic Magic of AI wizard look (cinematic-realistic)."
        ),
        "use_for": ["mascot", "avatar", "sticker"],
        "prompt_suffix": (
            "stylized cartoon character, bold clean outlines, flat cel shading, "
            "friendly exaggerated proportions, glowing violet and cyan rim light, "
            "deep-space starfield background, nebula gradient, Galaxy AI style"
        ),
        "negative_prompt": (
            "photorealistic, realistic skin texture, horror, gore, blurry, "
            "deformed hands, extra fingers, watermark, text, logo"
        ),
        "recommended_aspect": "1:1 for the assistant bust, 3:4 for full body",
        "recommended_model_notes": (
            "fal.ai flux-schnell (standard) for the flat cartoon look; "
            "stability sdxl-turbo (efficient) as fallback. The on-screen "
            "assistant is the procedural Three.js wizard, not a generated "
            "image — this preset is for mascot and sticker art."
        ),
        "palette_hint": ["#8b5cf6", "#22d3ee", "#e879f9", "#05060f"],
    },
}

# --- 2D character/companion styles (Dec 20, 2026 owner direction) ---
# Any realism: realistic / cartoon / anime + chibi / comic / painterly
# / pixel. Same preset shape; generated via the FLUX -> Pollinations
# -> AI Horde chain (core/wallpapers._fetch_image).
TWO_D_STYLES: dict[str, dict[str, Any]] = {
    "2d-realistic": ("2D Realistic", "semi-realistic 2D digital painting, detailed shading, lifelike proportions, character concept art, clean background"),
    "2d-cartoon": ("2D Cartoon", "bold-outline 2D cartoon, flat cel shading, expressive, vibrant colors, clean background"),
    "2d-anime": ("2D Anime", "anime illustration, detailed eyes, clean line art, cel shading, vibrant hair, clean background"),
    "2d-chibi": ("2D Chibi", "chibi character, tiny body, huge head, kawaii, soft pastel, clean background"),
    "2d-comic": ("2D Comic", "comic book ink outlines, halftone dots, bold colors, dynamic pose, clean background"),
    "2d-painterly": ("2D Painterly", "painterly digital art, visible brushstrokes, rich color, storybook illustration, clean background"),
    "2d-pixel": ("2D Pixel", "detailed pixel art character sprite, retro game style, crisp pixels, clean background"),
}
for _sid, (_name, _suffix) in TWO_D_STYLES.items():
    STYLE_PRESETS[_sid] = {
        "id": _sid, "name": _name,
        "description": f"{_name} character/companion art.",
        "use_for": ["character_2d", "companion_2d", "character_sheet"],
        "prompt_suffix": _suffix + ", full body, centered, Galaxy violet nebula accents",
        "negative_prompt": "3d render, photorealistic photo, blurry, deformed hands, extra fingers, watermark, text, logo",
        "recommended_aspect": "3:4 portrait",
        "recommended_model_notes": "Cloudflare FLUX -> Pollinations -> AI Horde free chain.",
        "palette_hint": ["#7c3aed", "#22d3ee", "#e879f9", "#05060f"],
    }

# --- Cycle 5 extra styles: 3D + themed looks for characters/avatars ---
# (Gody himself stays cinematic-realistic, never 3D.)
EXTRA_STYLES: dict[str, dict[str, Any]] = {
    "3d-render": ("3D Render", "3d", "polished 3D character render, soft studio lighting, detailed materials, game-ready character, clean background"),
    "3d-anime": ("3D Anime", "3d", "3D anime character render, cel-shaded 3D, expressive eyes, clean background"),
    "3d-chibi": ("3D Chibi", "3d", "cute 3D chibi character render, tiny body, huge head, soft pastel, clean background"),
    "realistic-portrait": ("Realistic Portrait", "realistic", "photorealistic portrait, natural skin texture, cinematic light, shallow depth of field"),
    "watercolor": ("Watercolor", "2d", "delicate watercolor illustration, soft pigment bleeds, storybook character, clean background"),
    "neon-cyberpunk": ("Neon Cyberpunk", "cartoon", "neon cyberpunk character, glowing violet and cyan rim light, futuristic streetwear, dark city glow"),
    "dark-fantasy": ("Dark Fantasy", "realistic", "dark fantasy character concept art, moody candlelight, ornate armor, painterly realism"),
    "solarpunk": ("Solarpunk", "cartoon", "solarpunk character, lush greenery, warm sunlight, hopeful eco-future clothing, vibrant"),
    "retro-80s": ("Retro 80s", "cartoon", "retro 1980s cartoon character, bold outlines, chrome and neon palette, VHS glow"),
    "stained-glass": ("Stained Glass", "2d", "stained glass window character art, jewel tones, leaded outlines, radiant backlight"),
}
for _sid, (_name, _dim, _suffix) in EXTRA_STYLES.items():
    STYLE_PRESETS[_sid] = {
        "id": _sid, "name": _name, "dimension": _dim,
        "description": f"{_name} character/companion/avatar art (Cycle 5).",
        "use_for": ["character", "companion", "avatar", "character_sheet"],
        "prompt_suffix": _suffix + ", full body, centered, Galaxy violet nebula accents",
        "negative_prompt": "blurry, deformed hands, extra fingers, watermark, text, logo",
        "recommended_aspect": "3:4 portrait",
        "recommended_model_notes": "Cloudflare FLUX -> Pollinations -> AI Horde free chain.",
        "palette_hint": ["#7c3aed", "#22d3ee", "#e879f9", "#05060f"],
    }


def list_presets() -> list[dict[str, Any]]:
    """All presets, in canonical order."""
    return [dict(p) for p in STYLE_PRESETS.values()]


def get_preset(preset_id: str) -> dict[str, Any] | None:
    """One preset by id, or ``None`` when unknown (callers 404 then)."""
    preset = STYLE_PRESETS.get(preset_id)
    return dict(preset) if preset else None


def is_valid_preset(preset_id: str) -> bool:
    return preset_id in STYLE_PRESETS


def prompt_for(preset_id: str, base_prompt: str) -> str:
    """Append a preset's prompt suffix to a base prompt (gateway helper)."""
    preset = STYLE_PRESETS.get(preset_id)
    if preset is None:
        return base_prompt
    return f"{base_prompt}, {preset['prompt_suffix']}"
