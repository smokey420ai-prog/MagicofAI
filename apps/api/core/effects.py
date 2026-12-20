"""Character signature effects library.

Import-safe: plain data, no side effects, no provider calls. The
characters router imports this to validate the effect stored on a
character and to gate Creator-only effects server-side; the web app
mirrors the list (``apps/web/lib/characters.ts``) for rendering and
offline fallback, and fetches ``GET /characters/effects`` for the
per-user availability flags.

The wizard's arcane effect is #1 — the reference standard: glowing
aura, swirling magic, sparkles, runes, orb glow (violet/cyan). Every
other effect follows that same style, matched to its archetype.

Tiers (unchanged pricing: $5 Starter / $10 Creator / owner free):
- ``starter`` effects: arcane, fire, ice, nature, cosmic.
- ``creator`` effects: the other twelve — enforced server-side in the
  characters router via the dedicated ``avatar_effects_full`` Creator
  flag (``core.plans`` helpers).
"""

from __future__ import annotations

from typing import Any

EFFECTS: list[dict[str, Any]] = [
    {
        "id": "arcane",
        "name": "Arcane",
        "description": "The wizard's signature: glowing violet aura, swirling magic, sparkles, runes and orb glow.",
        "tier": "starter",
        "archetypes": ["wizard", "mage", "sorcerer", "warlock", "arcane"],
        "colors": {"aura": "#8B5CF6", "primary": "#A855F7", "secondary": "#22D3EE", "glow": "#7C3AED"},
        "particles": {"kind": "sparkle", "motion": "swirl", "count": 14},
        "swirl": True,
    },
    {
        "id": "fire",
        "name": "Fire",
        "description": "Embers rising through a warm flame aura — for warriors, smiths and hot tempers.",
        "tier": "starter",
        "archetypes": ["warrior", "smith", "berserker", "knight"],
        "colors": {"aura": "#F97316", "primary": "#FB923C", "secondary": "#EF4444", "glow": "#EA580C"},
        "particles": {"kind": "ember", "motion": "rise", "count": 14},
        "swirl": False,
    },
    {
        "id": "ice",
        "name": "Ice",
        "description": "Falling crystals and frost mist in pale cyan — cold, precise, unhurried.",
        "tier": "starter",
        "archetypes": ["frost", "winter", "ranger", "assassin"],
        "colors": {"aura": "#67E8F9", "primary": "#A5F3FC", "secondary": "#FFFFFF", "glow": "#0891B2"},
        "particles": {"kind": "crystal", "motion": "fall", "count": 12},
        "swirl": False,
    },
    {
        "id": "nature",
        "name": "Nature",
        "description": "Drifting leaves, petals and fireflies — druids, rangers and wild hearts.",
        "tier": "starter",
        "archetypes": ["druid", "ranger", "elf", "gardener", "wild"],
        "colors": {"aura": "#4ADE80", "primary": "#86EFAC", "secondary": "#F9A8D4", "glow": "#16A34A"},
        "particles": {"kind": "leaf", "motion": "drift", "count": 12},
        "swirl": False,
    },
    {
        "id": "cosmic",
        "name": "Cosmic",
        "description": "Twinkling stars over a violet nebula — cartographers, dreamers and star-born.",
        "tier": "starter",
        "archetypes": ["cartographer", "star", "dreamer", "astral", "cosmic"],
        "colors": {"aura": "#A855F7", "primary": "#E9D5FF", "secondary": "#22D3EE", "glow": "#6D28D9"},
        "particles": {"kind": "star", "motion": "flicker", "count": 16},
        "swirl": True,
    },
    {
        "id": "holy",
        "name": "Holy Radiance",
        "description": "Radiant gold light and falling white feathers — paladins, clerics and healers.",
        "tier": "creator",
        "archetypes": ["paladin", "cleric", "healer", "priest", "angel"],
        "colors": {"aura": "#FBBF24", "primary": "#FDE68A", "secondary": "#FFFFFF", "glow": "#D97706"},
        "particles": {"kind": "feather", "motion": "fall", "count": 12},
        "swirl": False,
    },
    {
        "id": "lightning",
        "name": "Lightning",
        "description": "Crackling arcs and electric sparks — engineers, stormcallers and the very fast.",
        "tier": "creator",
        "archetypes": ["engineer", "storm", "sky", "inventor", "speed"],
        "colors": {"aura": "#FACC15", "primary": "#FEF08A", "secondary": "#67E8F9", "glow": "#A16207"},
        "particles": {"kind": "arc", "motion": "flicker", "count": 14},
        "swirl": False,
    },
    {
        "id": "shadow",
        "name": "Shadow",
        "description": "Dark wisps and purple smoke curling upward — rogues, spies and night folk.",
        "tier": "creator",
        "archetypes": ["rogue", "spy", "night", "thief", "assassin"],
        "colors": {"aura": "#7E22CE", "primary": "#C084FC", "secondary": "#1E1B4B", "glow": "#4C1D95"},
        "particles": {"kind": "wisp", "motion": "rise", "count": 12},
        "swirl": False,
    },
    {
        "id": "water",
        "name": "Water",
        "description": "Rising bubbles and flowing streams — sailors, tidecallers and the calm.",
        "tier": "creator",
        "archetypes": ["sailor", "pirate", "sea", "tide", "fisher"],
        "colors": {"aura": "#38BDF8", "primary": "#BAE6FD", "secondary": "#22D3EE", "glow": "#0284C7"},
        "particles": {"kind": "bubble", "motion": "rise", "count": 14},
        "swirl": False,
    },
    {
        "id": "earth",
        "name": "Earth",
        "description": "Stone dust, drifting spores and green vines — wardens, builders and the grounded.",
        "tier": "creator",
        "archetypes": ["warden", "builder", "smith", "stone", "guardian"],
        "colors": {"aura": "#A16207", "primary": "#D6A756", "secondary": "#4ADE80", "glow": "#78350F"},
        "particles": {"kind": "dust", "motion": "drift", "count": 12},
        "swirl": False,
    },
    {
        "id": "bloodmoon",
        "name": "Bloodmoon",
        "description": "Deep red glow and slow embers under a dark moon — hunters, cursed bloodlines, the feared.",
        "tier": "creator",
        "archetypes": ["hunter", "vampire", "cursed", "blood", "moon"],
        "colors": {"aura": "#DC2626", "primary": "#FCA5A5", "secondary": "#7F1D1D", "glow": "#991B1B"},
        "particles": {"kind": "ember", "motion": "rise", "count": 12},
        "swirl": False,
    },
    {
        "id": "aurora",
        "name": "Aurora",
        "description": "Ribbons of green and violet light drifting like the northern sky — seers and sky-watchers.",
        "tier": "creator",
        "archetypes": ["seer", "oracle", "sky", "north", "aurora"],
        "colors": {"aura": "#34D399", "primary": "#6EE7B7", "secondary": "#A78BFA", "glow": "#059669"},
        "particles": {"kind": "ribbon", "motion": "drift", "count": 10},
        "swirl": False,
    },
    {
        "id": "void",
        "name": "Void",
        "description": "Stars spiralling into a dark heart — voidwalkers and those who stare back.",
        "tier": "creator",
        "archetypes": ["void", "voidwalker", "abyss", "dark"],
        "colors": {"aura": "#6D28D9", "primary": "#C4B5FD", "secondary": "#0F0A1E", "glow": "#4C1D95"},
        "particles": {"kind": "star", "motion": "swirl", "count": 14},
        "swirl": True,
    },
    {
        "id": "crystal",
        "name": "Crystal",
        "description": "Faceted crystal shards refracting rainbow light — gem-cutters, seers and the precise.",
        "tier": "starter",
        "archetypes": ["crystal", "gem", "seer", "jeweler"],
        "colors": {"aura": "#E0E7FF", "primary": "#C7D2FE", "secondary": "#F9A8D4", "glow": "#818CF8"},
        "particles": {"kind": "crystal", "motion": "drift", "count": 12},
        "swirl": False,
    },
    {
        "id": "gold",
        "name": "Gold",
        "description": "Molten gold sparks and a royal golden aura — champions, merchants and the triumphant.",
        "tier": "creator",
        "archetypes": ["gold", "champion", "merchant", "royal", "king", "queen"],
        "colors": {"aura": "#F59E0B", "primary": "#FCD34D", "secondary": "#FFF7ED", "glow": "#B45309"},
        "particles": {"kind": "sparkle", "motion": "rise", "count": 14},
        "swirl": True,
    },
    {
        "id": "prism",
        "name": "Prism",
        "description": "Rainbow light bending through a prism aura — artists, illusionists and the joyful.",
        "tier": "creator",
        "archetypes": ["prism", "artist", "illusionist", "rainbow"],
        "colors": {"aura": "#E879F9", "primary": "#F0ABFC", "secondary": "#67E8F9", "glow": "#A21CAF"},
        "particles": {"kind": "sparkle", "motion": "flicker", "count": 16},
        "swirl": True,
    },
    {
        "id": "thorn",
        "name": "Thorn",
        "description": "Dark vines and rose thorns curling through green mist — gardeners of dangerous places.",
        "tier": "creator",
        "archetypes": ["thorn", "rose", "vine", "briar"],
        "colors": {"aura": "#166534", "primary": "#4ADE80", "secondary": "#E11D48", "glow": "#14532D"},
        "particles": {"kind": "leaf", "motion": "swirl", "count": 12},
        "swirl": True,
    },
    {
        "id": "venom",
        "name": "Venom",
        "description": "Acid-green bubbles and drifting spores — alchemists, swamp witches and the toxic.",
        "tier": "creator",
        "archetypes": ["alchemist", "witch", "swamp", "poison", "venom"],
        "colors": {"aura": "#84CC16", "primary": "#BEF264", "secondary": "#166534", "glow": "#4D7C0F"},
        "particles": {"kind": "bubble", "motion": "rise", "count": 12},
        "swirl": False,
    },
]

#: Effect ids included in Starter ($5/mo). Everything else is Creator.
STARTER_EFFECT_IDS: frozenset[str] = frozenset(
    e["id"] for e in EFFECTS if e["tier"] == "starter"
)


def list_effects() -> list[dict[str, Any]]:
    """All effects, arcane first, in canonical order."""
    return [dict(e) for e in EFFECTS]


def get_effect(effect_id: str) -> dict[str, Any] | None:
    for effect in EFFECTS:
        if effect["id"] == effect_id:
            return dict(effect)
    return None


def is_valid_effect(effect_id: str) -> bool:
    return get_effect(effect_id) is not None


def effect_tier(effect_id: str) -> str | None:
    effect = get_effect(effect_id)
    return effect["tier"] if effect else None


def suggest_effect_for(role: str | None, backstory: str | None = None) -> str:
    """Sensible default effect for a character archetype (user-changeable)."""
    haystack = f"{role or ''} {backstory or ''}".lower()
    for effect in EFFECTS:
        if any(word in haystack for word in effect["archetypes"]):
            return effect["id"]
    return "cosmic"


def default_effect(role: str | None = None) -> dict[str, Any]:
    return {"id": suggest_effect_for(role), "intensity": 0.7}
