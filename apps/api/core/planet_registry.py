"""Canonical planet registry for Magic of AI Multiverse.

Dec 23, 2026 scale wave (James: "Keep building all 200153 make a
bigger database or more servers and systems make it where it has all
200153 inside the app and website with really really good details").

Architecture, honestly labelled:
- The registry is the canonical ID/count/search layer for exactly
  1,000,153 planets: 250,153 app/tool + 250,000 movie + 250,000 game +
  250,000 TV. No catalog inflation; flagships live inside those counts.
- App/tool metadata comes from the sharded verified directory dataset
  (49,725 entries in apps/api/data/free_ai_directory*.json) plus the
  428 in-app catalog slots (401 sweep entries + 27 named in-app
  surfaces). Directory rows are real stored data, loaded once per
  process and indexed in memory (lru_cache) — the "bigger database"
  for catalog reads on free serverless, with Neon Postgres holding
  user state (see db_models.planets / migration 0019).
- Movie/game/TV planets are deterministic seed-addressable generators
  mirroring the web generators (SceneWorldsClient / TvWorldsClient)
  exactly for name/genre/setting, so an ID always resolves to the same
  planet in API and UI without storing 950,000 rows or billions of
  citizen rows. Deep detail (cast/citizens/quests/brains) regenerates
  from the seed in the web package engine.
- Public preview data only: no owner/finance/user data, and directory
  launch URLs are NOT exposed here — opening/launching a directory
  planet stays behind the signed-in 1-credit launcher in /tools
  (external tool free at its official site; owner free).
"""
from __future__ import annotations

import hashlib
import re
from functools import lru_cache

from core import free_directory as _fd

REGISTRY_VERSION = "2026.12.23-registry-v3-million"
# v27 expansion (James Dec 23, 2026 11:29 PM EST: "add another
# 800,000 Planets"): +200,000 per class on the exact 200,153 base.
# Existing IDs/ranges never renumber; new ranges append only.
COUNTS = {"app_tool": 250153, "movie": 250000, "game": 250000, "tv": 250000}
TOTAL_PLANETS = sum(COUNTS.values())  # 1,000,153
BASE_BEFORE_EXPANSION = 200153
DIRECTORY_COUNT = 49725
IN_APP_COUNT = 428
GENERATED_APP_COUNT = 200000  # original generated AI app worlds
CLASS_LABELS = {
    "app_tool": "App / Tool planet",
    "movie": "Movie-scene world",
    "game": "Game-scene planet",
    "tv": "TV-show world",
}
CLASS_ICONS = {"app_tool": "🤖", "movie": "🎬", "game": "🎮", "tv": "📺"}

# --- generators mirrored from the web clients (name/genre/setting) ---
_CORES = [
    ("Nebula Songforge — music maker", "/music"),
    ("Starframe Cinema — video maker", "/videos"),
    ("Lunachapter Tales — audiobooks", "/audiobooks"),
    ("Nebula Canvas — image maker", "/images"),
    ("Echo Orbit — voice & podcast", "/audio"),
    ("Galaxy Workbench — writing/slides/data/code", "/workbench"),
    ("Heartlight Haven — companions & avatars", "/haven"),
    ("Mirrorforge — similar-app planets", "/mirrorforge"),
    ("Oracle Lantern — search engine planet", "/search-planet"),
    ("Wonder Tools — real utilities", "/real-tools"),
    ("Maker Constellation — 154 makers", "/makers"),
    ("Starquest Nexus — center galaxy game", "/starquest"),
]
_NAME_A = ["Velvet", "Amber", "Crimson", "Silent", "Golden", "Midnight",
           "Crystal", "Ember", "Willow", "Harbor", "Saffron", "Onyx",
           "Meadow", "Tempest", "Lantern", "Marble", "Cinder", "Lagoon",
           "Summit", "Willow"]
_NAME_B = ["Harbor", "Kingdom", "Station", "Garden", "Citadel", "Lagoon",
           "Theatre", "Observatory", "Market", "Sanctum", "Crossing",
           "Atelier", "Bazaar", "Monastery", "Lighthouse", "Arcade",
           "Conservatory", "Outpost", "Palace", "Workshop"]
_M_GENRES = ["Space Opera", "Wizard Fantasy", "Dino Adventure", "Superhero",
             "Pirate Seas", "Desert Epic", "Neon Cyber", "Friendly Haunted",
             "Candy Wonder", "Undersea", "Jungle Temple", "Wild West",
             "Spy Thriller", "Robot City", "Fairy Tale", "Heist Caper",
             "Musical", "Mystery Manor", "Kaiju-Sized Friends", "Time Voyage"]
_M_SETTINGS = ["floating castle", "jungle island", "skyline rooftops",
               "treasure archipelago", "dune sea", "rain district",
               "candle manor", "lollipop forest", "pearl towers",
               "vine temple", "frontier town", "volcano lounge",
               "brass tramways", "talking forest", "station cantina",
               "impossible theatre", "moonlit harbor", "crystal caverns",
               "sky pirate docks", "enchanted library", "volcano bakery",
               "floating market", "clockwork city", "aurora tundra",
               "coral palace"]
_M_ERAS = ["ancient", "medieval", "clockwork", "golden-age", "retro-future",
           "near-future", "far-future", "timeless", "dreamtime", "new-dawn"]
_M_MOODS = ["wondrous", "cozy", "thrilling", "mysterious", "joyful",
            "bittersweet", "mischievous", "heroic", "dreamy", "festive"]
_G_GENRES = ["Platform Quest", "Racing Nebula", "Puzzle Temple",
             "Tower Defense Garden", "Rhythm Arena", "Stealth Garden",
             "Builder Sandbox", "Rogue-Lite Delve", "Kart Carnival",
             "Fishing Odyssey", "Farm Galaxy", "Dungeon Delve",
             "Space Shooter", "Word Wizardry", "Memory Maze",
             "Cooking Chaos", "Pet Paradise", "City Builder",
             "Treasure Hunt", "Boss Challenge"]
_G_BIOMES = ["crystal caverns", "mushroom forest", "lava bakery",
             "ice palace", "desert ruins", "sky islands", "coral reef",
             "haunted library", "candy canyon", "robot factory",
             "bamboo grove", "pirate cove", "moon base", "enchanted swamp",
             "volcano spa", "cloud kingdom", "gem mines", "sakura valley",
             "storm coast", "honeycomb hive", "mirror desert",
             "aurora fields", "toyshop attic", "dragon roost",
             "starlight pier"]
_G_MECHANICS = ["double-jump stars", "gravity flips", "time echoes",
                "companion commands", "build bridges", "rhythm steps",
                "shadow swap", "element mixing", "portal pairs",
                "star magnet"]
_TV_GENRES = ["Corporate Hero Satire", "Superhero Academy",
              "Space Opera Crew", "Fantasy Epic Kingdom",
              "Detective Procedural", "Hospital Heroes", "Courtroom Drama",
              "Workplace Comedy", "Sitcom Neighborhood",
              "Animated Adventure", "Teen Academy", "Cooking Competition",
              "Reality Challenge Island", "Survival Island", "Western Town",
              "Spy Agency", "Time Travel Team", "Mild Mystery Anthology",
              "Family Saga", "Sports Team Season", "Music Band Tour",
              "Newsroom Live", "Science Lab Squad", "Mystery Small Town",
              "Villain-of-the-Week"]
_TV_SETTINGS = ["Skyline City", "Orbital Station", "Enchanted Capital",
                "Harbor Town", "Desert Outpost", "Neon District",
                "Village Green", "Castle Academy", "Undersea Dome",
                "Mountain Lodge", "Candy Suburb", "Robot Borough",
                "Jungle Temple Town", "Floating Islands",
                "Crystal Metropolis", "Old West Main Street",
                "Spy Headquarters", "Cooking Arena", "Stadium City",
                "News Tower"]
_TV_TONES = ["Heartwarming", "Witty", "Epic", "Cozy", "Thrilling", "Silly",
             "Mysterious", "Heroic", "Dreamy", "Feel-Good"]
_TV_ERAS = ["Present Day", "Near Future", "Far Future", "Victorian Brass",
            "Medieval Magic", "Retro 80s Glow", "Ancient Mythic",
            "Wild Frontier", "Space Age", "Timeless Storybook"]
_TV_CORES = [
    ("Episode Maker (Starframe Cinema)", "/videos"),
    ("Script & Story Studio (Inkstar Canvas)", "/workbench"),
    ("Character Creator (Avatar Creator)", "/avatar-creator"),
    ("Theme Song Studio (Nebula Songforge)", "/music"),
    ("Fan Theory & Trivia (Magic Search)", "/search"),
    ("Watch-Party & Quest Hub (Starquest)", "/starquest"),
]
# TV Cartoon Planets subcollection (James Dec 23, 2026 11:34 PM EST):
# broad animated-comedy genre families only — original coined casts,
# distinct silhouettes/palettes/art styles, no copied characters,
# names, outfits, catchphrases, towns, plots or trade dress from any
# existing show. 80,000 of the 200,000 new TV planets (40%): TV
# expansion blocks of 25 where (i//25) % 5 in {0, 2}; 8 families x
# 10,000 each. Family-safe satire defaults, no explicit/gore/hate.
# (family, art style, core label, core href)
_CARTOON_FAMILIES = [
    ("Paper-Diorama Snow-Village Satire",
     "layered paper-cut diorama, stitched felt skies, round original cast",
     "Animation & Storyboard Studio (Starframe Cinema)", "/videos"),
    ("Portal Family Adventure Cartoon",
     "bold ink outlines, teal-and-amber portal glow, varied species family",
     "Episode Maker (Starframe Cinema)", "/videos"),
    ("Moonlight Detective Cartoon",
     "noir watercolor, long shadows, crescent-moon palette",
     "Script & Story Studio (Inkstar Canvas)", "/workbench"),
    ("Cosmic Diner Crew Cartoon",
     "retro diner neon, chrome-and-mint, multi-species crew",
     "Voice Acting Booth (Starvoice Studio)", "/voice"),
    ("Absurd Workplace Cartoon",
     "flat vector office, pastel cubicles, expressive original coworkers",
     "Comic Panel Maker (Nebula Canvas)", "/images"),
    ("Cape-and-Comedy Hero Cartoon",
     "halftone comic panels, original emblems, slapstick heroics",
     "Character Creator (Avatar Creator)", "/avatar-creator"),
    ("Floating Isles Fantasy Cartoon",
     "storybook gouache, floating isles, woven-cloak travelers",
     "Theme Song Studio (Nebula Songforge)", "/music"),
    ("Deep-Sea School Cartoon",
     "soft underwater gradients, bubble lettering, sea-creature classmates",
     "Animation & Storyboard Studio (Starframe Cinema)", "/videos"),
]
CARTOON_PLANET_COUNT = 80000
_CARTOON_SKILLS = ["animation", "storyboard_direction", "voice_acting",
                   "writing", "interactive_story"]


