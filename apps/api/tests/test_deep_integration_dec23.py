"""Dec 23, 2026 deep integration in ONE version of Magic of AI.

Phase 0 tier audit honesty: B only with header evidence, C/D are
candidates (still external), counts exact, inside-first ranking,
workflow embedded steps, library endpoints registered + guarded.
"""
import json
import re
from pathlib import Path

from core import free_directory, tool_graph

ROOT = Path(__file__).resolve().parents[3]


def test_tier_counts_exact_one_version():
    c = free_directory.counts()
    assert c["directory_total"] == 49725
    assert c["in_app_tools"] == 428
    assert c["embedded_verified"] == 186
    assert c["external_only"] == 49539
    assert c["runs_inside_total"] == 614
    assert c["grand_total"] == 50153
    # A(428) + B(186) + E(49539) = grand total; D lanes not double-counted
    assert 428 + c["embedded_verified"] + c["external_only"] == c["grand_total"]
    assert c["by_candidate"]["C_open_source_port_candidate"] == 18014
    assert c["by_candidate"]["D_free_api_candidate_unverified"] == 2
    assert "ONE version" in c["note"]


def test_planet_types_ai_apps_and_cast_coverage():
    """James Dec 23: planets first, then cast; further net-new
    planets are AI apps. Classification stays honest by source."""
    c = free_directory.counts()
    assert c["by_planet_type"] == {"ai_app": 27112, "ai_tool": 22613}
    assert c["grand_by_planet_type"] == {
        "ai_app": 27540, "magic_similar_app": 10, "magic_feature_skill_planet": 8, "magic_game_planet": 1,
        "external_free_ai_app": 27112, "ai_tool": 22613, "tool": 0}
    assert "verified AI apps" in c["next_harvest_rule"]
    cov = c["cast_coverage"]
    assert cov["planets"] == 49725
    assert cov["planets_with_cast"] == 49725
    assert cov["missing_cast"] == 0
    assert cov["cast_size_min"] == 3 and cov["cast_size_max"] == 5
    assert cov["cast_size_average"] == 4.0
    assert cov["total_characters"] == 198886
    assert cov["style_families"] == 12
    assert cov["voice_profile_every_character"] is True
    assert free_directory.planet_type_for("huggingface_spaces") == "ai_app"
    assert free_directory.planet_type_for("directory_verified") == "ai_app"
    assert free_directory.planet_type_for("vscode_extension") == "ai_tool"
    assert free_directory.planet_type_for("npm_tool") == "ai_tool"
    assert free_directory.planet_type_for("unknown_source") == "tool"
    # Featured studio worlds: 7-10 cast, deterministic.
    assert 7 <= free_directory.cast_count_for_planet(
        "Heartlight Haven", "Companion & avatar world", True) <= 10
    assert free_directory.cast_count_for_planet(
        "Heartlight Haven", "Companion & avatar world", True) == \
        free_directory.cast_count_for_planet(
            "Heartlight Haven", "Companion & avatar world", True)


def test_embedded_only_with_evidence():
    data = json.loads((ROOT / "apps/api/data/integration_tiers.json").read_text())
    embeds = data["verified_embeds"]
    assert len(embeds) == 186
    assert data["meta"]["one_version"] is True
    assert data["meta"]["checked_hf_top"] == 240
    urls = set()
    for e in embeds:
        assert re.fullmatch(r"https://[a-z0-9-]+\.hf\.space", e["embed_url"])
        assert e["url"].startswith("https://huggingface.co/spaces/")
        assert "frame-ancestors" in e["evidence"]
        assert e["url"] not in urls
        urls.add(e["url"])
        tool = free_directory.by_url(e["url"])
        assert tool and tool["tier"] == "B" and tool["runs_inside"]
    # brand-confusing / biometric exclusions stay external
    _, entries = free_directory._load()
    for e in entries:
        if e["name"] in ("MIDJOURNEY", "Sparc3D", "ElevenLabs TTS"):
            assert e["tier"] == "E" and not e["runs_inside"]


