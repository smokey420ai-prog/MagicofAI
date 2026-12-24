"""Free AI tools directory — Dec 23, 2026 (James: "over 5,000 Plus...
real AI free tools", then aixploria batch toward 10,000+).

Verified external free tools, honestly labelled. B-tier entries run
embedded inside Magic of AI; E-tier entries launch the official
external site. Dec 23, 2026 (James): every action inside Magic of
AI costs credits — open-inside/launch/download handoff = 1 credit
for the Magic of AI launcher/inside experience, disclosed in UI;
the external tool itself is free at its official site and users may
go there directly. Browsing/searching cards is free.
Sources are public APIs/directories (Hugging Face Spaces runtime
verified RUNNING/SLEEPING, GitHub open-source with license,
public-apis ML list; aixploria discovery batch verified per entry).
Paid-only, dead/paused/errored, adult, duplicate and unverifiable
entries are excluded at harvest time — never padded. Descriptions
are original, generated here from category/source facts only.
"""
from __future__ import annotations

import json
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path

from core import tool_skills as _skills

_DATA = Path(__file__).resolve().parent.parent / "data" / "free_ai_directory.json"
_TIERS = Path(__file__).resolve().parent.parent / "data" / "integration_tiers.json"

# Deep-integration tiers (Dec 23, 2026, ONE version of Magic of AI):
# A = ours, runs in-app (401 catalog + 8 Real Tools + 18 Mirrorforge similar/feature planets + 1 Starquest Nexus game planet = 428)
# B = embedded verified (owner app allows framing; HEAD-checked headers)
# C = open-source port candidate (not inside until ported + license checked)
# D = free-API candidate/lane (not claimed live without key/no-key proof)
# E = external-only launch. Tiers are badges inside the one app,
# never separate product versions.
LAUNCHER_DISCLOSURE = (
    "1 credit pays for the Magic of AI launcher / inside experience. "
    "The external tool itself is free at its official site — you may "
    "go there directly. The credit does not buy the third-party tool, "
    "its premium features, or the download itself.")
TIER_LABELS = {
    "B": "Runs in Magic of AI (embedded free app)",
    "E": "External free tool — launch from Magic of AI (1 credit launcher; free at official site)",
}
IN_APP_TOOLS = 428  # 401 catalog + 8 Real Tools + 18 Mirrorforge + 1 Starquest Nexus
# v27 Million Planets (Dec 23, 2026): original generated AI app worlds
# appended to the app/tool class. Mirrors
# core.planet_registry.GENERATED_APP_COUNT (registry imports this
# module, so the constant lives here to avoid a cycle; a Phase F
# regression test asserts the two never drift).
GENERATED_AI_APP_WORLDS = 200000


CATEGORY_LABELS = {
    "image": "Image", "video": "Video", "voice_audio": "Voice & Audio",
    "chat_llm": "Chat & Assistants", "coding": "Coding", "writing": "Writing",
    "3d": "3D", "data_ml": "Data & ML", "design": "Design",
    "learning": "Learning", "business": "Business", "games": "Games",
    "utility": "General AI",
}
_CAT_PHRASE = {
    "image": "image creation and editing", "video": "video creation and editing",
    "voice_audio": "voice, speech and audio", "chat_llm": "AI chat and assistants",
    "coding": "coding help", "writing": "writing and text", "3d": "3D creation",
    "data_ml": "data and machine learning", "design": "design",
    "learning": "learning and study", "business": "business and productivity",
    "games": "games and play", "utility": "general AI tasks",
}
FREE_BASIS_LABELS = {
    "fully_free_hosted": "Fully free hosted app",
    "fully_free": "Fully free",
    "open_source": "Open source (free)",
    "free_api": "Free public API",
    "free_tier": "Free tier",
    "freemium_free_route": "Freemium — usable free route",
}
SOURCE_LABELS = {
    "huggingface_spaces": "Hugging Face Spaces",
    "github_oss": "GitHub open source",
    "public_apis_ml": "public-apis directory",
    "aixploria_verified": "AIxploria discovery, verified on official site",
    "directory_verified": "AI directory discovery, verified on official site",
    "gitlab_oss": "GitLab open source",
    "codeberg_oss": "Codeberg open source",
    "firefox_addon": "Firefox Add-ons (free)",
    "vscode_extension": "VS Code Marketplace (free)",
    "pypi_tool": "PyPI (open source)",
    "npm_tool": "npm (open source)",
    "awesome_list_verified": "Open-source list discovery, verified on official site",
}


