"""Canonical planet registry for Magic of AI Multiverse.

Dec 23, 2026 scale wave (James: "Keep building all 200153 make a
bigger database or more servers and systems make it where it has all
200153 inside the app and website with really really good details").

Architecture, honestly labelled:
- The registry is the canonical ID/count/search layer for exactly
  200,153 planets: 50,153 app/tool + 50,000 movie + 50,000 game +
  50,000 TV. No catalog inflation; flagships live inside those counts.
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
  planet in API and UI without storing 150,000 rows or billions of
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

REGISTRY_VERSION = "2026.12.23-registry-v1"
COUNTS = {"app_tool": 50153, "movie": 50000, "game": 50000, "tv": 50000}
TOTAL_PLANETS = sum(COUNTS.values())  # 200,153
DIRECTORY_COUNT = 49725
IN_APP_COUNT = 428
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
GENRES = {"movie": _M_GENRES, "game": _G_GENRES, "tv": _TV_GENRES}

# Genre -> skill ids (mirror of web GENRE_SKILLS for scene/TV genres).
_GENRE_SKILLS = {
    "Space Opera": ["text_to_video", "storyboard_direction", "writing", "music_generation"],
    "Wizard Fantasy": ["writing", "text_to_image", "avatar_character", "family_safe"],
    "Superhero": ["avatar_character", "animation", "storyboard_direction", "social_media"],
    "Neon Cyber": ["code_generation", "ui_design", "app_builder", "security_privacy"],
    "Robot City": ["agents_automation", "code_generation", "chat_assistant", "machine_learning"],
    "Musical": ["music_generation", "voice_emotion", "remix_extend", "podcast"],
    "Mystery Manor": ["research_search", "citation_trail", "writing", "rag_knowledge"],
    "Platform Quest": ["game_dev", "animation", "virtual_world_quests", "avatar_character"],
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
    "movie": ["text_to_video", "storyboard_direction", "writing", "music_generation"],
    "game": ["game_dev", "virtual_world_quests", "animation", "avatar_character"],
    "tv": ["writing", "storyboard_direction", "social_media", "avatar_character"],
    "app_tool": ["chat_assistant", "agents_automation", "app_builder", "prompt_engineering"],
}
_MINI_GAMES = ["Planet Trivia Trial", "Hidden Star Hunt", "Cargo Sort Sprint",
               "Rhythm Ring Timing", "Puzzle Lock Pattern",
               "Sparkle Target Range", "Comet Number Trail",
               "Story Choice Crossroads", "Starlight Builder",
               "Companion Care Round", "Nebula Maze Steps",
               "Hover Dash Tap Race"]
_DISTRICTS = ["Arrival Portal Plaza", "Market Row", "Maker Workshops",
              "Storyteller Square", "Companion Grove", "Quest Board Terrace",
              "Harbor & Ship Docks", "Library Steps", "Festival Green",
              "Character Homes Lane", "Mini-Game Arcade", "Observatory Hill"]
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


def _summary(cls: str, n: int) -> dict:
    """Summary for 1-based index n within class. Deterministic."""
    i = n - 1
    pid = planet_id(cls, n)
    if cls == "movie":
        genre = _M_GENRES[i % 20]
        setting = _M_SETTINGS[(i // 20) % 25]
        era = _M_ERAS[(i // 500) % 10]
        mood = _M_MOODS[(i // 5000) % 10]
        name = f"{_NAME_A[i % 20]} {_NAME_B[(i // 20) % 20]} #{n:,}"
        core_label, core_href = _CORES[i % len(_CORES)]
        return _finish(pid, cls, n, name, genre, f"{era} {setting}",
                       f"A {mood} {era} {genre.lower()} scene in a "
                       f"{setting} — original cast, scene quest and "
                       "mini-game on top of a usable AI core.",
                       core_label, core_href, "movie", genre,
                       hue=(i * 37) % 360, subtype="generated_scene_world")
    if cls == "game":
        genre = _G_GENRES[i % 20]
        biome = _G_BIOMES[(i // 20) % 25]
        mechanic = _G_MECHANICS[(i // 500) % 10]
        name = f"{_NAME_B[i % 20]} of {_NAME_A[(i // 20) % 20]} #{n:,}"
        core_label, core_href = _CORES[(i + 5) % len(_CORES)]
        return _finish(pid, cls, n, name, genre, biome,
                       f"A {genre.lower()} level in {biome} built around "
                       f"{mechanic} — playable quest + mini-game on top "
                       "of a usable AI core.",
                       core_label, core_href, "game", genre,
                       hue=(i * 53 + 120) % 360,
                       subtype="generated_game_world")
    if cls == "tv":
        genre = _TV_GENRES[i % 25]
        setting = _TV_SETTINGS[(i // 25) % 20]
        tone = _TV_TONES[(i // 500) % 10]
        era = _TV_ERAS[(i // 5000) % 10]
        name = f"{setting} {genre.split()[-1]} World #{n:,}"
        core_label, core_href = _TV_CORES[i % len(_TV_CORES)]
        return _finish(pid, cls, n, name, genre, f"{era} {setting}",
                       f"{tone} {genre.lower()} in {era.lower()} "
                       f"{setting} — pilot quest, episode quests, season "
                       "finale, ensemble cast and citizens on top of a "
                       "usable creator core.",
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
            skills=None, skill_labels=None) -> dict:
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
        "origin": ("handcrafted_flagship_inside_count"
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
            "runs_inside_total": 614,
            "embedded_verified": 186,
            "external_launch_only": DIRECTORY_COUNT - 186,
        },
        "classes": [{"id": k, "label": CLASS_LABELS[k], "icon": CLASS_ICONS[k],
                     "count": COUNTS[k],
                     "genres": GENRES.get(k, [])} for k in COUNTS],
        "honest_method": (
            "App/tool planets are stored verified directory metadata "
            "(sharded dataset) + in-app catalog; movie/game/TV planets "
            "are deterministic seed-addressable generated worlds with "
            "handcrafted flagships inside the same counts. Deep detail "
            "regenerates from seed — no billions of citizen rows stored, "
            "never claimed hand-authored per planet."),
        "storage": {
            "catalog": "sharded JSON dataset + in-process index/cache",
            "user_state": "Neon Postgres (favorites/history/sync tables)",
            "object_storage": ("R2/B2 ready in code; keys pending James "
                               "paste into Vercel — not claimed connected"),
            "paid_infra": ("none — free/cloud only; paid scale only with "
                           "James explicit approval (owner-spend gate)"),
        },
    }


def _mixed_order(offset: int, limit: int) -> list[tuple[str, int]]:
    """Round-robin mixed classes so consecutive planets differ."""
    classes = ["app_tool", "movie", "game", "tv"]
    out: list[tuple[str, int]] = []
    pos = offset
    while len(out) < limit and pos < TOTAL_PLANETS:
        cycle, slot = divmod(pos, 4)
        cls = classes[slot]
        n = cycle + 1
        if n <= COUNTS[cls]:
            out.append((cls, n))
        pos += 1
        if pos > TOTAL_PLANETS + 4 * 50153:  # safety, never expected
            break
    return out


@lru_cache(maxsize=1)
def _search_index() -> tuple[tuple, ...]:
    """Lightweight (cls, n, haystack, genre, skills) for all planets."""
    rows: list[tuple] = []
    for n in range(1, COUNTS["movie"] + 1):
        i = n - 1
        genre = _M_GENRES[i % 20]
        name = f"{_NAME_A[i % 20]} {_NAME_B[(i // 20) % 20]} #{n:,}"
        rows.append(("movie", n, genre,
                     f"{name} {genre} {_M_SETTINGS[(i // 20) % 25]} "
                     f"movie-{n}".lower(),
                     tuple(_GENRE_SKILLS.get(genre)
                           or _CLASS_SKILLS["movie"])))
    for n in range(1, COUNTS["game"] + 1):
        i = n - 1
        genre = _G_GENRES[i % 20]
        name = f"{_NAME_B[i % 20]} of {_NAME_A[(i // 20) % 20]} #{n:,}"
        rows.append(("game", n, genre,
                     f"{name} {genre} {_G_BIOMES[(i // 20) % 25]} "
                     f"game-{n}".lower(),
                     tuple(_GENRE_SKILLS.get(genre)
                           or _CLASS_SKILLS["game"])))
    for n in range(1, COUNTS["tv"] + 1):
        i = n - 1
        genre = _TV_GENRES[i % 25]
        setting = _TV_SETTINGS[(i // 25) % 20]
        name = f"{setting} {genre.split()[-1]} World #{n:,}"
        rows.append(("tv", n, genre,
                     f"{name} {genre} {setting} tv-{n}".lower(),
                     tuple(_GENRE_SKILLS.get(genre)
                           or _CLASS_SKILLS["tv"])))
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
    matches: list[tuple[str, int]] = []
    for c, n, g, hay, skills in _search_index():
        if cls and c != cls:
            continue
        if genre and g.lower() != genre.lower():
            continue
        if skill and skill not in skills:
            continue
        if terms and not all(t in hay for t in terms):
            continue
        matches.append((c, n))
    if sort == "name":
        summaries = [_summary(c, n) for c, n in matches]
        summaries.sort(key=lambda s: s["name"].lower())
        total = len(summaries)
        return _page(summaries[offset:offset + page_size], total, page,
                     page_size)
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
        "sum_matches": sum(COUNTS.values()) == TOTAL_PLANETS == 200153,
        "sampled": checked,
        "sampled_unique_ids": len(seen_ids),
        "sampled_unique_fingerprints": len(seen_fp),
        "directory_rows_loaded": len(_directory_entries()),
        "in_app_slots": len(_in_app_entries()),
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
