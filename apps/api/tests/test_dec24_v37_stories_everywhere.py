"""v37 Stories Everywhere locks.

James Dec 24, 2026 1:25 AM EST: "Keep adding stories to every
planet and improving the characters and storylines on every
single planet make sure every planet has their own special story
and different story on each planet and themes. and make sure
every story has their own twist and turns and quest along the
way. and many games along the way they can do too. and many
quest. they can do also."
Generated seeded story combinations + handcrafted flagships;
original stories/names/characters, no copied plots or franchise
storylines. Preview free; playing credits shown first,
success-only, owner James always 0; exact 1,000,153 base.
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB = ROOT / "apps" / "web"


def read(p: pathlib.Path) -> str:
    return p.read_text(encoding="utf-8", errors="ignore")


LIB = read(WEB / "lib" / "storyEverywhereV37.ts")
PANEL = read(WEB / "components" / "StoryEverywherePanel.tsx")
PLUS = read(WEB / "components" / "PlanetDetailPlusPanel.tsx")
FLAGSHIP = read(WEB / "components" / "GenreFlagshipClient.tsx")
MANUAL = read(WEB / "lib" / "manual.ts")
VERSION = read(WEB / "lib" / "version.ts")
SW = read(WEB / "public" / "sw.js")


def test_twelve_chapter_arc_shape():
    for token in ("Prologue — The Planet Before You",
                  "Inciting Incident", "The First Quest",
                  "Rising Complications", "What the Citizens Knew",
                  "Character Revelation", "The Midpoint Twist",
                  "Betrayal / Alliance Turn", "The Darkest Moment",
                  "The Choice and Its Consequence", "Climax Quest",
                  "Resolution", "Epilogue and Sequel Hook",
                  "Three Hidden Moons"):
        assert token in LIB, token
    assert "chapters: 12" in LIB
    assert "checkpoint" in LIB and "reward" in LIB


def test_four_twists_fourteen_types_setup_payoff():
    ids = re.findall(r'\{ id: "([a-z-]+)", label:', LIB)
    # 14 twist types + 24 mini-game engines share the pattern
    for needed in ("identity-reveal", "object-truth", "ally-secret",
                   "villain-motive", "time-portal", "swapped-roles",
                   "false-prophecy", "hidden-district",
                   "family-connection", "moral-choice",
                   "comic-reversal", "horror-revelation",
                   "cartoon-gag-payoff", "keepers-bargain"):
        assert needed in ids, needed
    assert "pickDistinct(r, TWIST_TYPES, 4)" in LIB
    assert "setupChapter" in LIB and "payoffChapter" in LIB
    assert "spoiler" in PANEL.lower()


def test_many_quests_and_games():
    for token in ("sideArcs", "citizenChains", "factionQuest",
                  "explorationQuest", "dailyEvent", "weeklyEvent",
                  "chapterTwo"):
        assert token in LIB, token
    engines = re.findall(r'\{ id: "([a-z-]+)", name:', LIB)
    assert len(engines) == 24, engines  # 24 mini-game engines
    for needed in ("puzzle", "race", "rhythm", "memory",
                   "hidden-object", "tower-defense", "cards", "dice",
                   "platform", "cartoon-shooter", "crafting",
                   "cooking", "potion", "spaceship", "sports",
                   "trivia", "word", "drawing", "music", "stealth",
                   "boss-pattern", "fishing", "gardening", "dance"):
        assert needed in engines, needed
    assert "no gambling" in LIB
    assert "access" in LIB  # accessibility alternative per game
    for diff in ("Gentle", "Adventurer", "Heroic", "Elite",
                 "Nightmare", "Mythic"):
        assert diff in LIB, diff
    for quest in ("rescue", "escort", "mystery", "diplomacy",
                  "creature care", "tournament", "boss"):
        assert quest in LIB, quest


def test_character_arcs_and_planet_fit():
    for token in ("motivation", "flaw", "growth", "relationship",
                  "opener", "continuity", "citizenSpecies",
                  "planetSpeciesMix", "planetTheme", "majorityLabel",
                  "living face"):
        assert token in LIB, token
    for role in ("Keeper", "Rival", "Citizen Teacher",
                 "Companion Guide", "Faction Voice"):
        assert role in LIB, role


def test_mounted_everywhere_and_credits():
    assert "StoryEverywherePanel" in PLUS
    assert "StoryEverywherePanel" in FLAGSHIP
    for token in ("owner James always free", "Credit Pack Store",
                  "never raise planet allowance", "no refunds",
                  "charged only on real success"):
        assert token in LIB, token
    assert "1,000,153" in LIB


def test_manual_and_version_v37():
    # v38 supersession (stricter): manual v6 + v38 markers, while
    # every v37 story/celestial truth below must still hold.
    assert "Summon Manual v6" in MANUAL
    assert 'id: "starphone"' in MANUAL
    assert "Starphone" in MANUAL and "teleport" in MANUAL.lower()
    assert "12-chapter" in MANUAL
    assert "4 twists per planet" in MANUAL
    assert "24-engine" in MANUAL
    assert "starphone-friends-map-flight-coop-v38" in VERSION
    assert "v38-2026-12-24-starphone-friends-map-flight-coop" in VERSION
    assert "v38-2026-12-24-starphone-friends-map-flight-coop" in SW
    assert "Stories Everywhere" in VERSION  # v37 history retained


def test_no_copied_story_ip():
    banned = ("Disney", "DreamWorks", "Pixar", "Marvel", "Hogwarts",
              "Harry Potter", "Fortnite", "Pokemon", "Pokémon",
              "Star Wars", "Lord of the Rings", "Game of Thrones")
    for word in banned:
        assert word not in LIB, word
        assert word not in PANEL, word
    assert "no copied plots" in LIB


# --- Celestial Multiverse addition (James 1:27 AM EST) ---
CELESTIAL = read(WEB / "lib" / "celestialV37.ts")
CELESTIAL_PANEL = read(WEB / "components" / "CelestialPanel.tsx")


def test_celestial_moons_suns_stars():
    for token in ("0–5 named moons", "1–3 suns", "binary", "trinary",
                  "moonrise calendar", "eclipse", "tides", "constellation",
                  "nebula", "comet", "meteor", "asteroid"):
        assert token.lower() in CELESTIAL.lower(), token
    for surface in ("ice", "volcanic", "forest", "crystal", "ocean",
                    "desert"):
        assert f'"{surface}"' in CELESTIAL, surface
    for kind in ("yellow sun", "red dwarf sun", "blue giant sun",
                 "white dwarf sun"):
        assert kind in CELESTIAL, kind


def test_celestial_galaxies_and_honest_counts():
    for gtype in ("spiral galaxy", "barred spiral galaxy",
                  "elliptical galaxy", "irregular galaxy",
                  "ring galaxy", "dwarf galaxy",
                  "colliding galaxy pair"):
        assert gtype in CELESTIAL, gtype
    assert "planet → system → galaxy → multiverse" in CELESTIAL
    assert "never inflate" in CELESTIAL
    assert "1,000,153" in CELESTIAL
    assert "NOT among these ordinary moons" in CELESTIAL
    assert "CelestialPanel" in PLUS
    assert "CelestialPanel" in FLAGSHIP
    assert 'id: "celestial"' in MANUAL
    assert "owner James always free" in CELESTIAL