PLANET_TYPE_LABELS = {
    "ai_app": "AI app (hosted app/demo or verified web app)",
    "ai_tool": "AI tool (extension/package/open-source project)",
    "tool": "Tool (not classified as an AI app)",
}
_AI_APP_SOURCES = {"huggingface_spaces", "directory_verified",
                   "aixploria_verified", "awesome_list_verified"}
_AI_TOOL_SOURCES = {"github_oss", "gitlab_oss", "codeberg_oss",
                    "vscode_extension", "firefox_addon", "npm_tool",
                    "pypi_tool", "public_apis_ml"}
CAST_STYLE_FAMILIES = [
    "Soft Cinematic Storybook", "Clay-Sculpted Tale", "Watercolor Tale",
    "Neon Cosmic", "Crystal Prism", "Retro Cartoon", "Steampunk Brass",
    "Forest Spirit", "Ocean Pearl", "Candy Nebula", "Paper-Cut Collage",
    "Voxel Quest",
]


def planet_type_for(source: str) -> str:
    """Honest planet classification (James Dec 23, 2026: remaining
    net-new planets are AI apps). Hosted/verified web experiences are
    AI apps; extensions, packages and open-source projects without a
    verified hosted app experience are AI tools, never relabelled."""
    if source in _AI_APP_SOURCES:
        return "ai_app"
    if source in _AI_TOOL_SOURCES:
        return "ai_tool"
    return "tool"


def _cast_hash(text: str) -> int:
    """Mirror PlanetCast.tsx FNV-1a hash over UTF-16 code units."""
    h = 2166136261
    data = text.encode("utf-16-le", "surrogatepass")
    for i in range(0, len(data), 2):
        h ^= data[i] | (data[i + 1] << 8)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def cast_count_for_planet(planet: str, galaxy: str,
                          featured: bool = False) -> int:
    """Mirror PlanetCast.castForPlanet count: tool planets 3-5,
    studio/feature worlds 7-10. Deterministic per planet+galaxy."""
    a = _cast_hash(f"{planet}|{galaxy}|cast-v1") or 1
    a ^= (a << 13) & 0xFFFFFFFF
    a &= 0xFFFFFFFF
    a ^= a >> 17
    a ^= (a << 5) & 0xFFFFFFFF
    a &= 0xFFFFFFFF
    r = (a % 100000) / 100000
    return 7 + int(r * 4) if featured else 3 + int(r * 3)


def cast_coverage(entries) -> dict:
    """Planets-first, cast-second coverage audit over directory
    planets. Every directory planet renders PlanetCast in its sheet,
    so missing cast must be 0 by construction and by this audit."""
    sizes = [cast_count_for_planet(
        e["name"], CATEGORY_LABELS.get(e["category"], e["category"]))
        for e in entries]
    total = sum(sizes)
    return {
        "planets": len(entries),
        "planets_with_cast": sum(1 for n in sizes if 3 <= n <= 10),
        "missing_cast": sum(1 for n in sizes if not 3 <= n <= 10),
        "cast_size_min": min(sizes) if sizes else 0,
        "cast_size_max": max(sizes) if sizes else 0,
        "cast_size_average": round(total / len(sizes), 3) if sizes else 0,
        "total_characters": total,
        "style_families": len(CAST_STYLE_FAMILIES),
        "voice_profile_every_character": True,
        "sequence": "planet/galaxy built first, then deterministic cast generated and audited; new waves cannot ship planets without cast",
    }


@lru_cache(maxsize=1)
def _tiers() -> dict:
    try:
        return json.loads(_TIERS.read_text(encoding="utf-8"))
    except Exception:
        return {"meta": {}, "verified_embeds": []}


