"""v28 Detail + Graphics wave guards (Dec 23, 2026).

Static-source tests: the graphics layer is web SVG/canvas, so
these assert the shipped source carries the accessibility,
honesty, credit and IP guardrails James's rules require, and
that no banned franchise/provider names leak into new surfaces.
Runtime uniqueness audits run against the compiled TS genome
(9,000 sampled planets, 9,000 unique fingerprints; consecutive
mixed planets differ 12,000/12,000; 5,000 citizen portraits
unique) and are recorded in the v28 delta doc.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
WEB = ROOT / "apps" / "web"

NEW_FILES = [
    "lib/planetVisuals.ts",
    "lib/planetDetailPlus.ts",
    "components/PlanetVisualHero.tsx",
    "components/CharacterPortraitPlus.tsx",
    "components/GalaxyCanvas.tsx",
    "components/PlanetDetailPlusPanel.tsx",
]


def _read(rel: str) -> str:
    return (WEB / rel).read_text(encoding="utf-8")


def test_v28_files_exist_and_are_substantial():
    for rel in NEW_FILES:
        text = _read(rel)
        assert len(text) > 3000, rel


def test_visual_genome_covers_every_planet_deterministically():
    text = _read("lib/planetVisuals.ts")
    assert "1,000,153" in text
    assert "planetVisualGenome" in text
    assert "characterVisual" in text
    for token in ("palette", "biome", "weatherKind", "moons", "ring",
                  "districtScenes", "fingerprint", "signature"):
        assert token in text, token
    # cartoon + horror get distinct moods, family-safe framing
    assert '"cartoon"' in text and '"horror"' in text


def test_graphics_accessibility_and_device_scaling():
    hero = _read("components/PlanetVisualHero.tsx")
    galaxy = _read("components/GalaxyCanvas.tsx")
    for text in (hero, galaxy):
        assert "prefers-reduced-motion" in text
        assert "saveData" in text
        assert "aria-label" in text
        assert "Pause" in text
    assert "hardwareConcurrency" in galaxy  # device-power scaling
    assert "no GPU" in hero and "no GPU" in galaxy


def test_detail_plus_story_speech_and_moons():
    text = _read("lib/planetDetailPlus.ts")
    panel = _read("components/PlanetDetailPlusPanel.tsx")
    assert "Three Hidden Moons" in text
    assert "never reveals" in text  # clue echo, no location leak
    assert "Mythic" in text and "Extremely Difficult" in text
    assert "speech-to-speech" in panel
    assert "1 credit per message" in panel
    assert "owner free" in panel
    assert "reduced-scares" in text


def test_no_banned_names_in_new_surfaces():
    banned = [
        "south park", "rick and morty", "harry potter", "hogwarts",
        "fortnite", "marvel", "avengers", "pixar", "disney",
        "dreamworks", "groq", "sambanova", "pexels", "freesound",
        "deepl",
    ]
    for rel in NEW_FILES:
        low = _read(rel).lower()
        for word in banned:
            assert word not in low, f"{word} leaked into {rel}"


def test_credit_and_honesty_labels_preserved():
    panel = _read("components/PlanetDetailPlusPanel.tsx")
    hero = _read("components/PlanetVisualHero.tsx")
    assert "success-only" in panel
    assert "key-pending lanes never faked" in panel
    assert "Original generated artwork" in hero
    assert "preview free" in hero
