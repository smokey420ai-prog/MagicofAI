"""Free AI tools directory — Dec 23, 2026 (James: "over 5,000 Plus...
real AI free tools", then aixploria batch toward 10,000+).

Verified external free tools, honestly labelled. These do NOT run
inside Magic of AI: each entry launches the official external site
(no credit charge) and names the closest in-app equivalent surface.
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

_DATA = Path(__file__).resolve().parent.parent / "data" / "free_ai_directory.json"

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


@lru_cache(maxsize=1)
def _load() -> tuple[dict, tuple[dict, ...]]:
    raw = json.loads(_DATA.read_text(encoding="utf-8"))
    fields = raw["meta"]["fields"]
    entries = []
    for row in raw["entries"]:
        e = dict(zip(fields, row))
        e["integration"] = "external_free"
        e["description"] = _describe(e)
        e["_hay"] = (e["name"] + " " + e["category"] + " " +
                     (e.get("keywords") or "") + " " + e["url"]).lower()
        entries.append(e)
    return raw["meta"], tuple(entries)


def _describe(e: dict) -> str:
    phrase = _CAT_PHRASE.get(e["category"], "general AI tasks")
    sig = e.get("signal") or 0
    if e["source"] == "huggingface_spaces":
        return (f"Free hosted AI app for {phrase} on Hugging Face Spaces "
                f"({sig:,} likes, runtime verified Dec 23, 2026). "
                "Opens externally — no Magic of AI credits.")
    if e["source"] == "github_oss":
        return (f"Open-source {phrase} project ({sig:,} GitHub stars, "
                "licensed). Free to use or self-host — opens on GitHub, "
                "no Magic of AI credits.")
    if e["source"] == "aixploria_verified":
        return (f"Free-route AI tool for {phrase}, discovered via AIxploria "
                "and checked live on its official site Dec 23, 2026. "
                "Opens externally — no Magic of AI credits.")
    if e["source"] in ("gitlab_oss", "codeberg_oss", "pypi_tool", "npm_tool"):
        host = SOURCE_LABELS.get(e["source"], "open source")
        return (f"Open-source {phrase} project on {host} ({sig:,} signal). "
                "Free to use or self-host — opens externally, "
                "no Magic of AI credits.")
    if e["source"] in ("firefox_addon", "vscode_extension"):
        host = SOURCE_LABELS.get(e["source"], "marketplace")
        return (f"Free {phrase} extension from {host} ({sig:,} users/installs). "
                "Opens externally — no Magic of AI credits.")
    if e["source"] in ("directory_verified", "awesome_list_verified"):
        return (f"Free-route AI tool for {phrase}, discovered via a public "
                "directory/list and checked live on its official site "
                "Dec 23, 2026. Opens externally — no Magic of AI credits.")
    return (f"Free public API for {phrase} from the public-apis directory. "
            "Opens the provider site externally — no Magic of AI credits.")


def _public(e: dict) -> dict:
    return {k: v for k, v in e.items() if not k.startswith("_")}


def counts() -> dict:
    meta, entries = _load()
    return {
        "directory_total": len(entries),
        "by_category": dict(Counter(e["category"] for e in entries)),
        "by_free_basis": dict(Counter(e["free_basis"] for e in entries)),
        "by_source": dict(Counter(e["source"] for e in entries)),
        "built": meta.get("built"),
        "integration": "external_free",
        "note": ("External free tools launch the official site, no credits; "
                 "in-app equivalents run inside Magic of AI."),
    }


def categories() -> list[dict]:
    _, entries = _load()
    c = Counter(e["category"] for e in entries)
    return [{"id": k, "label": CATEGORY_LABELS.get(k, k), "count": c.get(k, 0)}
            for k in CATEGORY_LABELS if c.get(k)]


def search(q: str = "", category: str = "", free_basis: str = "",
           source: str = "", page: int = 1, page_size: int = 24) -> dict:
    _, entries = _load()
    page = max(1, page)
    page_size = max(1, min(page_size, 60))
    terms = [t for t in re.split(r"\s+", q.lower().strip()) if t]
    rows = []
    for e in entries:
        if category and e["category"] != category:
            continue
        if free_basis and e["free_basis"] != free_basis:
            continue
        if source and e["source"] != source:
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
                continue
            rows.append((score, e["signal"], e))
        else:
            rows.append((0, e["signal"], e))
    rows.sort(key=lambda r: (-r[0], -r[1]))
    total = len(rows)
    start = (page - 1) * page_size
    page_rows = [_public(e) for _, _, e in rows[start:start + page_size]]
    return {"tools": page_rows, "total": total, "page": page,
            "page_size": page_size,
            "pages": (total + page_size - 1) // page_size if total else 0}


def recommend(query: str, limit: int = 5) -> list[dict]:
    """Catalog lookup for brain/Gody/search-engine: top external free
    tools matching a need, each with its in-app equivalent path."""
    if not query or not query.strip():
        return []
    res = search(q=query, page=1, page_size=limit)
    if res["total"] == 0:
        # fall back to any single meaningful term
        for term in re.split(r"\s+", query.lower()):
            if len(term) >= 4:
                res = search(q=term, page=1, page_size=limit)
                if res["total"]:
                    break
    return [{"name": t["name"], "url": t["url"], "category": t["category"],
             "free_basis": t["free_basis"], "integration": "external_free",
             "equivalent": t["equivalent"]} for t in res["tools"]]