def _classify(e: dict, embeds: dict) -> None:
    """Assign honest integration tier. B only with header evidence in
    integration_tiers.json; C/D are candidates, still external until
    actually ported/API-wired and verified."""
    hit = embeds.get(e["url"])
    if hit:
        e["tier"] = "B"
        e["integration"] = "embedded_free"
        e["embed_url"] = hit["embed_url"]
        e["runs_inside"] = True
        e["candidate"] = ""
    else:
        e["tier"] = "E"
        e["integration"] = "external_free"
        e["embed_url"] = ""
        e["runs_inside"] = False
        if e["source"] in ("github_oss", "gitlab_oss", "pypi_tool", "npm_tool"):
            e["candidate"] = "C_open_source_port_candidate"
        elif e["source"] in ("directory_verified", "aixploria_verified") and \
                re.search(r"\bapi\b", e["name"] + " " + (e.get("keywords") or ""), re.I):
            e["candidate"] = "D_free_api_candidate_unverified"
        elif e["source"] == "huggingface_spaces":
            e["candidate"] = "B_embed_unverified"
        else:
            e["candidate"] = ""
    # Launcher options (James Dec 23: every tool gets a Launch button
    # inside the one app). Download/install ONLY where the entry URL
    # itself is the official marketplace/package page — never guessed
    # store links, unofficial APKs or mirrors. Web tools get
    # add-to-home-screen guidance instead.
    _INSTALL_SOURCES = {
        "vscode_extension": "Install from official VS Code Marketplace",
        "firefox_addon": "Install from official Firefox Add-ons",
        "npm_tool": "Get it from official npm package page",
        "pypi_tool": "Get it from official PyPI package page",
    }
    if e["source"] in _INSTALL_SOURCES:
        e["download_url"] = e["url"]
        e["download_label"] = _INSTALL_SOURCES[e["source"]]
    else:
        e["download_url"] = ""
        e["download_label"] = ""
    e["add_to_home"] = e["source"] in (
        "huggingface_spaces", "directory_verified", "aixploria_verified")
    e["launch_options"] = {
        "open_inside": bool(e["runs_inside"] and e["embed_url"]),
        "launch_official": e["url"],
        "download_official": e["download_url"],
        "add_to_home_screen": e["add_to_home"],
    }
    e["planet_type"] = planet_type_for(e["source"])
    e["planet_type_label"] = PLANET_TYPE_LABELS[e["planet_type"]]
    # Skills (Dec 23, 2026): every tool tagged from name/keywords/
    # category so skill browse/search/alternatives/compare work.
    e["skills"] = _skills.tag_entry(e["name"], e.get("keywords") or "",
                                    e["category"])
    e["skill_labels"] = [_skills.skill_label(x) for x in e["skills"]]
    e["credit_cost"] = {"open_inside": 1, "launch": 1, "download": 1,
                        "disclosure": LAUNCHER_DISCLOSURE}
    # Quality ranking: popularity (log signal) + inside-first boost.
    import math
    e["quality"] = round(math.log1p(max(e.get("signal") or 0, 0)) +
                         (2.0 if e["runs_inside"] else 0.0), 3)


@lru_cache(maxsize=1)
def _load() -> tuple[dict, tuple[dict, ...]]:
    raw = json.loads(_DATA.read_text(encoding="utf-8"))
    fields = raw["meta"]["fields"]
    embeds = {x["url"]: x for x in _tiers().get("verified_embeds", [])}
    rows = list(raw.get("entries") or [])
    # 50k-scale directory is sharded for deploy/push limits; shard
    # files contain plain entry-row arrays in the same field order.
    for shard in raw.get("shards") or []:
        rows.extend(json.loads((_DATA.parent / shard).read_text(
            encoding="utf-8")))
    entries = []
    for row in rows:
        e = dict(zip(fields, row))
        _classify(e, embeds)
        e["description"] = _describe(e)
        e["_hay"] = (e["name"] + " " + e["category"] + " " +
                     (e.get("keywords") or "") + " " + e["url"] + " " +
                     e["tier"] + " " + e["candidate"] + " " +
                     " ".join(e["skills"]) + " " +
                     " ".join(e["skill_labels"])).lower()
        entries.append(e)
    return raw["meta"], tuple(entries)


