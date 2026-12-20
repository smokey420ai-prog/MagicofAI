"""Character Forge / Companion Maker / Avatar Maker options (Cycle 5).

Single catalog for the expanded customization: poses, outfits,
expressions, personality traits, voice presets, memory seeds and
share settings. Persisted inside the existing ``Character.appearance``
/ ``sheet`` JSON — no schema migration. Gody stays realistic (never
3D); other characters may be realistic/cartoon/anime/2D/3D.
Voice presets are descriptive labels routed to the existing voice
chain; Gody voice option 1 stays license-gated and unshipped, and
voice cloning keeps its Creator + consent gates.
"""
from __future__ import annotations

POSES = (
    "heroic-stand", "action-leap", "casting-spell", "seated-throne",
    "walking", "running", "kneeling", "arms-crossed", "pointing",
    "holding-orb", "sword-ready", "bow-drawn", "dancing", "meditating",
    "flying", "portrait-bust", "over-shoulder", "back-turnaround",
)
OUTFITS = (
    "wizard-robes", "galaxy-armor", "explorer-gear", "royal-regalia",
    "cyberpunk-street", "steampunk-coat", "forest-ranger", "space-suit",
    "pirate-captain", "knight-plate", "scholar-vestments", "ninja-garb",
    "solarpunk-garden", "neon-idol", "desert-nomad", "winter-fur",
    "formal-suit", "casual-hoodie", "superhero-suit", "dragon-scale",
)
EXPRESSIONS = (
    "joyful", "determined", "mysterious", "kind", "fierce", "playful",
    "wise-calm", "surprised", "proud", "gentle-smile", "battle-cry",
    "dreamy",
)
PERSONALITIES = (
    "warm", "playful", "wise", "bold", "calm", "witty", "curious",
    "loyal", "mischievous", "gentle", "fierce", "dreamy", "sarcastic",
    "nurturing",
)
TRAITS = (
    "brave", "kind", "clever", "funny", "patient", "ambitious",
    "protective", "adventurous", "thoughtful", "energetic", "mysterious",
    "honest", "creative", "determined", "cheerful", "stoic",
)
VOICES = (
    "warm-narrator", "bright-hero", "deep-commander", "playful-scout",
    "soft-storyteller", "elder-wizard", "cheerful-sprite",
    "calm-meditator", "bold-captain", "gentle-healer", "witty-rogue",
    "cosmic-oracle",
)
FORMS = (
    "wizard", "guardian", "explorer", "sprite", "scholar",
    "dragon_rider", "knight", "ranger", "alchemist", "oracle",
    "cyborg", "fairy",
)
DIMENSIONS = ("realistic", "cartoon", "anime", "2d", "3d")
MEMORY_STYLES = ("remembers-everything", "key-moments", "session-only",
                 "journal-keeper")

CATALOG = {
    "poses": list(POSES), "outfits": list(OUTFITS),
    "expressions": list(EXPRESSIONS),
    "personalities": list(PERSONALITIES), "traits": list(TRAITS),
    "voices": list(VOICES), "forms": list(FORMS),
    "dimensions": list(DIMENSIONS), "memory_styles": list(MEMORY_STYLES),
    "voice_note": ("Voice presets are labels for the existing voice "
                   "chain. Gody voice option 1 is license-gated and "
                   "not shipped; cloning stays Creator + consent gated."),
    "gody_note": "Gody is realistic cinematic, never 3D. Other "
                 "characters may use realistic/cartoon/anime/2D/3D.",
}


def validate_options(options: dict | None) -> dict:
    """Validate/normalize an appearance.options dict. Raises ValueError."""
    if options is None:
        return {}
    if not isinstance(options, dict):
        raise ValueError("options must be an object")
    out: dict = {}
    for field, allowed in (("pose", POSES), ("outfit", OUTFITS),
                           ("expression", EXPRESSIONS),
                           ("personality", PERSONALITIES),
                           ("voice", VOICES), ("form", FORMS),
                           ("dimension", DIMENSIONS),
                           ("memory_style", MEMORY_STYLES)):
        value = options.get(field)
        if value is not None:
            if value not in allowed:
                raise ValueError(f"{field} must be one of {list(allowed)}")
            out[field] = value
    traits = options.get("traits")
    if traits is not None:
        if not isinstance(traits, list) or len(traits) > 5:
            raise ValueError("traits must be a list of at most 5")
        bad = [t for t in traits if t not in TRAITS]
        if bad:
            raise ValueError(f"unknown traits: {bad}")
        out["traits"] = list(dict.fromkeys(traits))
    facts = options.get("memory_facts")
    if facts is not None:
        if not isinstance(facts, list) or len(facts) > 20:
            raise ValueError("memory_facts must be a list of at most 20")
        out["memory_facts"] = [str(f)[:300] for f in facts if str(f).strip()]
    catchphrase = options.get("catchphrase")
    if catchphrase is not None:
        out["catchphrase"] = str(catchphrase)[:160]
    return out


def prompt_fragment(options: dict | None, effect_id: str | None = None) -> str:
    """Prompt text for art generation from chosen options."""
    o = options or {}
    bits = []
    if o.get("pose"):
        bits.append(f"{o['pose'].replace('-', ' ')} pose")
    if o.get("outfit"):
        bits.append(f"wearing {o['outfit'].replace('-', ' ')}")
    if o.get("expression"):
        bits.append(f"{o['expression'].replace('-', ' ')} expression")
    if effect_id:
        bits.append(f"{effect_id} signature aura effect")
    return ", ".join(bits)
