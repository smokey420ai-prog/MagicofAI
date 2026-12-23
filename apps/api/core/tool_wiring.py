"""Tool wiring audit + surface routing (Dec 22, 2026 evolution sweep).

Owner direction: every tool wired into everything — makers, companions,
video, studios, Gody, workforce, brain — and tested. This module is the
single derivation: each routed free tool gets its surfaces from its
category (union with its explicit connected_to), so catalog, brain
runtime, workforce scopes and the owner audit all agree. Catalog-only /
paid / rejected entries are NEVER routed; they contribute distilled
skills + a free in-app equivalent only, honestly labelled.
"""
from __future__ import annotations

from collections import Counter

# Every routed tool is reachable through these always-on surfaces:
# tools page invoke, brain runtime execute, Gody/assistant chat tool
# capability, and the owner workforce (read/invoke within bounds).
ALWAYS = ["tools", "brain", "gody", "workforce"]

CATEGORY_SURFACES: dict[str, list[str]] = {
    "language": ["makers", "companions", "studios", "video"],
    "knowledge": ["makers", "companions", "research", "studios"],
    "research": ["research", "makers", "studios"],
    "data": ["makers", "studios", "crypto"],
    "media": ["makers", "video", "studios", "companions"],
    "design": ["makers", "studios", "video", "companions"],
    "vision": ["makers", "video", "studios", "companions"],
    "voice": ["companions", "video", "studios", "makers"],
    "music": ["makers", "video", "studios", "companions"],
    "code": ["makers", "studios", "research"],
    "documents": ["makers", "studios", "research"],
    "health": ["companions", "makers", "studios"],
    "maps": ["companions", "makers", "studios"],
    "calendar": ["companions", "makers", "studios"],
    "utilities": ["makers", "studios", "companions"],
    "moderation": ["companions", "video", "studios", "makers"],
    "model": ["research", "studios", "makers"],
    "crypto": ["crypto", "makers", "studios"],
}

SURFACES = ["tools", "brain", "gody", "workforce", "makers",
            "companions", "video", "studios", "research", "crypto"]


def surfaces_for(category: str, explicit: list[str] | None = None) -> list[str]:
    out: list[str] = []
    for s in ALWAYS + CATEGORY_SURFACES.get(category, ["makers", "studios"]) \
            + list(explicit or []):
        if s not in out:
            out.append(s)
    return out


def audit() -> dict:
    """Offline deterministic audit of the in-app free catalog + 84 shown free
    tools. No network, no spending; honest counts only."""
    from . import free_ai_sweep, free_tools, provider_universe

    catalog = free_ai_sweep.catalog()
    entries = provider_universe.entries()
    tools = free_tools.catalog()
    routed = [t for t in tools if t["routed"]]
    problems: list[str] = []

    for t in routed:
        if t["id"] not in free_tools._IMPL:
            problems.append(f"routed tool without adapter: {t['id']}")
        for surface in ("brain", "gody", "workforce", "makers"):
            if surface not in t["connected_to"]:
                problems.append(f"{t['id']} not wired to {surface}")
    for t in tools:
        if not t["routed"] and t["access"] not in ("catalog_only", "rejected"):
            problems.append(f"unrouted tool mislabelled: {t['id']}")
    for e in entries:
        if not e.get("skill") or not e.get("free_equivalent"):
            problems.append(f"catalog entry missing skill/equivalent: {e['id']}")
        if e["status"] in ("paid_api_slot", "owner_skipped") \
                and "never routed" not in (e.get("caution") or ""):
            problems.append(f"paid/skipped entry not slot-labelled: {e['id']}")

    coverage = Counter(s for t in routed for s in t["connected_to"])
    from . import free_directory, search_engine
    directory = free_directory.counts()
    return {
        "directory_total": directory["directory_total"],
        "directory_by_source": directory["by_source"],
        "directory_by_free_basis": directory["by_free_basis"],
        "grand_catalog_total": catalog["count"] + directory["directory_total"],
        "search_engine": {"modes": search_engine.available_modes(),
                          "degraded_keyless_only": search_engine.degraded(),
                          "providers": search_engine.provider_status()},
        "catalog_total": catalog["count"],
        "catalog_by_kind": catalog["by_free_kind"],
        "free_tools_total": len(tools),
        "routed_tools": len(routed),
        "keyless_live": sum(1 for t in tools if t["access"] == "keyless"),
        "key_pending": sum(1 for t in tools if t["access"] == "key_pending"),
        "catalog_only_never_routed": sum(
            1 for t in tools if t["access"] in ("catalog_only", "rejected")),
        "surface_coverage": {s: coverage.get(s, 0) for s in SURFACES},
        "problems": problems,
        "ok": not problems,
        "rule": ("Routed = real adapter invoked through tools/brain/Gody/"
                 "workforce/makers; catalog-only/paid/unverified entries "
                 "are distilled skills + free equivalents, never faked."),
    }