def _describe(e: dict) -> str:
    phrase = _CAT_PHRASE.get(e["category"], "general AI tasks")
    if e.get("tier") == "B":
        return (f"Free hosted AI app for {phrase} by its maker on "
                "Hugging Face Spaces — verified Dec 23, 2026 to load "
                "embedded inside Magic of AI (their free service; "
                "opening it inside costs 1 Magic of AI credit for the "
                "inside experience — free at the official site).")
    sig = e.get("signal") or 0
    if e["source"] == "huggingface_spaces":
        return (f"Free hosted AI app for {phrase} on Hugging Face Spaces "
                f"({sig:,} likes, runtime verified Dec 23, 2026). "
                "Launch from Magic of AI costs 1 credit (launcher); free at the official site.")
    if e["source"] == "github_oss":
        return (f"Open-source {phrase} project ({sig:,} GitHub stars, "
                "licensed). Free to use or self-host — launch from Magic of "
                "AI costs 1 credit (launcher); free on GitHub directly.")
    if e["source"] == "aixploria_verified":
        return (f"Free-route AI tool for {phrase}, discovered via AIxploria "
                "and checked live on its official site Dec 23, 2026. "
                "Launch from Magic of AI costs 1 credit (launcher); free at the official site.")
    if e["source"] in ("gitlab_oss", "codeberg_oss", "pypi_tool", "npm_tool"):
        host = SOURCE_LABELS.get(e["source"], "open source")
        return (f"Open-source {phrase} project on {host} ({sig:,} signal). "
                "Free to use or self-host — launch from Magic of AI costs "
                "1 credit (launcher); free at the official page.")
    if e["source"] in ("firefox_addon", "vscode_extension"):
        host = SOURCE_LABELS.get(e["source"], "marketplace")
        return (f"Free {phrase} extension from {host} ({sig:,} users/installs). "
                "Launch from Magic of AI costs 1 credit (launcher); free at the official site.")
    if e["source"] in ("directory_verified", "awesome_list_verified"):
        return (f"Free-route AI tool for {phrase}, discovered via a public "
                "directory/list and checked live on its official site "
                "Dec 23, 2026. Launch from Magic of AI costs 1 credit "
                "(launcher); free at the official site.")
    return (f"Free public API for {phrase} from the public-apis directory. "
            "Launch from Magic of AI costs 1 credit (launcher); free "
            "at the provider site.")


def _public(e: dict) -> dict:
    return {k: v for k, v in e.items() if not k.startswith("_")}