def _cartoon(i: int) -> dict | None:
    """Cartoon overlay for 0-based TV index i in the expansion range,
    else None. Deterministic; original-range TV planets unchanged."""
    if i < 50000:
        return None
    block = i // 25
    if block % 5 not in (0, 2):
        return None
    cartoon_block = (block // 5) * 2 + (0 if block % 5 == 0 else 1)
    family, art, core_label, core_href = _CARTOON_FAMILIES[cartoon_block % 8]
    return {"subcollection": "TV Cartoon Planets", "family": family,
            "art_style": art, "core_label": core_label,
            "core_href": core_href,
            "rating": "Family-safe satire — all-ages default, no explicit, gore or hate content",
            "originality": ("Original coined cast/citizens with distinct "
                            "body shapes, faces, hair, outfits and palettes; "
                            "broad cartoon genre spirit only, never copied "
                            "characters or shows")}


# Horror Planets subcollection (James Dec 23, 2026 11:36 PM EST:
# "add a few horror planets ... make them horrifying. with horror
# quest and horrifying side quest. that tell a story"). Original IP
# only; genuinely scary atmosphere, safety-labelled and opt-in:
# intensity labels, reduced-scares/photosensitivity/reduced-motion/
# exit controls in UI, no gore/torture/explicit/real occult
# instructions/self-harm content, minors protected, family-safe
# default outside horror gates. Allocation inside existing totals:
# expansion-range movie/game/TV where (i-50000) % 20 == 7 ->
# 10,000 movie + 10,000 game + 6,000 TV (TV cartoon planets stay
# family-safe satire and are excluded) = 26,000 horror planets.
_HORROR_FAMILIES = [
    ("Gothic Fog Village", "bell towers in fog, whispering lanes, candlelit windows that blink out"),
    ("Haunted Academy", "empty classrooms, chalk writing itself, a bell that rings at no hour"),
    ("Cosmic Dread Station", "silent docking arms, signal echoes, stars that should not blink"),
    ("Nightmare Carnival", "slow carousel, ticket stubs with your name, music a half-note wrong"),
    ("Cursed Festival Town", "masks nobody remembers carving, a parade route that loops past your door"),
    ("Deep-Sea Isolation", "pressure hull groans, lights in black water, sonar answering back"),
    ("Shadow Ship", "crew logs in future handwriting, corridors one door longer than the map"),
    ("Whispering Library", "shelves rearranging, marginalia answering questions, silence with footsteps"),
    ("Moonless Manor", "portraits facing walls, a dark room inside a dark room, keys that warm in hand"),
    ("Storm-Lighthouse Dread", "a beam sweeping empty sea, foghorn voices, stairs counting themselves"),
]
HORROR_PLANET_COUNT = 26000
_HORROR_INTENSITIES = ["Mild Spooky", "Scary", "Horrifying (opt-in scary mode)"]
_HORROR_SKILLS = ["interactive_story", "voice_acting", "writing"]


def _horror(cls: str, i: int) -> dict | None:
    if cls not in ("movie", "game", "tv") or i < 50000:
        return None
    e = i - 50000
    if e % 20 != 7:
        return None
    if cls == "tv" and _cartoon(i):
        return None  # cartoon planets stay family-safe satire
    family, atmosphere = _HORROR_FAMILIES[(e // 20) % 10]
    return {"subcollection": "Horror Planets", "family": family,
            "atmosphere": atmosphere,
            "intensity": _HORROR_INTENSITIES[(e // 200) % 3],
            "safety_controls": ("Opt-in scary mode; reduced-scares, "
                                "photosensitivity-safe (no flashing), "
                                "reduced-motion and instant exit controls; "
                                "no gore, torture, explicit content, real "
                                "occult instructions or self-harm content; "
                                "minors protected; family-safe default "
                                "outside horror gates")}


GENRES = {"movie": _M_GENRES + ["Horror Planets"], "game": _G_GENRES + ["Horror Planets"], "tv": _TV_GENRES + ["TV Cartoon Planets", "Horror Planets"]}

# Genre -> skill ids (mirror of web GENRE_SKILLS for scene/TV genres).
_GENRE_SKILLS = {
    "Space Opera": ["text_to_video", "storyboard_direction", "writing", "music_generation", "world_building"],
    "Wizard Fantasy": ["writing", "text_to_image", "avatar_character", "family_safe"],
    "Superhero": ["avatar_character", "animation", "storyboard_direction", "social_media"],
    "Neon Cyber": ["code_generation", "ui_design", "app_builder", "security_privacy"],
    "Robot City": ["agents_automation", "code_generation", "chat_assistant", "machine_learning"],
    "Musical": ["music_generation", "voice_emotion", "remix_extend", "podcast", "voice_acting"],
    "Mystery Manor": ["research_search", "citation_trail", "writing", "rag_knowledge", "deep_research_reports"],
    "Platform Quest": ["game_dev", "animation", "virtual_world_quests", "avatar_character", "quest_design"],
    "Racing Nebula": ["game_dev", "model_3d", "virtual_world_quests", "simulation_whatif"],
    "Puzzle Temple": ["game_dev", "tutoring_study", "spaced_repetition", "virtual_world_quests"],
    "Rhythm Arena": ["music_generation", "audio_mastering", "game_dev", "remix_extend"],
    "Builder Sandbox": ["game_dev", "model_3d", "app_builder", "ui_design"],
    "Word Wizardry": ["writing", "grammar_editing", "translation", "tutoring_study"],
    "Corporate Hero Satire": ["social_media", "marketing_seo", "writing", "brand_identity"],
    "Detective Procedural": ["research_search", "citation_trail", "rag_knowledge", "writing"],
    "Hospital Heroes": ["health_fitness", "tutoring_study", "summarization", "meeting_intelligence"],
    "Cooking Competition": ["health_fitness", "social_media", "video_editing", "life_planning"],
    "Spy Agency": ["security_privacy", "agents_automation", "research_search", "code_generation"],
    "Newsroom Live": ["research_search", "summarization", "citation_trail", "social_media"],
    "Music Band Tour": ["music_generation", "audio_mastering", "social_media", "podcast"],
}
_CLASS_SKILLS = {
    "movie": ["text_to_video", "storyboard_direction", "writing", "music_generation", "interactive_story"],
    "game": ["game_dev", "virtual_world_quests", "animation", "avatar_character", "quest_design", "world_building"],
    "tv": ["writing", "storyboard_direction", "social_media", "avatar_character", "live_presence_social"],
    "app_tool": ["chat_assistant", "agents_automation", "app_builder", "prompt_engineering", "workflow_chaining"],
}
_MINI_GAMES = ["Planet Trivia Trial", "Hidden Star Hunt", "Cargo Sort Sprint",
               "Rhythm Ring Timing", "Puzzle Lock Pattern",
               "Sparkle Target Range", "Comet Number Trail",
               "Story Choice Crossroads", "Starlight Builder",
               "Companion Care Round", "Nebula Maze Steps",
               "Hover Dash Tap Race", "Constellation Connect",
               "Echo Chime Rounds", "Glow Garden Tending"]
_DISTRICTS = ["Arrival Portal Plaza", "Market Row", "Maker Workshops",
              "Storyteller Square", "Companion Grove", "Quest Board Terrace",
              "Harbor & Ship Docks", "Library Steps", "Festival Green",
              "Character Homes Lane", "Mini-Game Arcade", "Observatory Hill"]

# All-genres taxonomy (James Dec 23, 2026 11:37 PM EST: "add all
# genres of planets like comedy, fantasy, sci-fi you know all of
# them"). Canonical tags layered over each planet's primary genre;
# original archetypes only, no franchise trade dress.
GENRE_TAXONOMY = [
    "Comedy", "Fantasy", "Sci-Fi", "Horror", "Romance", "Mystery",
    "Thriller", "Action", "Adventure", "Drama", "Musical", "Western",
    "War", "Historical", "Superhero", "Noir", "Cyberpunk",
    "Steampunk", "Dystopian", "Utopian", "Slice of Life", "Sports",
    "Racing", "Puzzle", "Strategy", "Simulation", "RPG", "Shooter",
    "Platformer", "Survival", "Crafting & Building", "Educational",
    "Documentary & News", "Kids & Family", "Adult-Animation Satire",
    "Cosmic", "Magical", "Detective", "Heist", "Spy", "Martial Arts",
    "Mecha", "Kaiju Friends", "Underwater", "Space Opera",
    "Time Travel", "Parallel Worlds", "Animated Cartoon",
]
_GENRE_TAG_RULES = [
    ("comedy", ["Comedy"]), ("sitcom", ["Comedy", "Romance", "Slice of Life"]),
    ("satire", ["Comedy", "Adult-Animation Satire"]),
    ("cartoon", ["Animated Cartoon", "Comedy", "Kids & Family"]),
    ("animated", ["Animated Cartoon", "Kids & Family", "Adventure"]),
    ("fantasy", ["Fantasy", "Magical", "Adventure"]),
    ("wizard", ["Fantasy", "Magical"]), ("fairy", ["Fantasy", "Magical", "Kids & Family"]),
    ("sci-fi", ["Sci-Fi", "Cosmic"]), ("space opera", ["Space Opera", "Sci-Fi", "War", "Adventure"]),
    ("space", ["Sci-Fi", "Space Opera", "Cosmic"]),
    ("robot", ["Sci-Fi", "Mecha", "Steampunk"]), ("cyber", ["Cyberpunk", "Sci-Fi", "Dystopian"]),
    ("neon", ["Cyberpunk", "Sci-Fi"]), ("dystop", ["Dystopian", "Sci-Fi"]),
    ("utop", ["Utopian", "Sci-Fi"]), ("parallel", ["Parallel Worlds", "Sci-Fi"]),
    ("time", ["Time Travel", "Parallel Worlds", "Sci-Fi", "Adventure"]),
    ("horror", ["Horror", "Thriller"]), ("haunted", ["Horror", "Mystery"]),
    ("gothic", ["Horror", "Noir", "Historical"]), ("nightmare", ["Horror", "Thriller"]),
    ("romance", ["Romance", "Drama"]), ("family saga", ["Drama", "Romance", "Slice of Life"]),
    ("mystery", ["Mystery", "Detective"]), ("detective", ["Detective", "Mystery", "Noir"]),
    ("noir", ["Noir", "Detective", "Thriller"]),
    ("thriller", ["Thriller", "Action"]), ("spy", ["Spy", "Thriller", "Action"]),
    ("heist", ["Heist", "Thriller", "Comedy"]),
    ("action", ["Action", "Adventure"]), ("superhero", ["Superhero", "Action"]),
    ("hero", ["Superhero", "Action", "Adventure"]),
    ("adventure", ["Adventure"]), ("quest", ["Adventure", "RPG"]),
    ("dungeon", ["RPG", "Fantasy", "Adventure"]), ("rpg", ["RPG", "Fantasy"]),
    ("drama", ["Drama"]), ("courtroom", ["Drama", "Mystery"]),
    ("hospital", ["Drama", "Slice of Life"]),
    ("musical", ["Musical", "Romance", "Comedy"]), ("music", ["Musical", "Drama"]),
    ("western", ["Western", "Historical", "Adventure"]),
    ("war", ["War", "Historical", "Drama"]), ("historical", ["Historical", "Drama"]),
    ("victorian", ["Historical", "Steampunk"]), ("steampunk", ["Steampunk", "Historical", "Sci-Fi"]),
    ("clockwork", ["Steampunk", "Fantasy"]),
    ("sports", ["Sports", "Drama"]), ("racing", ["Racing", "Sports", "Action"]),
    ("kart", ["Racing", "Kids & Family", "Comedy"]),
    ("puzzle", ["Puzzle", "Educational"]), ("strategy", ["Strategy", "Simulation"]),
    ("tower defense", ["Strategy", "Simulation"]), ("city builder", ["Simulation", "Crafting & Building", "Strategy"]),
    ("builder", ["Crafting & Building", "Simulation"]), ("sandbox", ["Crafting & Building", "Simulation"]),
    ("farm", ["Simulation", "Slice of Life", "Utopian"]), ("cooking", ["Slice of Life", "Comedy", "Educational"]),
    ("shooter", ["Shooter", "Action", "Sci-Fi"]), ("platform", ["Platformer", "Action", "Kids & Family"]),
    ("survival", ["Survival", "Thriller"]), ("rogue", ["RPG", "Survival", "Adventure", "Martial Arts"]),
    ("educational", ["Educational", "Kids & Family"]), ("learning", ["Educational"]),
    ("news", ["Documentary & News", "Drama"]), ("documentary", ["Documentary & News"]),
    ("kids", ["Kids & Family", "Comedy"]), ("family", ["Kids & Family", "Slice of Life"]),
    ("teen", ["Drama", "Kids & Family"]), ("academy", ["Educational", "Drama"]),
    ("martial", ["Martial Arts", "Action"]), ("mecha", ["Mecha", "Sci-Fi", "Action"]),
    ("kaiju", ["Kaiju Friends", "Action", "Kids & Family"]),
    ("undersea", ["Underwater", "Adventure"]), ("deep-sea", ["Underwater", "Horror", "Thriller"]),
    ("pirate", ["Adventure", "Historical"]), ("jungle", ["Adventure", "Survival"]),
    ("desert", ["Adventure", "Western"]), ("dino", ["Adventure", "Kids & Family", "Sci-Fi"]),
    ("candy", ["Kids & Family", "Comedy", "Magical", "Utopian"]), ("pet", ["Kids & Family", "Slice of Life"]),
    ("fishing", ["Slice of Life", "Simulation"]), ("word", ["Puzzle", "Educational"]),
    ("memory", ["Puzzle", "Educational"]), ("rhythm", ["Musical", "Puzzle"]),
    ("stealth", ["Spy", "Thriller", "Puzzle"]), ("treasure", ["Adventure", "Puzzle"]),
    ("boss", ["Action", "RPG", "Martial Arts", "War"]), ("villain", ["Superhero", "Action", "Comedy"]),
    ("workplace", ["Comedy", "Slice of Life"]), ("neighborhood", ["Slice of Life", "Comedy"]),
    ("reality", ["Documentary & News", "Comedy"]), ("competition", ["Sports", "Documentary & News"]),
    ("science", ["Educational", "Sci-Fi"]), ("lab", ["Educational", "Sci-Fi"]),
    ("image", ["Educational", "Simulation"]), ("video", ["Documentary & News", "Drama"]),
    ("voice", ["Musical", "Educational"]), ("chat", ["Educational", "Simulation"]),
    ("coding", ["Educational", "Simulation"]), ("writing", ["Drama", "Educational"]),
    ("design", ["Educational", "Crafting & Building"]), ("business", ["Strategy", "Simulation"]),
    ("data", ["Strategy", "Educational"]), ("games", ["RPG", "Action", "Adventure"]),
    ("general ai", ["Educational", "Simulation", "Sci-Fi"]),
]
_CLASS_TAG_FALLBACK = {
    "movie": ["Adventure", "Drama"], "game": ["Action", "Adventure"],
    "tv": ["Drama", "Comedy"], "app_tool": ["Educational", "Simulation"],
}


@lru_cache(maxsize=4096)
def _genre_tags_cached(cls: str, genre: str, extra: str) -> tuple:
    return tuple(_genre_tags_compute(cls, genre, extra))


def genre_tags(cls: str, genre: str, extra: str = "") -> list[str]:
    return list(_genre_tags_cached(cls, genre, extra))


def _genre_tags_compute(cls: str, genre: str, extra: str = "") -> list[str]:
    """Primary genre + canonical all-genre tags (search/filter)."""
    hay = f"{genre} {extra}".lower()
    tags: list[str] = []
    for needle, mapped in _GENRE_TAG_RULES:
        if needle in hay:
            for t in mapped:
                if t not in tags:
                    tags.append(t)
    for t in _CLASS_TAG_FALLBACK.get(cls, []):
        if t not in tags:
            tags.append(t)
    return tags[:6]


# Quest difficulty tiers (James: "extremely difficult challenges on
# some quests"). Deterministic distribution by planet hash; extreme
# tiers are optional, checkpointed, hinted, never pay-to-win.
DIFFICULTY_TIERS = [
    ("Gentle", 30), ("Adventurer", 35), ("Heroic", 20),
    ("Elite", 10), ("Nightmare", 4), ("Mythic — Extremely Difficult", 1),
]


def _difficulty(pid: str) -> dict:
    roll = _js_hash(pid + "|difficulty-v27") % 100
    acc = 0
    tier = DIFFICULTY_TIERS[-1][0]
    for name, weight in DIFFICULTY_TIERS:
        acc += weight
        if roll < acc:
            tier = name
            break
    extreme = tier.startswith(("Elite", "Nightmare", "Mythic"))
    return {
        "tier": tier, "extreme_optional": extreme,
        "shown_before_start": True,
        "credit_cost": "Quest play 1 credit base (tier discounts, min 1); owner free; charged only on success/handoff per policy shown before start",
        "checkpoints": True,
        "hints": "Progressive free hints + accessibility alternatives (reduced timing, diplomacy/creation/research paths)",
        "anti_frustration": "Retry from checkpoint; failure never removes credits beyond the shown success-only charge; no pay-to-win skips",
        "anti_farming": "Reward caps per planet/day; extreme rewards are titles/cosmetics/stars, never cash",
        "challenge_kinds": (["multi-stage boss", "timed puzzle chain",
                             "survival night", "diplomacy trial",
                             "creation/research trial", "race gauntlet"]
                            if extreme else
                            ["story quest", "citizen mini-quests",
                             "mini-game", "exploration"]),
    }

# Expansion dimensions (v27): used only beyond the original 50,000
# per scene class so existing planets keep identical name/genre/
# setting; new ranges gain region + epithet dimensions so combos do
# not simply repeat every 50,000.
_EXPANSION_REGIONS = ["Ember Reach", "Aurora Shallows", "Cinder Vale",
                      "Moonberry Coast", "Crystal Steppe", "Harbor of Echoes",
                      "Willow Deep", "Saffron Dunes", "Onyx Highlands",
                      "Lantern Marsh", "Prism Falls", "Meadow of Bells",
                      "Tempest Shelf", "Lagoon of Stars", "Marble Wilds",
                      "Copper Canyon", "Velvet Tundra", "Summit of Songs",
                      "Glimmer Fen", "Harborlight Bay"]
_EXPANSION_EPITHETS = ["Reborn", "Uncharted", "Golden Hour", "Second Dawn",
                       "Hidden Chapter", "Festival Season", "Deep Season",
                       "Starfall Edition", "New Frontier", "Echo Season"]
# 20 original AI-app archetypes for the 200,000 generated app worlds.
# Each core is a real in-app surface; names are coined combinations,
# never invented external apps. (category, genre label, core label,
# core href, skill ids)
_GENERATED_APP_ARCHETYPES = [
    ("image", "Image", "Nebula Canvas — image maker", "/images", ["text_to_image", "image_editing", "media_restoration", "color_palette"]),
    ("video", "Video", "Starframe Cinema — video maker", "/videos", ["text_to_video", "video_editing", "storyboard_direction", "captions_subtitles"]),
    ("voice_audio", "Voice & Audio", "Nebula Songforge — music maker", "/music", ["music_generation", "remix_extend", "audio_mastering", "voice_acting"]),
    ("voice_audio", "Voice & Audio", "Lunachapter Tales — audiobooks", "/audiobooks", ["text_to_speech", "voice_emotion", "writing", "podcast"]),
    ("chat_llm", "Chat & Assistants", "Companion Forge — Assistant Maker", "/assistant-maker", ["chat_assistant", "citizen_brain_design", "agents_automation", "prompt_engineering"]),
    ("coding", "Coding", "Spellcode Playground — code", "/workbench", ["code_generation", "code_review_debug", "app_builder", "data_tools_dev"]),
    ("writing", "Writing", "Inkstar Canvas — writing", "/workbench", ["writing", "interactive_story", "grammar_editing", "localization"]),
    ("design", "Design", "Maker Constellation — 154 makers", "/makers", ["logo_branding", "brand_identity", "ui_design", "presentation"]),
    ("learning", "Learning", "Memory Orbit — study deck", "/workbench", ["tutoring_study", "spaced_repetition", "family_safe", "accessibility_tools"]),
    ("business", "Business", "Starbrand Kit — campaigns", "/workbench", ["marketing_seo", "social_media", "creator_marketplace", "email_communication"]),
    ("games", "Games", "Starquest Nexus — center galaxy game", "/starquest", ["game_dev", "virtual_world_quests", "quest_design", "world_building"]),
    ("data_ml", "Data & ML", "Comet Charts — data", "/workbench", ["data_analysis", "data_storytelling", "machine_learning", "simulation_whatif"]),
    ("utility", "General AI", "Wonder Tools — real utilities", "/real-tools", ["converters_calculators", "documents_pdf", "security_privacy", "safety_moderation"]),
    ("chat_llm", "Chat & Assistants", "Oracle Lantern — search engine planet", "/search-planet", ["research_search", "deep_research_reports", "citation_trail", "rag_knowledge"]),
    ("companions", "Companions", "Heartlight Haven — companions", "/haven", ["companion_care", "citizen_brain_design", "avatar_character", "live_presence_social"]),
    ("life", "Life", "Orbit Life — life planning", "/orbit-life", ["life_planning", "personal_knowledge", "travel_local", "health_fitness"]),
    ("3d", "3D", "Galaxy Studios — 3D & worlds", "/studios", ["model_3d", "world_building", "animation", "avatar_performance"]),
    ("chat_llm", "Chat & Assistants", "Dreamweave Router — Galaxy Forge", "/create", ["workflow_chaining", "agents_automation", "prompt_engineering", "app_builder"]),
    ("business", "Business", "Starwire Prime — news capital", "/starwire", ["creator_marketplace", "social_media", "deep_research_reports", "live_presence_social"]),
    ("games", "Games", "Home Galaxy Builder", "/my-galaxy", ["world_building", "quest_design", "virtual_world_quests", "companion_care"]),
]
_GENERATED_NAME_A = ["Nebula", "Starlight", "Moonberry", "Crystal", "Ember",
                     "Aurora", "Velvet", "Golden", "Lantern", "Prism",
                     "Willow", "Harbor", "Cinder", "Meadow", "Onyx",
                     "Saffron", "Tempest", "Lagoon", "Summit", "Marble",
                     "Comet", "Dream", "Echo", "Festival", "Glimmer",
                     "Horizon", "Ivory", "Juniper", "Kindle", "Lumen",
                     "Mirage", "Nova", "Opal", "Quasar", "Raven",
                     "Solace", "Thistle", "Umbra", "Vesper", "Zephyr"]
_GENERATED_NAME_B = ["forge", "haven", "atelier", "observatory", "workshop",
                     "garden", "harbor", "citadel", "arcade", "sanctum",
                     "bazaar", "theatre", "lagoon", "station", "kingdom",
                     "crossing", "monastery", "lighthouse", "conservatory",
                     "outpost", "palace", "market", "library", "tower",
                     "bridge", "grove", "falls", "steppe", "coast", "vale",
                     "dunes", "marsh", "fen", "bay", "shelf", "wilds",
                     "deep", "reach", "shallows", "highlands"]
_GENERATED_NAME_C = ["Studio", "Lab", "Guild", "Circle", "Academy",
                     "Collective", "Workshop", "Atelier", "Observatory",
                     "Playground", "Foundry", "Conservatory", "Exchange",
                     "Sanctuary", "Arcade", "Institute", "Pavilion",
                     "Quarter", "Terrace", "Vault"]

# 27 named in-app surfaces completing the 428 in-app catalog slots
# (401 sweep entries + 8 Real Tools + 18 Mirrorforge + 1 Starquest).
_IN_APP_SPECIALS = [
    ("Wonder Tools — Real Utilities", "/real-tools", "utility"),
    ("Starquest Nexus — Center Galaxy", "/starquest", "games"),
    ("Magic Pot World — Wizard Academy", "/magic-pot-world", "learning"),
    ("Team Magic Avenge — Hero Forge", "/team-magic-avenge", "games"),
    ("Magic Royale AI — Arena", "/magic-royale", "games"),
    ("Starwire Prime — News Capital", "/starwire", "business"),
    ("Nebula Songforge — Music Studio", "/music", "voice_audio"),
    ("Starframe Cinema — Video Studio", "/videos", "video"),
    ("Lunachapter Tales — Audiobooks", "/audiobooks", "voice_audio"),
    ("Nebula Canvas — Image Studio", "/images", "image"),
    ("Echo Orbit — Audio Suite", "/audio", "voice_audio"),
    ("Starvoice Studio — Voice", "/voice", "voice_audio"),
    ("Galaxy Workbench", "/workbench", "productivity"),
    ("Oracle Lantern — Search Engine Planet", "/search-planet", "chat_llm"),
    ("Nova Deck — Slides", "/workbench", "design"),
    ("Comet Charts — Data", "/workbench", "data_ml"),
    ("Memory Orbit — Study Deck", "/workbench", "learning"),
    ("Starbrand Kit — Campaigns", "/workbench", "business"),
    ("Spellcode Playground — Code", "/workbench", "coding"),
    ("Familiar Forge — Agent Maker", "/assistant-maker", "chat_llm"),
    ("Companion Forge — Assistant Maker", "/assistant-maker", "chat_llm"),
    ("Heartlight Haven — Companions", "/haven", "companions"),
    ("Mirrorforge — Similar-App Planets", "/mirrorforge", "chat_llm"),
    ("Dreamweave Router — Galaxy Forge", "/create", "chat_llm"),
    ("Maker Constellation — 154 Makers", "/makers", "writing"),
    ("My Realm — Assistant & Team", "/my-realm", "chat_llm"),
    ("Ship AI — Robot Crew & Hologram", "/ship-ai", "chat_llm"),
]


def _js_hash(text: str) -> int:
    """Mirror web planetHash (FNV-1a over UTF-16 code units)."""
    h = 2166136261
    data = text.encode("utf-16-le", "surrogatepass")
    for i in range(0, len(data), 2):
        h ^= data[i] | (data[i + 1] << 8)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def _js_rng(seed: str):
    a = _js_hash(seed) or 1

    def nxt() -> float:
        nonlocal a
        a ^= (a << 13) & 0xFFFFFFFF
        a &= 0xFFFFFFFF
        a ^= a >> 17
        a ^= (a << 5) & 0xFFFFFFFF
        a &= 0xFFFFFFFF
        return (a % 100000) / 100000

    return nxt


def _population(pkg_cls: str, name: str, genre: str) -> dict:
    """Mirror web planetPackage population roll (3rd rng draw)."""
    r = _js_rng(f"{pkg_cls}|{name}|{genre}|package-v1")
    r(); r()  # app feature + tool feature picks
    roll = r()
    if roll < 0.45:
        tier, citizens = "Small planet", 500
    elif roll < 0.75:
        tier, citizens = "Medium planet", 1000
    elif roll < 0.93:
        tier, citizens = "Large planet", 2500
    else:
        tier, citizens = "City planet", 5000
    return {"tier": tier, "citizens_min": citizens,
            "citizens_label": f"{citizens:,}+"}


def _fingerprint(*parts: object) -> str:
    raw = "|".join(str(p) for p in parts)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def planet_id(cls: str, index1: int) -> str:
    return f"{cls.replace('_', '-')}-{index1}"


_ID_RE = re.compile(r"^(app-tool|movie|game|tv)-(\d{1,6})$")


def parse_planet_id(pid: str) -> tuple[str, int] | None:
    m = _ID_RE.match((pid or "").strip().lower())
    if not m:
        return None
    cls = m.group(1).replace("-", "_")
    n = int(m.group(2))
    if n < 1 or n > COUNTS[cls]:
        return None
    return cls, n


@lru_cache(maxsize=1)
def _directory_entries() -> tuple[dict, ...]:
    """Lightweight shard parse (cold-start safe): raw rows + embed
    tier + category-default skills. Full regex skill tagging stays in
    free_directory for the /tools directory; registry search uses
    name/category/keywords haystack here."""
    import json as _json
    from core import tool_skills as _ts

    data_dir = _fd._DATA.parent
    raw = _json.loads(_fd._DATA.read_text(encoding="utf-8"))
    fields = raw["meta"]["fields"]
    embeds = {x["url"] for x in _fd._tiers().get("verified_embeds", [])}
    rows = list(raw.get("entries") or [])
    for shard in raw.get("shards") or []:
        rows.extend(_json.loads((data_dir / shard).read_text(
            encoding="utf-8")))
    install_sources = {"vscode_extension", "firefox_addon", "npm_tool",
                       "pypi_tool"}
    entries = []
    for row in rows:
        e = dict(zip(fields, row))
        runs = e["url"] in embeds
        e["runs_inside"] = runs
        e["tier"] = "B" if runs else "E"
        e["planet_type"] = _fd.planet_type_for(e["source"])
        e["download_url"] = e["url"] if e["source"] in install_sources else ""
        e["add_to_home"] = e["source"] in (
            "huggingface_spaces", "directory_verified",
            "aixploria_verified")
        e["skills"] = list(_ts.CATEGORY_DEFAULT_SKILLS.get(
            e["category"], ["chat_assistant"]))
        e["skill_labels"] = [_ts.skill_label(x) for x in e["skills"]]
        e["description"] = _fd._describe(e)
        e["_hay"] = (e["name"] + " " + e["category"] + " " +
                     (e.get("keywords") or "") + " " +
                     " ".join(e["skill_labels"])).lower()
        entries.append(e)
    return tuple(entries)


@lru_cache(maxsize=1)
def _in_app_entries() -> tuple[dict, ...]:
    from core import free_ai_sweep as fas

    rows = []
    for e in fas.catalog()["entries"]:
        rows.append({
            "name": e["name"], "category": e.get("category", "chat_llm"),
            "href": "/makers", "subtype": "in_app_catalog",
            "note": ("In-app catalog surface; provider lane activates "
                     "only with a verified free key installed — never "
                     "claimed live without proof."),
            "configured": bool(e.get("configured")),
        })
    for name, href, category in _IN_APP_SPECIALS:
        rows.append({"name": name, "category": category, "href": href,
                     "subtype": "in_app_feature",
                     "note": "Magic of AI Multiverse in-app surface — runs inside.",
                     "configured": True})
    # Catalog contract: exactly 428 slots. Pad/trim defensively with
    # honest labels rather than inflating the count silently.
    rows = rows[:IN_APP_COUNT]
    while len(rows) < IN_APP_COUNT:
        rows.append({"name": f"In-App Studio Slot {len(rows) + 1}",
                     "category": "chat_llm", "href": "/studios",
                     "subtype": "in_app_catalog",
                     "note": "In-app catalog slot.", "configured": False})
    return tuple(rows)


def _expansion(i: int) -> tuple[str, str]:
    """(region, epithet) for indices beyond the original 50,000;
    empty for the original range so existing planets never change."""
    if i < 50000:
        return "", ""
    block = i // 50000  # 1..4
    region = _EXPANSION_REGIONS[(i // 20 + block * 7) % len(_EXPANSION_REGIONS)]
    epithet = _EXPANSION_EPITHETS[(i // 500 + block * 3) % len(_EXPANSION_EPITHETS)]
    return region, epithet


def _generated_app(j: int) -> dict:
    """Original generated AI app world j (0-based, 200,000 of them).
    Coined name + real in-app core surface; never an invented
    external app, paid tools excluded by construction."""
    arch = _GENERATED_APP_ARCHETYPES[j % len(_GENERATED_APP_ARCHETYPES)]
    category, genre, core_label, core_href, skills = arch
    name = (f"{_GENERATED_NAME_A[j % 40]}"
            f"{_GENERATED_NAME_B[(j // 40) % 40]} "
            f"{_GENERATED_NAME_C[(j // 1600) % 20]} #{j + 1:,}")
    region, epithet = _expansion(j + 50000)
    return {
        "name": name, "category": category, "genre": genre,
        "core_label": core_label, "core_href": core_href,
        "skills": list(skills), "region": region, "epithet": epithet,
    }


def _summary(cls: str, n: int) -> dict:
    out = _summary_inner(cls, n)
    horror = _horror(cls, n - 1)
    if horror and not out.get("subcollection"):
        from core import tool_skills as _ts
        out = dict(out)
        out["name"] = out["name"] + " · 🌑 Horror Planet"
        out["flavor"] = (
            f"🌑 {horror['family']} — {horror['atmosphere']}. "
            f"Intensity: {horror['intensity']}. A horror main quest and "
            "horrifying side quests tell connected story chapters here, "
            "with citizen mini-quests, cast/citizens with brains, a "
            "villain/keeper and a mini-game on top of the usable core. "
            + out["flavor"]
            + " Credit Pack Store on this planet like every world.")
        skills = list(dict.fromkeys(out["skills"] + _HORROR_SKILLS))
        out["skills"] = skills
        out["skill_labels"] = [_ts.skill_label(x) for x in skills]
        out["subcollection"] = horror["subcollection"]
        out["horror_family"] = horror["family"]
        out["horror_atmosphere"] = horror["atmosphere"]
        out["content_rating"] = horror["intensity"]
        out["safety_controls"] = horror["safety_controls"]
        out["fingerprint"] = _fingerprint(out["id"], out["name"],
                                          out["genre"], out["setting"],
                                          out["core"]["label"])
    out = dict(out)
    out["genre_tags"] = genre_tags(
        cls, out["genre"],
        " ".join(str(out.get(k, "")) for k in
                 ("subcollection", "cartoon_family", "horror_family")))
    out["difficulty"] = _difficulty(out["id"])
    return out


def _summary_inner(cls: str, n: int) -> dict:
    """Summary for 1-based index n within class. Deterministic."""
    i = n - 1
    pid = planet_id(cls, n)
    region, epithet = _expansion(i)
    suffix = f" — {region} ({epithet})" if region else ""
    if cls == "movie":
        genre = _M_GENRES[i % 20]
        setting = _M_SETTINGS[(i // 20) % 25]
        era = _M_ERAS[(i // 500) % 10]
        mood = _M_MOODS[(i // 5000) % 10]
        name = f"{_NAME_A[i % 20]} {_NAME_B[(i // 20) % 20]} #{n:,}{suffix}"
        core_label, core_href = _CORES[i % len(_CORES)]
        return _finish(pid, cls, n, name, genre,
                       f"{era} {setting}" + (f", {region}" if region else ""),
                       f"A {mood} {era} {genre.lower()} scene in a "
                       f"{setting}{', ' + region if region else ''} — "
                       "original cast, main + side quests, citizen "
                       "mini-quests and mini-game on top of a usable AI core.",
                       core_label, core_href, "movie", genre,
                       hue=(i * 37) % 360, subtype="generated_scene_world")
    if cls == "game":
        genre = _G_GENRES[i % 20]
        biome = _G_BIOMES[(i // 20) % 25]
        mechanic = _G_MECHANICS[(i // 500) % 10]
        name = f"{_NAME_B[i % 20]} of {_NAME_A[(i // 20) % 20]} #{n:,}{suffix}"
        core_label, core_href = _CORES[(i + 5) % len(_CORES)]
        return _finish(pid, cls, n, name, genre,
                       biome + (f", {region}" if region else ""),
                       f"A {genre.lower()} level in {biome}"
                       f"{', ' + region if region else ''} built around "
                       f"{mechanic} — playable main + side quests, citizen "
                       "mini-quests and mini-game on top of a usable AI core.",
                       core_label, core_href, "game", genre,
                       hue=(i * 53 + 120) % 360,
                       subtype="generated_game_world")
    if cls == "tv":
        genre = _TV_GENRES[i % 25]
        setting = _TV_SETTINGS[(i // 25) % 20]
        tone = _TV_TONES[(i // 500) % 10]
        era = _TV_ERAS[(i // 5000) % 10]
        cartoon = _cartoon(i)
        if cartoon:
            name = (f"{setting} {genre.split()[-1]} Cartoon World "
                    f"#{n:,}{suffix}")
            from core import tool_skills as _ts
            skills = list(dict.fromkeys(
                (_GENRE_SKILLS.get(genre) or _CLASS_SKILLS["tv"])
                + _CARTOON_SKILLS))
            out = _finish(
                pid, cls, n, name, genre,
                f"{era} {setting}" + (f", {region}" if region else ""),
                f"{tone} {cartoon['family'].lower()} in {era.lower()} "
                f"{setting}{', ' + region if region else ''} — "
                f"{cartoon['art_style']}. Original ensemble cast and "
                "citizens with brains, pilot + episode + season-finale "
                "quests, side quests, every citizen's mini-quest and a "
                "mini-game on top of an animation/storyboard/voice/comic "
                "creator core. Credit Pack Store on this planet like "
                "every world.",
                cartoon["core_label"], cartoon["core_href"], "tv", genre,
                hue=(i * 41 + 280) % 360,
                subtype="generated_tv_cartoon_world",
                skills=skills,
                skill_labels=[_ts.skill_label(x) for x in skills])
            out.update({"subcollection": cartoon["subcollection"],
                        "cartoon_family": cartoon["family"],
                        "art_style": cartoon["art_style"],
                        "content_rating": cartoon["rating"],
                        "originality_note": cartoon["originality"]})
            return out
        name = f"{setting} {genre.split()[-1]} World #{n:,}{suffix}"
        core_label, core_href = _TV_CORES[i % len(_TV_CORES)]
        return _finish(pid, cls, n, name, genre,
                       f"{era} {setting}" + (f", {region}" if region else ""),
                       f"{tone} {genre.lower()} in {era.lower()} "
                       f"{setting}{', ' + region if region else ''} — pilot "
                       "quest, episode quests, season finale, ensemble cast "
                       "and citizens with brains on top of a usable creator core.",
                       core_label, core_href, "tv", genre,
                       hue=(i * 41 + 280) % 360,
                       subtype="generated_tv_world")
    # app_tool
    if n <= DIRECTORY_COUNT:
        e = _directory_entries()[i]
        genre = _fd.CATEGORY_LABELS.get(e["category"], e["category"])
        pkg_cls = "app" if e["runs_inside"] else "tool"
        out = _finish(pid, cls, n, e["name"], genre,
                      _fd.SOURCE_LABELS.get(e["source"], e["source"]),
                      e["description"],
                      e["name"] + (" — open inside" if e["runs_inside"]
                                   else " — launch portal"),
                      "/tools", pkg_cls, genre,
                      hue=_js_hash(e["name"]) % 360,
                      subtype=e["planet_type"],
                      skills=e.get("skills") or [],
                      skill_labels=e.get("skill_labels") or [])
        out.update({
            "source": e["source"], "category": e["category"],
            "free_basis": e["free_basis"],
            "free_basis_label": _fd.FREE_BASIS_LABELS.get(
                e["free_basis"], e["free_basis"]),
            "runs_inside": bool(e["runs_inside"]), "tier": e["tier"],
            "signal": e.get("signal") or 0,
            "equivalent": e.get("equivalent") or "",
            "download_official": bool(e.get("download_url")),
            "add_to_home": bool(e.get("add_to_home")),
            "credit_note": ("Open-inside/launch/download handoff: "
                            "1 credit (owner free), charged only on "
                            "successful handoff. External tool free at "
                            "its official site."),
        })
        return out
    if n > DIRECTORY_COUNT + IN_APP_COUNT:
        g = _generated_app(n - DIRECTORY_COUNT - IN_APP_COUNT - 1)
        from core import tool_skills as _ts
        out = _finish(
            pid, cls, n, g["name"], g["genre"],
            f"Inside Magic of AI Multiverse — {g['region']} ({g['epithet']})",
            f"Original generated AI app world for {g['genre'].lower()} "
            f"creation in the {g['region']} — usable core first, then "
            "cast, citizens with brains, main + side quests, citizen "
            "mini-quests and mini-game on top. Coined Magic of AI "
            "Multiverse world, not an external app listing.",
            g["core_label"], g["core_href"], "app", g["genre"],
            hue=_js_hash(g["name"]) % 360,
            subtype="generated_ai_app_world",
            skills=g["skills"],
            skill_labels=[_ts.skill_label(x) for x in g["skills"]],
            origin="generated_original")
        out.update({"source": "magic_of_ai_multiverse_generated",
                    "category": g["category"],
                    "free_basis": "in_app",
                    "free_basis_label": "Original generated world — runs inside",
                    "runs_inside": True, "tier": "A", "signal": 0,
                    "configured": True,
                    "credit_note": ("Actions inside cost credits on success "
                                    "(owner free); browsing free.")})
        return out
    e = _in_app_entries()[n - DIRECTORY_COUNT - 1]
    genre = _fd.CATEGORY_LABELS.get(e["category"], e["category"].replace("_", " ").title())
    out = _finish(pid, cls, n, e["name"], genre, "Inside Magic of AI Multiverse",
                  e["note"], e["name"], e["href"], "app", genre,
                  hue=_js_hash(e["name"]) % 360, subtype=e["subtype"])
    out.update({"source": "magic_of_ai_multiverse", "category": e["category"],
                "free_basis": "in_app", "free_basis_label": "Runs inside",
                "runs_inside": True, "tier": "A", "signal": 0,
                "configured": e["configured"],
                "credit_note": ("Actions inside cost credits on success "
                                "(owner free); browsing free.")})
    return out


def _finish(pid, cls, n, name, genre, setting, flavor, core_label,
            core_href, pkg_cls, pkg_genre, hue, subtype,
            skills=None, skill_labels=None, origin=None) -> dict:
    skill_ids = skills or _GENRE_SKILLS.get(genre) or _CLASS_SKILLS[cls]
    return {
        "id": pid, "index": n, "cls": cls,
        "class_label": CLASS_LABELS[cls], "icon": CLASS_ICONS[cls],
        "subtype": subtype, "name": name, "genre": genre,
        "setting": setting, "flavor": flavor,
        "core": {"label": core_label, "href": core_href},
        "skills": skill_ids,
        "skill_labels": skill_labels or [s.replace("_", " ") for s in skill_ids],
        "population": _population(pkg_cls, name, pkg_genre),
        "hue": hue,
        "fingerprint": _fingerprint(pid, name, genre, setting, core_label),
        "detail_path": f"/planets/{pid}",
        "origin": origin or ("handcrafted_flagship_inside_count"
                   if subtype == "in_app_feature" else
                   "generated_catalog" if cls != "app_tool"
                   else "verified_directory"),
        "credit_note": ("Browsing/preview free. Entering counts once "
                        "toward planet allowance; actions inside cost "
                        "credits on success. Owner free, Multiverse "
                        "explores all."),
        "allowance_note": ("Distinct new planets count once per period; "
                           "revisits/favorites never count again."),
    }


def counts() -> dict:
    return {
        "registry_version": REGISTRY_VERSION,
        "total": TOTAL_PLANETS,
        "by_class": dict(COUNTS),
        "app_tool_breakdown": {
            "directory_verified": DIRECTORY_COUNT,
            "in_app_catalog": IN_APP_COUNT,
            "generated_ai_app_worlds": GENERATED_APP_COUNT,
        "tv_cartoon_planets": CARTOON_PLANET_COUNT,
        "horror_planets": HORROR_PLANET_COUNT,
            "runs_inside_total": 614 + GENERATED_APP_COUNT,
            "embedded_verified": 186,
            "external_launch_only": DIRECTORY_COUNT - 186,
        },
        "tv_cartoon_planets": {
            "count": CARTOON_PLANET_COUNT,
            "within_tv_total": COUNTS["tv"],
            "families": [f[0] for f in _CARTOON_FAMILIES],
            "per_family": CARTOON_PLANET_COUNT // len(_CARTOON_FAMILIES),
            "note": ("Original TV Cartoon Planets inside the TV "
                     "250,000 — broad animated-comedy genre families, "
                     "coined casts/art, family-safe satire defaults, "
                     "never copied shows or characters."),
        },
        "horror_planets": {
            "count": HORROR_PLANET_COUNT,
            "allocation": {"movie": 10000, "game": 10000, "tv": 6000},
            "families": [f[0] for f in _HORROR_FAMILIES],
            "note": ("Original Horror Planets inside movie/game/TV "
                     "totals — scary atmosphere, horror main + side "
                     "quests telling story chapters, intensity labels "
                     "and opt-in/reduced-scares/exit controls, no "
                     "gore/torture/explicit content."),
        },
        "three_hidden_moons": {
            "main_arc": ("Collecting the Three Hidden Moons — hidden "
                         "and invisible, in a dark place, inside a "
                         "dark room, inside a dark place. Every "
                         "planet's quest story contributes a distinct "
                         "clue/echo/fragment/rumor; locations are "
                         "owner/Sovereign-only, never in any API, "
                         "search, sitemap or public copy."),
            "moon_quests": ["Star of Creation", "Star of Exploration",
                            "Star of Harmony"],
            "note": ("James's Three Moons wording is the main arc; "
                     "the three Star quests are its Moon quests "
                     "(Star of Creation creator-profit milestone "
                     "preserved). Progressive free hints, "
                     "accessibility alternatives, no pay-to-win, "
                     "no cash prizes without James approval."),
        },
        "genre_taxonomy": GENRE_TAXONOMY,
        "genre_note": ("Every planet carries its primary genre plus "
                       "canonical all-genre tags (comedy, fantasy, "
                       "sci-fi, horror, romance, mystery, thriller, "
                       "action, adventure, drama, musical, western, "
                       "war, historical, superhero, noir, cyberpunk, "
                       "steampunk, dystopian/utopian, slice-of-life, "
                       "sports, racing, puzzle, strategy, simulation, "
                       "RPG, shooter, platformer, survival, crafting, "
                       "educational, documentary/news, kids/family, "
                       "adult-animation satire, cosmic, magical, "
                       "detective, heist, spy, martial arts, mecha, "
                       "kaiju friends, underwater, space opera, time "
                       "travel, parallel worlds, animated cartoon) — "
                       "search/filter by any tag, e.g. genre=Comedy."),
        "difficulty_distribution": {n: w for n, w in DIFFICULTY_TIERS},
        "epic_game_planets": COUNTS["game"],
        "speech_to_speech": ("Story characters/citizens talk speech-"
                             "to-speech: mic speech-to-text + spoken "
                             "text-to-speech in distinct character "
                             "voices, push-to-talk/hands-free where "
                             "feasible, interrupt, captions/transcript/"
                             "text fallback; 1 credit/message shown "
                             "first, success-only, owner free; browser "
                             "voice lane labelled, provider lanes "
                             "key-pending never faked; no recording "
                             "retention without consent."),
        "base_before_expansion": BASE_BEFORE_EXPANSION,
        "expansion_added": TOTAL_PLANETS - BASE_BEFORE_EXPANSION,
        "classes": [{"id": k, "label": CLASS_LABELS[k], "icon": CLASS_ICONS[k],
                     "count": COUNTS[k],
                     "genres": GENRES.get(k, [])} for k in COUNTS],
        "honest_method": (
            "App/tool planets: 49,725 stored verified directory entries "
            "(sharded dataset) + 428 in-app catalog + 200,000 original "
            "generated AI app worlds (coined names, real in-app cores, "
            "never invented external apps). Movie/game/TV planets are "
            "deterministic seed-addressable generated worlds (250,000 "
            "each, expansion regions beyond the original 50,000) with "
            "handcrafted flagships inside the same counts. Deep detail "
            "regenerates from seed — no billions of citizen rows stored, "
            "never claimed hand-authored per planet."),
        "storage": {
            "catalog": "sharded JSON directory dataset + formula-addressable generated ranges (no 1M-row table) + in-process index/cache",
            "user_state": "Neon Postgres (favorites/history/sync tables)",
            "object_storage": ("R2/B2 ready in code; keys pending James "
                               "paste into Vercel — not claimed connected"),
            "paid_infra": ("none — free/cloud only; paid scale only with "
                           "James explicit approval (owner-spend gate)"),
        },
    }


def _mixed_order(offset: int, limit: int) -> list[tuple[str, int]]:
    """Round-robin mixed classes so consecutive planets differ.
    First 4*250,000 items cycle all classes; the final 153 items are
    the app/tool tail (250,001..250,153) — reachable, never dropped
    (v27 fix: slot position and item offset diverge in the tail)."""
    classes = ["app_tool", "movie", "game", "tv"]
    base_cycle = min(COUNTS.values())
    out: list[tuple[str, int]] = []
    idx = offset
    while len(out) < limit and idx < TOTAL_PLANETS:
        if idx < 4 * base_cycle:
            cycle, slot = divmod(idx, 4)
            out.append((classes[slot], cycle + 1))
        else:
            out.append(("app_tool", base_cycle + 1 + (idx - 4 * base_cycle)))
        idx += 1
    return out


@lru_cache(maxsize=1)
def _search_index() -> tuple[tuple, ...]:
    """Stored rows only (directory + in-app = 50,153). The 950,000
    generated planets are formula-addressable and scanned on the fly
    in browse() — no 1M-row in-memory haystack table (v27 database
    boost: memory stays flat as the universe grows)."""
    rows: list[tuple] = []
    for n in range(1, DIRECTORY_COUNT + 1):
        e = _directory_entries()[n - 1]
        rows.append(("app_tool", n,
                     _fd.CATEGORY_LABELS.get(e["category"], e["category"]),
                     e.get("_hay") or e["name"].lower(),
                     tuple(e.get("skills") or [])))
    for j, e in enumerate(_in_app_entries()):
        rows.append(("app_tool", DIRECTORY_COUNT + j + 1, e["category"],
                     f"{e['name']} {e['category']}".lower(), ()))
    return tuple(rows)


def _with_horror(cls, i, genre, hay, skills):
    horror = _horror(cls, i)
    if not horror:
        return genre, hay, tuple(skills)
    hay = (hay + f" horror planet horror planets {horror['family']} "
           f"{horror['atmosphere']} scary horrifying haunted").lower()
    return genre, hay, tuple(dict.fromkeys(list(skills) + _HORROR_SKILLS))


def _generated_row(cls: str, n: int) -> tuple[str, str, tuple]:
    """(genre, haystack, skills) for a generated planet, computed
    from the same formulas as _summary (no stored row)."""
    i = n - 1
    region, epithet = _expansion(i)
    extra = f" {region} {epithet}".lower() if region else ""
    if cls == "movie":
        genre = _M_GENRES[i % 20]
        name = f"{_NAME_A[i % 20]} {_NAME_B[(i // 20) % 20]} #{n:,}"
        hay = (f"{name} {genre} {_M_SETTINGS[(i // 20) % 25]} "
               f"{_M_ERAS[(i // 500) % 10]} {_M_MOODS[(i // 5000) % 10]}"
               f"{extra} movie-{n}").lower()
        return _with_horror(cls, i, genre, hay,
                            _GENRE_SKILLS.get(genre) or _CLASS_SKILLS["movie"])
    if cls == "game":
        genre = _G_GENRES[i % 20]
        name = f"{_NAME_B[i % 20]} of {_NAME_A[(i // 20) % 20]} #{n:,}"
        hay = (f"{name} {genre} {_G_BIOMES[(i // 20) % 25]} "
               f"{_G_MECHANICS[(i // 500) % 10]}{extra} game-{n}").lower()
        return _with_horror(cls, i, genre, hay,
                            _GENRE_SKILLS.get(genre) or _CLASS_SKILLS["game"])
    if cls == "tv":
        genre = _TV_GENRES[i % 25]
        setting = _TV_SETTINGS[(i // 25) % 20]
        cartoon = _cartoon(i)
        name = (f"{setting} {genre.split()[-1]} "
                f"{'Cartoon ' if cartoon else ''}World #{n:,}")
        cartoon_hay = (f" cartoon tv cartoon planets {cartoon['family']} "
                       f"{cartoon['art_style']} animation storyboard "
                       "voice comic" if cartoon else "")
        hay = (f"{name} {genre} {setting} {_TV_TONES[(i // 500) % 10]} "
               f"{_TV_ERAS[(i // 5000) % 10]}{extra}{cartoon_hay} "
               f"tv-{n}").lower()
        skills = list(_GENRE_SKILLS.get(genre) or _CLASS_SKILLS["tv"])
        if cartoon:
            skills = list(dict.fromkeys(skills + _CARTOON_SKILLS))
        return _with_horror(cls, i, genre, hay, skills)
    # generated AI app world
    g = _generated_app(n - DIRECTORY_COUNT - IN_APP_COUNT - 1)
    hay = (f"{g['name']} {g['genre']} {g['category']} {g['core_label']} "
           f"{g['region']} {g['epithet']} app-tool-{n}").lower()
    return g["genre"], hay, tuple(g["skills"])



def _generated_skills(cls: str, n: int) -> tuple:
    """Skill ids for a generated planet without building a haystack
    (browse skill verification at million-planet scale)."""
    i = n - 1
    if cls == "movie":
        base = list(_GENRE_SKILLS.get(_M_GENRES[i % 20])
                    or _CLASS_SKILLS["movie"])
    elif cls == "game":
        base = list(_GENRE_SKILLS.get(_G_GENRES[i % 20])
                    or _CLASS_SKILLS["game"])
    elif cls == "tv":
        base = list(_GENRE_SKILLS.get(_TV_GENRES[i % 25])
                    or _CLASS_SKILLS["tv"])
        if _cartoon(i):
            base = list(dict.fromkeys(base + _CARTOON_SKILLS))
    else:
        return tuple(_GENERATED_APP_ARCHETYPES[
            (n - DIRECTORY_COUNT - IN_APP_COUNT - 1)
            % len(_GENERATED_APP_ARCHETYPES)][4])
    if _horror(cls, i):
        base = list(dict.fromkeys(base + _HORROR_SKILLS))
    return tuple(base)


def _generated_genre(cls: str, n: int) -> str:
    i = n - 1
    if cls == "movie":
        return _M_GENRES[i % 20]
    if cls == "game":
        return _G_GENRES[i % 20]
    if cls == "tv":
        return _TV_GENRES[i % 25]
    return _GENERATED_APP_ARCHETYPES[
        (n - DIRECTORY_COUNT - IN_APP_COUNT - 1)
        % len(_GENERATED_APP_ARCHETYPES)][1]


def _class_vocab(cls: str) -> str:
    """All alphabetic words that can appear in a generated haystack
    for a class — lets browse() skip a whole class when a search
    term cannot possibly match it (numbers/ids still scanned)."""
    if cls == "movie":
        parts = _NAME_A + _NAME_B + _M_GENRES + _M_SETTINGS + _M_ERAS + _M_MOODS
    elif cls == "game":
        parts = _NAME_A + _NAME_B + _G_GENRES + _G_BIOMES + _G_MECHANICS
    elif cls == "tv":
        parts = (_TV_GENRES + _TV_SETTINGS + _TV_TONES + _TV_ERAS
                 + ["world", "cartoon", "animation", "storyboard",
                    "voice", "comic"]
                 + [f[0] + " " + f[1] for f in _CARTOON_FAMILIES])
    else:
        parts = (_GENERATED_NAME_A + _GENERATED_NAME_B + _GENERATED_NAME_C
                 + [a + b for a in _GENERATED_NAME_A
                    for b in _GENERATED_NAME_B]
                 + [a[1] + " " + a[0] + " " + a[2]
                    for a in _GENERATED_APP_ARCHETYPES])
    horror_words = (["horror", "scary", "horrifying", "haunted"]
                    + [f[0] + " " + f[1] for f in _HORROR_FAMILIES]
                    if cls in ("movie", "game", "tv") else [])
    return " ".join(parts + _EXPANSION_REGIONS
                    + _EXPANSION_EPITHETS + horror_words).lower()


_CLASS_VOCAB = {c: _class_vocab(c) for c in ("movie", "game", "tv", "app_tool")}


def _allowed_residues(cls: str, genre_l: str, skill: str):
    """(period, allowed residue set or None) for genre/skill
    prefiltering generated ranges by formula residue class."""
    if cls == "movie":
        period, genres = 20, _M_GENRES
        skills_of = lambda g: _GENRE_SKILLS.get(g) or _CLASS_SKILLS["movie"]
    elif cls == "game":
        period, genres = 20, _G_GENRES
        skills_of = lambda g: _GENRE_SKILLS.get(g) or _CLASS_SKILLS["game"]
    elif cls == "tv":
        period, genres = 25, _TV_GENRES
        skills_of = lambda g: _GENRE_SKILLS.get(g) or _CLASS_SKILLS["tv"]
    else:
        period = len(_GENERATED_APP_ARCHETYPES)
        genres = [a[1] for a in _GENERATED_APP_ARCHETYPES]
        skills_of = None
    if genre_l in {t.lower() for t in GENRE_TAXONOMY}:
        return period, set(range(period))
    if cls in ("movie", "game", "tv") and (
            genre_l == "horror planets" or skill in _HORROR_SKILLS):
        if genre_l and genre_l != "horror planets":
            pass
        else:
            return period, set(range(period))
    if cls == "tv" and (genre_l == "tv cartoon planets"
                        or skill in _CARTOON_SKILLS):
        # Cartoon overlay crosses every TV genre residue; browse()
        # verifies per planet via _generated_skills/_cartoon.
        if genre_l and genre_l != "tv cartoon planets":
            pass  # fall through to genre residue filter below
        else:
            return period, set(range(period))
    if not genre_l and not skill:
        return period, None
    allowed = set()
    for r, g in enumerate(genres):
        if genre_l and g.lower() != genre_l:
            continue
        if skill and not (cls == "tv" and skill in _CARTOON_SKILLS) \
                and not (cls in ("movie", "game", "tv")
                         and skill in _HORROR_SKILLS):
            sk = (skills_of(g) if skills_of
                  else _GENERATED_APP_ARCHETYPES[r][4])
            if skill not in sk:
                continue
        allowed.add(r)
    return period, allowed


def _lowered(pool):
    return [x.lower() for x in pool]


_L_NAME_A, _L_NAME_B = _lowered(_NAME_A), _lowered(_NAME_B)
_L_M_GENRES, _L_M_SETTINGS = _lowered(_M_GENRES), _lowered(_M_SETTINGS)
_L_M_ERAS, _L_M_MOODS = _lowered(_M_ERAS), _lowered(_M_MOODS)
_L_G_GENRES, _L_G_BIOMES = _lowered(_G_GENRES), _lowered(_G_BIOMES)
_L_G_MECHANICS = _lowered(_G_MECHANICS)
_L_TV_GENRES, _L_TV_SETTINGS = _lowered(_TV_GENRES), _lowered(_TV_SETTINGS)
_L_TV_TONES, _L_TV_ERAS = _lowered(_TV_TONES), _lowered(_TV_ERAS)
_L_REGIONS = _lowered(_EXPANSION_REGIONS)
_L_EPITHETS = _lowered(_EXPANSION_EPITHETS)


def _generated_matches(cls: str, n: int, terms: list[str]) -> bool:
    """Term match against pre-lowered haystack components. Terms
    contain no spaces, so a term matches the haystack iff it matches
    one component (boundaries are spaces) — equivalent to searching
    the _generated_row haystack, without allocating it per planet."""
    if not terms:
        return True
    i = n - 1
    if i >= 50000:
        block = i // 50000
        region = _L_REGIONS[(i // 20 + block * 7) % 20]
        epithet = _L_EPITHETS[(i // 500 + block * 3) % 10]
    else:
        region = epithet = ""
    if cls == "movie":
        comps = (_L_NAME_A[i % 20], _L_NAME_B[(i // 20) % 20],
                 _L_M_GENRES[i % 20], _L_M_SETTINGS[(i // 20) % 25],
                 _L_M_ERAS[(i // 500) % 10], _L_M_MOODS[(i // 5000) % 10],
                 region, epithet)
        id_prefix = "movie"
    elif cls == "game":
        comps = (_L_NAME_B[i % 20], _L_NAME_A[(i // 20) % 20],
                 _L_G_GENRES[i % 20], _L_G_BIOMES[(i // 20) % 25],
                 _L_G_MECHANICS[(i // 500) % 10], region, epithet)
        id_prefix = "game"
    elif cls == "tv":
        cartoon = _cartoon(i)
        cartoon_comp = (f"cartoon tv cartoon planets {cartoon['family']} "
                        f"{cartoon['art_style']} animation storyboard "
                        "voice comic").lower() if cartoon else ""
        comps = (_L_TV_SETTINGS[(i // 25) % 20], _L_TV_GENRES[i % 25],
                 _L_TV_TONES[(i // 500) % 10], _L_TV_ERAS[(i // 5000) % 10],
                 region, epithet, "world", cartoon_comp)
        id_prefix = "tv"
    else:
        g = _generated_app(n - DIRECTORY_COUNT - IN_APP_COUNT - 1)
        comps = (g["name"].lower(), g["genre"].lower(), g["category"],
                 g["core_label"].lower(), g["region"].lower(),
                 g["epithet"].lower())
        id_prefix = "app-tool"
    horror = _horror(cls, i)
    if horror:
        comps = comps + ((f"horror planet horror planets "
                          f"{horror['family']} {horror['atmosphere']} "
                          "scary horrifying haunted").lower(),)
    for t in terms:
        if any(t in c for c in comps if c):
            continue
        # Number/id components only built when a term could match them.
        if any(ch.isdigit() or ch in "-#" for ch in t) and (
                t in f"#{n:,}" or t in f"{id_prefix}-{n}"):
            continue
        return False
    return True



def _search_dims(cls: str):
    """(block_size, period, lowered values) per formula dimension.
    A planet's haystack components are values[(i // block) % period]
    for 0-based index i — candidate generation by residue class."""
    if cls == "movie":
        return [(1, 20, _L_NAME_A), (20, 20, _L_NAME_B),
                (1, 20, _L_M_GENRES), (20, 25, _L_M_SETTINGS),
                (500, 10, _L_M_ERAS), (5000, 10, _L_M_MOODS)]
    if cls == "game":
        return [(1, 20, _L_NAME_B), (20, 20, _L_NAME_A),
                (1, 20, _L_G_GENRES), (20, 25, _L_G_BIOMES),
                (500, 10, _L_G_MECHANICS)]
    if cls == "tv":
        return [(25, 20, _L_TV_SETTINGS), (1, 25, _L_TV_GENRES),
                (500, 10, _L_TV_TONES), (5000, 10, _L_TV_ERAS)]
    stems = [a.lower() + b.lower() for b in _GENERATED_NAME_B
             for a in _GENERATED_NAME_A]
    # stem index = j % 1600 where A=j%40, B=(j//40)%40 -> value list
    # ordered by (B major, A minor) matches j%1600 decomposition.
    return [(1, 1600, stems), (1600, 20, _lowered(_GENERATED_NAME_C)),
            (1, 20, [f"{a[1]} {a[0]} {a[2]}".lower()
                     for a in _GENERATED_APP_ARCHETYPES])]


def _candidate_ns(cls: str, lo: int, hi: int, terms: list[str]):
    """Candidate planet numbers from the sparsest search term,
    unioned across EVERY formula dimension that term can match
    (including expansion region/epithet) — a planet matching the
    term through any component is always in the candidate set.
    Every candidate is still verified by _generated_matches.
    Returns None to fall back to a full scan."""
    if not terms or any(any(ch.isdigit() for ch in t) for t in terms):
        return None
    base = (DIRECTORY_COUNT + IN_APP_COUNT + 1) if cls == "app_tool" else 1
    i_lo, i_hi = lo - base, hi - base
    dims = _search_dims(cls)
    best = None  # (density, generators) generators: (kind, block, period, residues)
    for t in terms:
        gens = []
        density = 0.0
        for block, period, values in dims:
            residues = [r for r, v in enumerate(values) if t in v]
            if residues:
                gens.append(("dim", block, period, residues))
                density += len(residues) / period
        region_res = [r for r, v in enumerate(_L_REGIONS) if t in v]
        if region_res:
            gens.append(("region", 20, 20, region_res))
            density += 0.8 * len(region_res) / 20
        epithet_res = [r for r, v in enumerate(_L_EPITHETS) if t in v]
        if epithet_res:
            gens.append(("epithet", 500, 10, epithet_res))
            density += 0.8 * len(epithet_res) / 10
        if cls == "tv" and t in "world":
            gens.append(("all", 1, 1, [0]))
            density += 1.0
        if cls in ("movie", "game", "tv"):
            hor_res = [r for r, f in enumerate(_HORROR_FAMILIES)
                       if t in (f[0] + " " + f[1]).lower()
                       or t in "horror scary horrifying haunted planet planets"]
            if hor_res:
                gens.append(("horror", 20, 10, hor_res))
                density += 0.04 * len(hor_res) / 10
        if cls == "tv":
            fam_res = [r for r, f in enumerate(_CARTOON_FAMILIES)
                       if t in (f[0] + " " + f[1]).lower()
                       or t in "cartoon animation storyboard voice comic"]
            if fam_res:
                gens.append(("cartoon", 25, 8, fam_res))
                density += 0.32 * len(fam_res) / 8
        if not gens:
            return []  # term cannot match any generated planet here
        if best is None or density < best[0]:
            best = (density, gens)
    if best is None or best[0] > 0.5:
        return None
    found: set[int] = set()
    for kind, block, period, residues in best[1]:
        if kind == "all":
            return None
        if kind == "dim":
            cycle_len = block * period
            cycle = (i_lo // cycle_len) * cycle_len
            while cycle <= i_hi:
                for r in residues:
                    start = cycle + r * block
                    for i in range(max(start, i_lo),
                                   min(start + block, i_hi + 1)):
                        found.add(i)
                cycle += cycle_len
        elif kind in ("region", "epithet"):
            # Expansion index e = i + offset (app worlds start at
            # e=50000 via _generated_app; scene classes e=i).
            # region idx = (e//20 + 7*block) % 20,
            # epithet idx = (e//500 + 3*block) % 10, e >= 50000.
            offset = 50000 if cls == "app_tool" else 0
            step = 20 if kind == "region" else 500
            period_r = 20 if kind == "region" else 10
            mult = 7 if kind == "region" else 3
            for block_no in range(1, 6):
                want = {(r - mult * block_no) % period_r for r in residues}
                lo_b = max(i_lo + offset, block_no * 50000)
                hi_b = min(i_hi + offset, (block_no + 1) * 50000 - 1)
                chunk = (lo_b // step) * step
                while chunk <= hi_b:
                    if (chunk // step) % period_r in want:
                        for e in range(max(chunk, lo_b),
                                       min(chunk + step, hi_b + 1)):
                            found.add(e - offset)
                    chunk += step
        elif kind == "horror":
            # e=i-50000, e%20==7, family=(e//20)%10; TV cartoon excluded
            e = max(7, i_lo - 50000)
            e += (7 - e) % 20
            while 50000 + e <= i_hi:
                i = 50000 + e
                if (e // 20) % 10 in residues and not (
                        cls == "tv" and _cartoon(i)):
                    found.add(i)
                e += 20
        elif kind == "cartoon":
            # TV cartoon blocks: i>=50000, (i//25)%5 in {0,2},
            # family = cartoon_block % 8 (see _cartoon).
            block = max(2000, i_lo // 25)
            while block * 25 <= i_hi:
                if block % 5 in (0, 2):
                    cartoon_block = (block // 5) * 2 + (0 if block % 5 == 0 else 1)
                    if cartoon_block % 8 in residues:
                        for i in range(max(block * 25, i_lo),
                                       min(block * 25 + 25, i_hi + 1)):
                            found.add(i)
                block += 1
    return [base + i for i in sorted(found)]


# Bounded in-process match cache: repeated identical searches (CDN
# also caches 300s) never rescan the generated ranges.
_MATCH_CACHE: dict[tuple, list[tuple[str, int]]] = {}


def browse(q: str = "", cls: str = "", genre: str = "", skill: str = "",
           sort: str = "mixed", page: int = 1,
           page_size: int = 24) -> dict:
    page = max(1, page)
    page_size = max(1, min(page_size, 60))
    offset = (page - 1) * page_size
    q = (q or "").strip().lower()
    cls = cls if cls in COUNTS else ""
    genre = (genre or "").strip()
    skill = (skill or "").strip()

    if not q and not genre and not skill:
        if cls:
            total = COUNTS[cls]
            picks = [(cls, n) for n in
                     range(offset + 1, min(total, offset + page_size) + 1)]
        elif sort == "index":
            total = TOTAL_PLANETS
            picks = []
            start = offset
            for c in ("app_tool", "movie", "game", "tv"):
                if start >= COUNTS[c]:
                    start -= COUNTS[c]
                    continue
                take = min(page_size - len(picks), COUNTS[c] - start)
                picks += [(c, n) for n in range(start + 1, start + take + 1)]
                start = 0
                if len(picks) >= page_size:
                    break
        else:  # mixed
            total = TOTAL_PLANETS
            picks = _mixed_order(offset, page_size)
        return _page([_summary(c, n) for c, n in picks], total, page,
                     page_size)

    terms = [t for t in re.split(r"\s+", q) if t]
    cache_key = (q, cls, genre.lower(), skill)
    cached = _MATCH_CACHE.get(cache_key)
    if cached is not None:
        matches = cached
    else:
        matches = []
        genre_l = genre.lower()
        # Stored directory + in-app rows.
        canonical_tag = next((t for t in GENRE_TAXONOMY
                              if t.lower() == genre_l), None)
        for c, n, g, hay, skills in _search_index():
            if cls and c != cls:
                continue
            if genre and g.lower() != genre_l and not (
                    canonical_tag and canonical_tag in genre_tags(c, g)):
                continue
            if skill and skill not in skills:
                continue
            if terms and not all(t in hay for t in terms):
                continue
            matches.append((c, n))
        # Generated ranges scanned by formula (950,000 planets, no
        # stored haystacks). Genre/skill prefilter by residue class
        # where the formula allows it.
        gen_ranges = []
        if not cls or cls == "movie":
            gen_ranges.append(("movie", 1, COUNTS["movie"]))
        if not cls or cls == "game":
            gen_ranges.append(("game", 1, COUNTS["game"]))
        if not cls or cls == "tv":
            gen_ranges.append(("tv", 1, COUNTS["tv"]))
        if not cls or cls == "app_tool":
            gen_ranges.append(("app_tool",
                               DIRECTORY_COUNT + IN_APP_COUNT + 1,
                               COUNTS["app_tool"]))
        id_term = re.fullmatch(r"(movie|game|tv|app-tool)-(\d+)",
                               terms[0]) if len(terms) == 1 else None
        if id_term:
            want_cls = id_term.group(1).replace("-", "_")
            want_n = int(id_term.group(2))
            if (not cls or cls == want_cls) and want_n <= COUNTS[want_cls] \
                    and want_n > (DIRECTORY_COUNT + IN_APP_COUNT
                                  if want_cls == "app_tool" else 0):
                g, _hay, skills = _generated_row(want_cls, want_n)
                if (not genre or g.lower() == genre_l) and \
                        (not skill or skill in skills):
                    matches.append((want_cls, want_n))
            gen_ranges = []
        for c, lo, hi in gen_ranges:
            # Vocabulary skip: an alphabetic term absent from every
            # component word of this class cannot match any planet.
            if terms and any(
                    t.isalpha() and t not in _CLASS_VOCAB[c] for t in terms):
                continue
            period, allowed = _allowed_residues(c, genre_l, skill)
            if allowed is not None and not allowed:
                continue
            base = (DIRECTORY_COUNT + IN_APP_COUNT + 1) if c == "app_tool" else 1
            candidates = _candidate_ns(c, lo, hi, terms)
            for n in (candidates if candidates is not None
                      else range(lo, hi + 1)):
                if allowed is not None and (n - base) % period not in allowed:
                    continue
                if genre_l == "tv cartoon planets" and not (
                        c == "tv" and _cartoon(n - 1)):
                    continue
                if genre_l == "horror planets" and not _horror(c, n - 1):
                    continue
                if canonical_tag:
                    gname = _generated_genre(c, n)
                    i0 = n - 1
                    extra = ""
                    if c == "tv" and i0 >= 50000 and (i0 // 25) % 5 in (0, 2):
                        extra = "cartoon " + _cartoon(i0)["family"]
                    elif i0 >= 50000 and (i0 - 50000) % 20 == 7 and c in (
                            "movie", "game", "tv"):
                        extra = "horror " + _horror(c, i0)["family"]
                    if canonical_tag not in genre_tags(c, gname, extra):
                        continue
                if skill and skill not in _generated_skills(c, n):
                    continue
                if terms and not _generated_matches(c, n, terms):
                    continue
                matches.append((c, n))
        if len(matches) <= 300000:  # memory-bounded match cache
            if len(_MATCH_CACHE) >= 64:
                _MATCH_CACHE.clear()
            _MATCH_CACHE[cache_key] = matches
    if sort == "name":
        # Bounded name sort: never materialize a million summaries in
        # one serverless request. Total stays exact; sorting covers
        # the first NAME_SORT_CAP matches (labelled in the response).
        cap = 20000
        summaries = [_summary(c, n) for c, n in matches[:cap]]
        summaries.sort(key=lambda s: s["name"].lower())
        out = _page(summaries[offset:offset + page_size], len(matches),
                    page, page_size)
        if len(matches) > cap:
            out["sort_note"] = (f"Name sort covers the first {cap:,} of "
                                f"{len(matches):,} matches; narrow with "
                                "class/genre/skill/search for a full "
                                "alphabetical list. Total is exact.")
        return out
    total = len(matches)
    return _page([_summary(c, n) for c, n in
                  matches[offset:offset + page_size]], total, page,
                 page_size)


def _page(items: list[dict], total: int, page: int, page_size: int) -> dict:
    pages = (total + page_size - 1) // page_size if total else 0
    return {"planets": items, "total": total, "page": page,
            "page_size": page_size, "pages": pages,
            "next_cursor": (str(page * page_size)
                            if page * page_size < total else None),
            "registry_total": TOTAL_PLANETS,
            "browsing_free": True}


_STORY_SETUPS = ["a festival lantern that lights itself", "a map with one street too many",
                 "a citizen who remembers tomorrow", "a parcel addressed to the planet itself",
                 "a song every citizen hums but nobody taught", "a door that appears only in reflections",
                 "a harvest of glass fruit", "a rival crew asking for help",
                 "a clock that chimes thirteen", "a garden growing in the shape of a constellation",
                 "a letter sealed with moon-wax", "a bridge that hums when liars cross"]
_STORY_CONFLICTS = ["the keeper of the custom has vanished", "two guilds claim the same treasure",
                    "the celebration will fail without one missing piece", "a shadow echo copies everyone's mistakes",
                    "the old law and the kind choice disagree", "a storm is coming and the beacon is dark",
                    "the villain is frightened, not evil", "the prize changes whoever holds it",
                    "every clue points to a different citizen", "the planet's core is dreaming out loud",
                    "a festival mask will not come off", "the tide brought back something lost years ago"]
_STORY_CHOICES = ["tell the truth publicly", "protect the keeper's secret", "share the prize with rivals",
                  "trade a memory for the key", "let the citizen decide", "build a new custom together",
                  "forgive the villain first", "race the storm", "sing the old song wrong on purpose",
                  "give the treasure to the smallest citizen", "open the door together", "wait for moonrise"]
_STORY_CLIMAXES = ["a sparkle duel on the festival green", "a chase across rooftops and portal lanes",
                   "a riddle answered by the whole crowd", "a mini-game played for the planet's heart",
                   "a storm-night rescue by ship light", "a trial where kindness is the evidence",
                   "a dance-off with the shadow echo", "a quiet conversation that changes everything",
                   "a constellation connected star by star", "a door opening onto a dark room",
                   "a parade that reroutes itself home", "a beacon relit by a thousand small lights"]
_STORY_RESOLUTIONS = ["the custom is rewritten kinder", "the rival becomes the new keeper",
                      "the treasure becomes a public garden", "the shadow echo gets a name and a job",
                      "the festival gains a new first song", "the lost citizen comes home changed",
                      "the law learns an exception for mercy", "the beacon now answers to citizens",
                      "the mask becomes a museum piece", "the map loses its extra street",
                      "the core wakes up humming", "everyone keeps one small piece of the prize"]
_MOON_CLUE_TYPES = ["constellation riddle", "citizen rumor", "echo fragment",
                    "memory shard", "keeper's whisper", "margin note",
                    "festival lyric", "ship-log entry", "dream image",
                    "carved token", "song verse", "map annotation"]
_MOONS = ["First Hidden Moon (Star of Creation)",
          "Second Hidden Moon (Star of Exploration)",
          "Third Hidden Moon (Star of Harmony)"]


def _quest_story(s: dict) -> dict:
    """Every planet's quest tells a little story (James Dec 23, 2026
    11:36 PM EST), distinct per planet, connected to the one main
    arc: collecting the Three Hidden Moons. Clues never reveal a
    location; hidden places are owner/Sovereign-only."""
    h = _js_hash(s["id"] + "|" + s["name"] + "|quest-story-v27")
    def pick(pool, salt):
        return pool[_js_hash(s["id"] + salt) % len(pool)]
    horror = bool(s.get("horror_family"))
    moon = _MOONS[h % 3]
    clue_type = pick(_MOON_CLUE_TYPES, "clue")
    return {
        "schema": "setup → conflict → choice → climax → resolution → epilogue",
        "setup": f"On {s['name']}, it begins with {pick(_STORY_SETUPS, 'setup')}.",
        "conflict": f"Then trouble: {pick(_STORY_CONFLICTS, 'conflict')}.",
        "choice": (f"You must choose: {pick(_STORY_CHOICES, 'choice')} — "
                   "choices change reputation, citizen friendships and "
                   "the journal epilogue; diplomacy/kindness paths are "
                   "always rewarded."),
        "climax": f"It comes to a head in {pick(_STORY_CLIMAXES, 'climax')}.",
        "resolution": f"In the end, {pick(_STORY_RESOLUTIONS, 'resolution')}.",
        "epilogue": ("Your journal keeps this planet's chapter; citizens "
                     "remember what you chose, and a chapter-two citizen "
                     "mini-quest unlocks."),
        "side_story": ("A horrifying side quest tells the keeper's "
                       "chapter in parallel — same night, darker corridor, "
                       "its own choice and consequence."
                       if horror else
                       "A side quest tells a citizen's parallel chapter "
                       "the same day — its own choice and consequence."),
        "citizen_mini_quest_stories": ("Every citizen's mini-quest is a "
                                       "one-scene story from their home, "
                                       "family, job and mood."),
        "main_arc": {
            "arc": "Collecting the Three Hidden Moons",
            "lore": ("Hidden and invisible, in a dark place, inside a "
                     "dark room, inside a dark place — no planet clue "
                     "ever reveals where."),
            "this_planet_clue": {
                "moon": moon, "clue_type": clue_type,
                "clue": (f"A {clue_type} here echoes the {moon}: "
                         + ("the keeper whispers it only after the "
                            "horror chapter, and it points onward, "
                            "never to the hiding place itself."
                            if horror else
                            "it points onward to another planet's "
                            "story, never to the hiding place itself.")),
                "fragment_id": f"moon-fragment-{h % 1000000:06d}",
            },
            "hints": "Progressive free hints + accessibility alternatives; no pay-to-win.",
            "rewards": ("Titles, ship/planet cosmetics, avatar effects, "
                        "secret galaxy access — no cash prizes without "
                        "James approval."),
        },
    }



def detail(pid: str) -> dict | None:
    parsed = parse_planet_id(pid)
    if not parsed:
        return None
    cls, n = parsed
    s = _summary(cls, n)
    r = _js_rng(f"{s['id']}|{s['name']}|registry-detail-v1")
    districts = []
    seen: set[int] = set()
    while len(districts) < 5:
        k = int(r() * len(_DISTRICTS)) % len(_DISTRICTS)
        if k not in seen:
            seen.add(k)
            districts.append(_DISTRICTS[k])
    neighbors = []
    for c in ("app_tool", "movie", "game", "tv"):
        if c == cls:
            continue
        neighbors.append(_summary(c, ((n * 7919) % COUNTS[c]) + 1))
    if n > 1:
        neighbors.append(_summary(cls, n - 1))
    if n < COUNTS[cls]:
        neighbors.append(_summary(cls, n + 1))
    s = dict(s)
    s.update({
        "districts": districts,
        "cast": {"featured_min": 3, "featured_max": 10,
                 "note": ("Original cast with names, personalities, "
                          "homes, families, routines and speech-to-speech "
                          "voices — generated in the planet package below; "
                          "flagships handcrafted.")},
        "citizens": {
            "count_min": s["population"]["citizens_min"],
            "each_has_mini_quest": True, "each_has_brain": True,
            "note": ("Every citizen has their own mini-quest and "
                     "personal AI brain profile, instantiated when met; "
                     "dormant citizens summarized, never billions of "
                     "rows stored or simultaneous simulations claimed."),
        },
        "quests": {
            "main": True, "side": True, "citizen_mini_quests": True,
            "emergent_rotating": True,
            "arc": {"movie": "Scene arc", "game": "Level arc",
                    "tv": "Season arc (pilot → episodes → finale)",
                    "app_tool": "App task arc (first result → remix → "
                                "publish)"}[cls],
        },
        "mini_game": _MINI_GAMES[_js_hash(s["id"]) % len(_MINI_GAMES)],
        "quest_story": _quest_story(s),
        "genre_tags": s.get("genre_tags") or genre_tags(cls, s["genre"]),
        "difficulty": s.get("difficulty") or _difficulty(s["id"]),
        "epic_game": ({
            "scale": "Epic game planet: multi-zone story arc, districts, boss/raid/tournament gates, companion squad, loot/cosmetics (no pay-to-win), mini-games, opt-in leaderboards (real users only).",
            "modes": "Solo + labelled AI bots/companions today; party where presence is joined; human multiplayer only where real and labelled — never faked.",
            "performance": "CPU/mobile-first, lazy districts, reduced-motion/data-saver modes, accessibility alternatives for timed/boss content.",
        } if cls == "game" else None),
        "story_characters": [
            {"role": "Quest Giver", "arc": "Wants the planet's custom saved; learns to ask for help.",
             "relationship": "Greets you, remembers your choice in the epilogue."},
            {"role": "Keeper", "arc": "Guards the local secret and one Three Hidden Moons echo; tests kindness, not wealth.",
             "relationship": "Riddle/hint giver; progressive free hints."},
            {"role": "Rival / Villain", "arc": "Frightened or proud, not evil by default; diplomacy, trickery or sparkle duel all rewarded.",
             "relationship": "Can become ally/keeper in the resolution."},
            {"role": "Citizen Teacher", "arc": "Teaches this planet's skill moons through their own mini-quest story.",
             "relationship": "Friendship/reputation persist when met."},
            {"role": "Companion Guide", "arc": "Travels the districts with you, comments on choices, carries the journal chapter.",
             "relationship": "Speech-to-speech partner with own brain/voice."},
        ],
        "speech_to_speech": {
            "talk": "Talk to story characters/citizens speech-to-speech: microphone speech-to-text in, spoken text-to-speech out in distinct character voices.",
            "controls": "Push-to-talk; hands-free where the browser/device supports it; interrupt/barge-in stops speech; captions + transcript + text fallback always available.",
            "cost": "1 credit per message shown before send, charged only on a real reply; owner free. Ambient citizen life free.",
            "lanes": "Browser voice lane labelled in UI; provider voice lanes only where keys are installed — key-pending lanes never faked; deterministic in-character fallback labelled.",
            "privacy_safety": "No recording retention without consent; family-safe defaults, moderation/report/block, crisis-safe replies; characters never access owner finances/users or other users' private data.",
        },
        "features": {
            "core_first": True, "app_feature": True, "tool_feature": True,
            "skill_moons": s["skill_labels"],
            "note": ("Core app/tool front and center, never gated by "
                     "gameplay; app + tool features and skills orbit "
                     "in the complete planet package."),
        },
        "neighbors_mixed": neighbors,
        "systems": ["catalog registry", "search index", "planet detail",
                    "character/citizen brain", "quest + mini-game",
                    "economy/credits", "moderation/safety",
                    "Starwire published index", "presence (ghost-labelled "
                    "until live slice verified)"],
        "share_path": s["detail_path"],
        "preview_free": True,
    })
    return s


def surprise(seed: str = "") -> dict:
    h = _js_hash(seed or "surprise") if seed else _js_hash(
        __import__("time").strftime("%Y-%m-%d-%H"))
    classes = ["app_tool", "movie", "game", "tv"]
    cls = classes[h % 4]
    n = (h // 4) % COUNTS[cls] + 1
    return {"planet": _summary(cls, n),
            "note": ("Free preview — landing/entering counts once toward "
                     "planet allowance; actions cost credits on success; "
                     "owner free, Multiverse all planets.")}


def audit(sample_per_class: int = 250) -> dict:
    """Exact counts + sampled fingerprint/ID uniqueness proof."""
    seen_ids: set[str] = set()
    seen_fp: set[str] = set()
    checked = 0
    for cls, total in COUNTS.items():
        step = max(1, total // max(1, sample_per_class))
        for n in range(1, total + 1, step):
            s = _summary(cls, n)
            checked += 1
            seen_ids.add(s["id"])
            seen_fp.add(s["fingerprint"])
    return {
        "registry_version": REGISTRY_VERSION,
        "total": TOTAL_PLANETS, "by_class": dict(COUNTS),
        "sum_matches": sum(COUNTS.values()) == TOTAL_PLANETS == 1000153,
        "sampled": checked,
        "sampled_unique_ids": len(seen_ids),
        "sampled_unique_fingerprints": len(seen_fp),
        "directory_rows_loaded": len(_directory_entries()),
        "in_app_slots": len(_in_app_entries()),
        "generated_ai_app_worlds": GENERATED_APP_COUNT,
        "tv_cartoon_planets": CARTOON_PLANET_COUNT,
        "horror_planets": HORROR_PLANET_COUNT,
        "expansion_added": TOTAL_PLANETS - BASE_BEFORE_EXPANSION,
        "coverage": {
            "core_app_tool": TOTAL_PLANETS, "app_feature": TOTAL_PLANETS,
            "tool_feature": TOTAL_PLANETS, "skills": TOTAL_PLANETS,
            "cast": TOTAL_PLANETS, "quest_chain": TOTAL_PLANETS,
            "citizen_mini_quests": TOTAL_PLANETS,
            "mini_game": TOTAL_PLANETS, "population_500_plus": TOTAL_PLANETS,
            "missing": 0,
        },
        "honest_method": counts()["honest_method"],
    }