def test_tier_filters_and_inside_first():
    inside = free_directory.search(tier="inside", page_size=24)
    assert inside["total"] == 186
    assert all(t["runs_inside"] and t["embed_url"] for t in inside["tools"])
    ext = free_directory.search(tier="external", page_size=5)
    assert ext["total"] == 49539
    assert all(not t["runs_inside"] for t in ext["tools"])
    cand_c = free_directory.search(tier="C", page_size=5)
    assert cand_c["total"] == 18014
    assert all(t["candidate"].startswith("C_") and not t["runs_inside"]
               for t in cand_c["tools"])
    recs = free_directory.recommend("background removal", limit=5)
    assert recs[0]["tier"] == "B" and recs[0]["embed_url"].endswith(".hf.space")


def test_workflow_embedded_step_opens_viewer():
    plan = tool_graph.plan_workflow("remove background from my photo")
    kinds = [st["kind"] for st in plan["steps"]]
    assert "embedded_free" in kinds
    step = next(st for st in plan["steps"] if st["kind"] == "embedded_free")
    assert step["surface"].startswith("/tools?embed=https%3A%2F%2F")
    assert "1 credit" in step["cost"] and "owner free" in step["cost"]


def test_library_endpoints_registered_and_viewer_ui():
    router_src = (ROOT / "apps/api/routers/tools.py").read_text()
    for path in ('"/library"', '"/library/favorite"', '"/library/recent"'):
        assert path in router_src
    assert "unknown directory tool" in router_src
    ui = (ROOT / "apps/web/components/FreeDirectoryClient.tsx").read_text()
    assert "sandbox=" in ui and 'referrerPolicy="no-referrer"' in ui
    assert "Runs in Magic of AI" in ui
    assert "Your favorites" in ui and "Recently launched" in ui
    # viewer only accepts hf.space embeds (no arbitrary iframe injection)
    assert "hf\\.space" in ui


def test_new_real_tools_registered():
    lib = (ROOT / "apps/web/lib/realTools.ts").read_text()
    for fn in ("keywordHashtags", "readabilityTone", "markdownTable",
               "colorPalette", "passphrase", "formatJson", "testRegex",
               "csvJsonConvert"):
        assert f"export function {fn}" in lib
    page = (ROOT / "apps/web/app/(user)/real-tools/page.tsx").read_text()
    for tool_id in ("keywords", "readability", "mdtable", "palette",
                    "passphrase", "json", "regex", "csvjson"):
        assert f'["{tool_id}"' in page


def test_every_tool_has_launch_path_official_only():
    c = free_directory.counts()
    lo = c["launch_options"]
    assert lo["open_inside"] == 186
    assert lo["launch_official"] == 49725
    assert lo["download_official"] == 6229
    assert lo["add_to_home_screen"] == 27112
    _, entries = free_directory._load()
    official_install_hosts = (
        "marketplace.visualstudio.com", "addons.mozilla.org",
        "www.npmjs.com", "pypi.org")
    for e in entries:
        opts = e["launch_options"]
        # every tool: at least official launch; inside only if B
        assert opts["launch_official"].startswith("https://")
        assert opts["open_inside"] == (e["tier"] == "B")
        if e["download_url"]:
            # download only where entry IS the official install page
            assert e["download_url"] == e["url"]
            assert any(h in e["download_url"] for h in official_install_hosts)
            assert "official" in e["download_label"].lower()
        # no unofficial APK/mirror/cracked download signals anywhere
        hay = (e["url"] + " " + e["download_url"]).lower()
        for bad in (".apk", "apkpure", "apkcombo", "uptodown", "cracked", "mod apk"):
            assert bad not in hay, e["name"]


def test_launch_sheet_ui():
    ui = (ROOT / "apps/web/components/FreeDirectoryClient.tsx").read_text()
    for needle in ("🚀 Launch", "Open inside Magic of AI",
                   "Launch official site", "Add to Home screen",
                   "Install Magic of AI", "Save to your library",
                   "downloads are never hosted by Magic of AI"):
        assert needle in ui, needle