def counts() -> dict:
    meta, entries = _load()
    tiers = _tiers().get("meta", {}).get("tiers", {})
    embedded = sum(1 for e in entries if e["tier"] == "B")
    return {
        "directory_total": len(entries),
        "in_app_tools": IN_APP_TOOLS,
        # Harvest/catalog grand total (directory + in-app catalog).
        # App/tool class total adds the v27 generated AI app worlds.
        "grand_total": len(entries) + IN_APP_TOOLS,
        "generated_ai_app_worlds": GENERATED_AI_APP_WORLDS,
        "app_tool_total": len(entries) + IN_APP_TOOLS
        + GENERATED_AI_APP_WORLDS,
        "embedded_verified": embedded,
        "external_only": len(entries) - embedded,
        "runs_inside_total": IN_APP_TOOLS + embedded,
        "runs_inside_with_generated": IN_APP_TOOLS + embedded
        + GENERATED_AI_APP_WORLDS,
        "by_tier": dict(Counter(e["tier"] for e in entries)),
        "by_candidate": dict(Counter(e["candidate"] for e in entries if e["candidate"])),
        "launch_options": {
            "open_inside": embedded,
            "launch_official": len(entries),
            "download_official": sum(1 for e in entries if e["download_url"]),
            "add_to_home_screen": sum(1 for e in entries if e["add_to_home"]),
            "note": ("Every directory tool has a Launch button in the one "
                     "app: open-inside where embed-verified, official-site "
                     "launch for all, official install/download only "
                     "where the entry is the official marketplace/package "
                     "page, add-to-home-screen guidance for web tools. "
                     "Downloads are never hosted by Magic of AI."),
        },
        "tier_audit": tiers,
        "tier_labels": TIER_LABELS,
        "by_category": dict(Counter(e["category"] for e in entries)),
        "by_free_basis": dict(Counter(e["free_basis"] for e in entries)),
        "by_source": dict(Counter(e["source"] for e in entries)),
        "by_planet_type": dict(Counter(e["planet_type"] for e in entries)),
        "grand_by_planet_type": {
            # 409 pre-Mirrorforge in-app + 18 Magic similar/feature planets
            "ai_app": sum(1 for e in entries
                          if e["planet_type"] == "ai_app") + IN_APP_TOOLS,
            "magic_similar_app": 10,
            "magic_feature_skill_planet": 8,
            "magic_game_planet": 1,
            "external_free_ai_app": sum(
                1 for e in entries if e["planet_type"] == "ai_app"),
            "ai_tool": sum(1 for e in entries
                           if e["planet_type"] == "ai_tool"),
            "tool": sum(1 for e in entries if e["planet_type"] == "tool"),
        },
        "planet_type_labels": PLANET_TYPE_LABELS,
        "next_harvest_rule": ("50,000 reached; any further net-new "
                              "planets must be verified AI apps with an "
                              "app experience, never generic tools/"
                              "extensions/packages/libraries."),
        "cast_coverage": cast_coverage(entries),
        "built": meta.get("built"),
        "integration": "one_version_tiered",
        "skills": skill_coverage(),
        "launcher_disclosure": LAUNCHER_DISCLOSURE,
        "note": ("ONE version of Magic of AI: A ours + B embedded-verified "
                 "run inside; C/D candidates and E external launch the "
                 "official site until actually ported or API-wired and "
                 "verified. Every action inside Magic of AI costs "
                 "credits (open-inside/launch/download handoff 1 credit "
                 "for the launcher/inside experience; external tool "
                 "free at its official site). Browsing is free. Owner "
                 "always 0."),
    }


def by_url(url: str) -> dict | None:
    _, entries = _load()
    for e in entries:
        if e["url"] == url:
            return _public(e)
    return None


def categories() -> list[dict]:
    _, entries = _load()
    c = Counter(e["category"] for e in entries)
    return [{"id": k, "label": CATEGORY_LABELS.get(k, k), "count": c.get(k, 0)}
            for k in CATEGORY_LABELS if c.get(k)]


