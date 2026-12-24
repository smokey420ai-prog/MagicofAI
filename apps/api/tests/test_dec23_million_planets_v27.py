"""v27 million-planet expansion (James Dec 23, 2026 11:29-11:36 PM
EST): +800,000 planets to exactly 1,000,153 base, TV Cartoon
Planets, Horror Planets, every quest tells a story connected to
collecting the Three Hidden Moons, Credit Pack Store every planet,
80 skills, database/search boost. Local only until James approves
push/deploy; live remains v25/200,153 until verified otherwise."""
from __future__ import annotations

import os
import sys
from pathlib import Path

os.environ.setdefault("DATABASE_URL", "sqlite:////tmp/dec23-v27.db")
os.environ.setdefault("SEED_DEMO", "false")
os.environ.setdefault("ENV", "dev")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "..", "packages", "db"))

from core import planet_registry as reg  # noqa: E402
from core import tool_skills  # noqa: E402
from core import multiverse_network as net  # noqa: E402
from core import database_map  # noqa: E402

REPO = Path(__file__).resolve().parents[3]
WEB = REPO / "apps" / "web"


def test_exact_arithmetic_allocation():
    assert reg.COUNTS == {"app_tool": 250153, "movie": 250000,
                          "game": 250000, "tv": 250000}
    assert reg.TOTAL_PLANETS == 1000153
    assert reg.TOTAL_PLANETS - reg.BASE_BEFORE_EXPANSION == 800000
    c = reg.counts()
    assert c["app_tool_breakdown"]["generated_ai_app_worlds"] == 200000
    assert c["app_tool_breakdown"]["runs_inside_total"] == 200614
    assert c["app_tool_breakdown"]["external_launch_only"] == 49539


def test_boundaries_and_existing_ids_stable():
    assert reg.detail("movie-1")["name"].startswith("Velvet Harbor #1")
    assert "—" not in reg.detail("movie-50000")["name"].split("#50,000")[1]
    assert reg.detail("movie-50001") is not None
    assert reg.detail("movie-250000") is not None
    assert reg.detail("movie-250001") is None
    assert reg.detail("app-tool-50154")["subtype"] == "generated_ai_app_world"
    assert reg.detail("app-tool-250153") is not None
    assert reg.detail("app-tool-250154") is None
    assert reg.detail("tv-250000") is not None
    assert reg.detail("nope-999") is None
    tail = reg.browse(page=41674, page_size=24)  # near mixed tail
    assert tail["total"] == 1000153
    last = reg._mixed_order(1000152, 1)
    assert last == [("app_tool", 250153)]


def test_tv_cartoon_subcollection_exact():
    assert reg.CARTOON_PLANET_COUNT == 80000
    assert sum(1 for i in range(50000, 250000) if reg._cartoon(i)) == 80000
    from collections import Counter
    fams = Counter(reg._cartoon(i)["family"]
                   for i in range(50000, 250000) if reg._cartoon(i))
    assert len(fams) == 8 and set(fams.values()) == {10000}
    d = reg.detail("tv-50001")
    assert d["subcollection"] == "TV Cartoon Planets"
    assert "Cartoon World" in d["name"]
    assert "voice_acting" in d["skills"]
    assert reg.browse(genre="TV Cartoon Planets")["total"] == 80000
    assert reg.browse(q="cartoon")["total"] >= 80000


def test_horror_subcollection_exact_and_safe():
    assert reg.HORROR_PLANET_COUNT == 26000
    for cls, want in [("movie", 10000), ("game", 10000), ("tv", 6000)]:
        assert sum(1 for i in range(250000) if reg._horror(cls, i)) == want
    d = reg.detail("movie-50008")
    assert d["subcollection"] == "Horror Planets"
    assert d["horror_family"] and d["content_rating"]
    assert "reduced-scares" in d["safety_controls"]
    assert "no gore" in d["safety_controls"]
    assert reg.browse(genre="Horror Planets")["total"] == 26000
    # cartoon planets never horror (family-safe satire preserved)
    assert not any(reg._cartoon(i) and reg._horror("tv", i)
                   for i in range(50000, 250000, 997))


def test_every_planet_quest_story_and_three_moons_clue():
    samples = ["app-tool-1", "app-tool-50154", "app-tool-250153",
               "movie-1", "movie-50008", "movie-250000",
               "game-42", "game-250000", "tv-50001", "tv-50108",
               "tv-250000"]
    stories = set()
    for pid in samples:
        d = reg.detail(pid)
        st = d["quest_story"]
        for key in ["setup", "conflict", "choice", "climax",
                    "resolution", "epilogue", "side_story"]:
            assert st[key], (pid, key)
        clue = st["main_arc"]["this_planet_clue"]
        assert "Hidden Moon" in clue["moon"]
        assert "never to the hiding place" in clue["clue"]
        assert "dark room" in st["main_arc"]["lore"]
        stories.add((st["setup"], st["conflict"], st["climax"]))
    assert len(stories) >= 8  # distinct local storylines