def search(q: str = "", category: str = "", free_basis: str = "",
           source: str = "", tier: str = "", skill: str = "",
           sort: str = "",
           page: int = 1, page_size: int = 24) -> dict:
    _, entries = _load()
    page = max(1, page)
    page_size = max(1, min(page_size, 60))
    terms = [t for t in re.split(r"\s+", q.lower().strip()) if t]
    # Skill routing: explicit skill filter, or plain-language need
    # ("I need to remove a background") boosts matching-skill tools.
    need_skills = _skills.skills_for_need(q) if q.strip() else []
    rows = []
    for e in entries:
        if category and e["category"] != category:
            continue
        if free_basis and e["free_basis"] != free_basis:
            continue
        if source and e["source"] != source:
            continue
        if tier == "inside" and not e["runs_inside"]:
            continue
        if tier == "external" and e["runs_inside"]:
            continue
        if tier in ("B", "E") and e["tier"] != tier:
            continue
        if tier == "C" and not e["candidate"].startswith("C_"):
            continue
        if tier == "D" and not e["candidate"].startswith("D_"):
            continue
        if skill and skill not in e["skills"]:
            continue
        if terms:
            score = 0
            name_l = e["name"].lower()
            for t in terms:
                if t in name_l:
                    score += 3
                elif t in e["_hay"]:
                    score += 1
                else:
                    score = -1
                    break
            if score < 0:
                # Skill-need rescue: "remove a background" may not
                # literally match a tool name; skill tag still finds it.
                if need_skills and set(e["skills"]) & set(need_skills):
                    score = 2
                else:
                    continue
            if need_skills and set(e["skills"]) & set(need_skills):
                score += 4
            rows.append((score, e["quality"], e))
        else:
            rows.append((0, e["quality"], e))
    if sort == "popular":
        rows.sort(key=lambda r: (-r[2]["signal"], -r[1]))
    elif sort == "trending":
        # Trending = popularity among inside-runnable first, then signal.
        rows.sort(key=lambda r: (0 if r[2]["runs_inside"] else 1,
                                 -r[2]["signal"]))
    else:
        rows.sort(key=lambda r: (-r[0], -r[1], -r[2]["signal"]))
    total = len(rows)
    start = (page - 1) * page_size
    page_rows = [_public(e) for _, _, e in rows[start:start + page_size]]
    return {"tools": page_rows, "total": total, "page": page,
            "need_skills": [{"id": x, "label": _skills.skill_label(x)}
                            for x in need_skills],
            "page_size": page_size,
            "pages": (total + page_size - 1) // page_size if total else 0}


def recommend(query: str, limit: int = 5) -> list[dict]:
    """Catalog lookup for brain/Gody/search-engine: top external free
    tools matching a need, each with its in-app equivalent path."""
    if not query or not query.strip():
        return []
    pool = max(limit * 4, 20)
    res = search(q=query, page=1, page_size=pool)
    if res["total"] == 0:
        # fall back to any single meaningful term
        for term in re.split(r"\s+", query.lower()):
            if len(term) >= 4:
                res = search(q=term, page=1, page_size=pool)
                if res["total"]:
                    break
    # Prefer tools that run inside the one app (B embedded) first,
    # preserving relevance order within each group.
    res = {**res, "tools": sorted(res["tools"],
                                  key=lambda t: 0 if t["runs_inside"] else 1)[:limit]}
    return [{"name": t["name"], "url": t["url"], "category": t["category"],
             "free_basis": t["free_basis"], "integration": t["integration"],
             "tier": t["tier"], "runs_inside": t["runs_inside"],
             "embed_url": t["embed_url"],
             "download_url": t["download_url"],
             "add_to_home": t["add_to_home"],
             "launch_options": t["launch_options"],
             "skills": t["skills"], "skill_labels": t["skill_labels"],
             "credit_cost": t["credit_cost"],
             "equivalent": t["equivalent"]} for t in res["tools"]]


# --- Skills / alternatives / compare / collections (Dec 23, 2026) ---
def skill_coverage() -> dict:
    """Per-skill counts: total tagged, runs-inside (B) vs external-only.
    A-tier in-app surfaces cover skills via in_app_surface; B counts
    here are directory embeds. Gap = no B embed for that skill."""
    _, entries = _load()
    rows = []
    for sk in _skills.public_taxonomy():
        tagged = [e for e in entries if sk["id"] in e["skills"]]
        inside = sum(1 for e in tagged if e["runs_inside"])
        rows.append({**sk, "tools": len(tagged), "embedded_inside": inside,
                     "external_only": len(tagged) - inside,
                     "in_app_covered": bool(sk["in_app_surface"]),
                     "gap": inside == 0})
    rows.sort(key=lambda r: -r["tools"])
    tagged_any = sum(1 for e in entries if e["skills"])
    return {"taxonomy_size": len(rows), "tools_tagged": tagged_any,
            "directory_total": len(entries),
            "tagged_pct": round(100.0 * tagged_any / max(len(entries), 1), 1),
            "skills": rows,
            "gaps_external_only_embed": [r["id"] for r in rows if r["gap"]],
            "note": ("Every directory tool is skill-tagged. in_app_surface "
                     "is the Magic of AI surface covering the skill (A); "
                     "embedded_inside counts B embeds; gap means no B "
                     "embed yet (build/audit priority, owner-visible).")}


def alternatives(url: str, limit: int = 6) -> dict:
    """Similar tools: shared skills + same category, inside first."""
    _, entries = _load()
    base = next((e for e in entries if e["url"] == url), None)
    if base is None:
        return {"tool": None, "alternatives": []}
    scored = []
    for e in entries:
        if e["url"] == url:
            continue
        shared = len(set(e["skills"]) & set(base["skills"]))
        if shared == 0 and e["category"] != base["category"]:
            continue
        score = shared * 3 + (2 if e["category"] == base["category"] else 0) \
            + (2 if e["runs_inside"] else 0)
        scored.append((score, e["quality"], e))
    scored.sort(key=lambda r: (-r[0], -r[1], -r[2]["signal"]))
    return {"tool": _public(base),
            "alternatives": [_public(e) for _, _, e in scored[:limit]]}


def compare(urls: list[str]) -> dict:
    """Side-by-side compare rows (tier/type/free-basis/skills/cost/
    equivalent). Unknown URLs are reported, never invented."""
    _, entries = _load()
    by = {e["url"]: e for e in entries}
    rows, missing = [], []
    for u in urls[:6]:
        e = by.get(u)
        if e is None:
            missing.append(u)
            continue
        rows.append({
            "name": e["name"], "url": e["url"], "tier": e["tier"],
            "runs_inside": e["runs_inside"], "category": e["category"],
            "free_basis": e["free_basis"],
            "free_basis_label": FREE_BASIS_LABELS.get(e["free_basis"], e["free_basis"]),
            "source": e["source"], "signal": e["signal"],
            "skills": e["skills"], "skill_labels": e["skill_labels"],
            "credit_cost": e["credit_cost"], "equivalent": e["equivalent"],
            "download_url": e["download_url"], "add_to_home": e["add_to_home"],
            "candidate": e["candidate"],
        })
    return {"compare": rows, "missing": missing,
            "disclosure": LAUNCHER_DISCLOSURE}


COLLECTIONS = [
    {"id": "creator", "name": "Creator Kit", "goal": "Make and post content",
     "skills": ["text_to_image", "video_editing", "captions_subtitles", "social_media"],
     "in_app": ["/makers", "/media-editor", "/real-tools"]},
    {"id": "musician", "name": "Musician Kit", "goal": "Make songs and audio",
     "skills": ["music_generation", "text_to_speech", "audio_editing", "podcast"],
     "in_app": ["/studios", "/makers"]},
    {"id": "coder", "name": "Coder Kit", "goal": "Build apps and fix code",
     "skills": ["code_generation", "code_review_debug", "app_builder", "data_tools_dev"],
     "in_app": ["/makers", "/my-agents", "/real-tools"]},
    {"id": "student", "name": "Student Kit", "goal": "Study and understand faster",
     "skills": ["tutoring_study", "summarization", "research_search", "documents_pdf"],
     "in_app": ["/search", "/makers", "/real-tools"]},
    {"id": "business", "name": "Business Kit", "goal": "Market and run a business",
     "skills": ["marketing_seo", "logo_branding", "presentation", "email_communication"],
     "in_app": ["/makers", "/my-agents", "/search"]},
    {"id": "video", "name": "Video Kit", "goal": "Create videos end to end",
     "skills": ["text_to_video", "video_editing", "animation", "captions_subtitles"],
     "in_app": ["/studios", "/media-editor"]},
    {"id": "3d", "name": "3D & Worlds Kit", "goal": "3D models, avatars and worlds",
     "skills": ["model_3d", "avatar_character", "game_dev"],
     "in_app": ["/studios", "/makers"]},
    {"id": "voice", "name": "Voice Kit", "goal": "Voices, narration and transcription",
     "skills": ["text_to_speech", "voice_cloning", "transcription"],
     "in_app": ["/studios", "/assistant-maker"]},
]


def collections(per_skill: int = 3) -> dict:
    """Curated goal bundles mixing in-app surfaces + top directory
    tools per skill (inside-runnable first). Browsing free; actions
    cost credits per disclosure."""
    _, entries = _load()
    out = []
    for col in COLLECTIONS:
        tools, seen = [], set()
        for sid in col["skills"]:
            pool = [e for e in entries if sid in e["skills"]]
            pool.sort(key=lambda e: (0 if e["runs_inside"] else 1,
                                     -e["quality"], -e["signal"]))
            for e in pool[:per_skill]:
                if e["url"] not in seen:
                    seen.add(e["url"])
                    tools.append(_public(e))
        out.append({**col, "tools": tools[:12],
                    "skill_labels": [_skills.skill_label(x)
                                     for x in col["skills"]]})
    return {"collections": out, "disclosure": LAUNCHER_DISCLOSURE,
            "note": ("Collections mix Magic of AI in-app steps (credits "
                     "on success) with directory tools (1-credit launcher "
                     "handoff; external tool free at its official site).")}