def test_skills_80_parity_and_search():
    assert len(tool_skills.SKILLS) == 80
    pkg = (WEB / "lib" / "planetPackage.ts").read_text()
    for sid in ["world_building", "quest_design", "citizen_brain_design",
                "live_presence_social", "creator_marketplace",
                "deep_research_reports", "media_restoration",
                "voice_acting", "interactive_story", "data_storytelling",
                "workflow_chaining", "localization", "safety_moderation",
                "planet_economy"]:
        assert sid in pkg, sid
        assert tool_skills.skill_label(sid) != sid.replace("_", " ")
    assert reg.browse(skill="quest_design")["total"] > 100000
    assert reg.browse(cls="tv", skill="animation")["total"] == 80000


def test_search_correctness_samples():
    assert reg.browse(q="ember reach")["total"] == 40125
    assert reg.browse(q="velvet harbor")["total"] == 7543
    assert reg.browse(q="movie-123456")["total"] == 1
    assert reg.browse(q="nebulaforge")["total"] == 125
    assert reg.browse(q="zzzqqq")["total"] == 0
    assert reg.browse(cls="movie", genre="Wizard Fantasy")["total"] == 12500


def test_network_and_database_boost():
    g = net.graph_counts()
    assert g["planets"] == 1000153
    assert g["citizens_min"] == 1000153 * 500
    assert g["citizens_expected_model"] == round(1000153 * 1325)
    assert g["addressable_edges"] == 1000153 * 9
    assert g["skills"] == 80
    stores = {s["id"] for s in database_map.STORES}
    assert {"brain_memory_rag", "search_index_shards",
            "credit_store_economy", "moderation_trust"} <= stores
    assert len(database_map.STORES) == 15


def test_credit_store_every_planet_and_copy():
    detail = (WEB / "components" / "PlanetDetailClient.tsx").read_text()
    assert "<CreditPackStore worldName={planet.name}" in detail
    store = (WEB / "components" / "CreditPackStore.tsx").read_text()
    assert "CREDIT_PACKS" in store
    tiers = (WEB / "lib" / "tiers.ts").read_text()
    for credits, price in [(500, 3), (1000, 5), (3000, 10), (5000, 15),
                           (10000, 25), (25000, 50), (50000, 90),
                           (75000, 125), (100000, 160), (200000, 300)]:
        assert f"{{ credits: {credits}, price: {price} }}" in tiers
    version = (WEB / "lib" / "version.ts").read_text()
    assert "Credit Pack Store on every planet" in version
    assert "80,000 original TV Cartoon Planets" in version
    panel = (WEB / "components" / "PlanetPackagePanel.tsx").read_text()
    assert "Three Hidden Moons" in panel
    assert "Reduced scares" in panel
    assert "Exit horror planet" in panel


def test_no_copied_show_names_in_new_surfaces():
    banned = ["South Park", "Rick and Morty", "Hogwarts", "Harry Potter",
              "Fortnite", "Avengers"]
    for rel in ["components/TvWorldsClient.tsx",
                "components/ThreeStarsClient.tsx",
                "lib/planetPackage.ts"]:
        text = (WEB / rel).read_text()
        for b in banned:
            assert b not in text, (rel, b)
    reg_text = (REPO / "apps/api/core/planet_registry.py").read_text()
    for b in banned:
        assert b not in reg_text, b


def test_audit_sample_unique():
    a = reg.audit(sample_per_class=250)
    assert a["sum_matches"] is True
    assert a["sampled_unique_ids"] == a["sampled"]
    assert a["sampled_unique_fingerprints"] == a["sampled"]
    assert a["coverage"]["missing"] == 0
    assert a["tv_cartoon_planets"] == 80000
    assert a["horror_planets"] == 26000


def test_all_genres_taxonomy_coverage():
    assert len(reg.GENRE_TAXONOMY) == 48
    for tag in ["Comedy", "Fantasy", "Sci-Fi", "Horror", "Romance",
                "Cyberpunk", "Steampunk", "RPG", "Animated Cartoon",
                "Documentary & News", "Parallel Worlds"]:
        assert tag in reg.GENRE_TAXONOMY
        assert reg.browse(genre=tag, page_size=1)["total"] >= 10000, tag
    d = reg.detail("game-42")
    assert len(d["genre_tags"]) >= 2


def test_difficulty_epic_story_characters_speech():
    tiers = {reg._difficulty(f"movie-{n}")["tier"] for n in range(1, 5001)}
    assert "Mythic — Extremely Difficult" in tiers
    assert "Gentle" in tiers
    d = reg.detail("game-250000")
    assert d["epic_game"] and "no pay-to-win" in d["epic_game"]["scale"]
    assert "never faked" in d["epic_game"]["modes"]
    roles = {c["role"] for c in d["story_characters"]}
    assert {"Quest Giver", "Keeper", "Citizen Teacher"} <= roles
    speech = d["speech_to_speech"]
    assert "speech-to-text" in speech["talk"]
    assert "captions" in speech["controls"]
    assert "1 credit" in speech["cost"] and "owner free" in speech["cost"]
    assert "never faked" in speech["lanes"]
    extreme = next(reg._difficulty(f"game-{n}") for n in range(1, 100000)
                   if reg._difficulty(f"game-{n}")["extreme_optional"])
    assert extreme["checkpoints"] and "free hints" in extreme["hints"]
