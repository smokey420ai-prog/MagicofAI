"""Serper Google search client (free signup credits) — research fallback.

Wired Dec 19, 2026 as the third live-research source behind Tavily
and Jina: ``POST https://google.serper.dev/search`` with an
``X-API-KEY`` header returns Google organic results
(title/link/snippet).

Free tier: a Serper account comes with ~2,500 free signup queries,
no card; those credits are finite and do not renew monthly. That is
why Serper sits last in the live chain (Tavily's monthly credits and
Jina's token grant are spent first) — it covers outages/quota
exhaustion of the first two. When the free queries run out the calls
fail honestly and callers fall back to local RAG / queue-doc
research — nothing is faked and nothing is billed by this code.
Activates ONLY when ``SERPER_API_KEY`` is configured.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.request

from core.config import settings

SERPER_SEARCH_URL = "https://google.serper.dev/search"
# Well inside the Vercel 60s function cap, including earlier attempts.
SERPER_TIMEOUT_S = 20


def serper_configured() -> bool:
    """True only when the owner configured a Serper key (free credits)."""
    return bool((getattr(settings, "SERPER_API_KEY", "") or "").strip())


def serper_search(query: str, max_results: int = 5) -> list[dict]:
    """Live Google search via Serper (1 free query credit). Raises on
    failure — callers fall back and record the error honestly.
    Results are labelled source=serper."""
    if not serper_configured():
        raise RuntimeError("Serper is not configured (no SERPER_API_KEY)")
    payload = json.dumps({
        "q": query.strip()[:500],
        "num": max(1, min(max_results, 10)),
    }).encode("utf-8")
    req = urllib.request.Request(
        SERPER_SEARCH_URL, data=payload,
        headers={
            "X-API-KEY": settings.SERPER_API_KEY,
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=SERPER_TIMEOUT_S) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        # Never echo the key; status only (401 bad key, 403/429 credits).
        raise RuntimeError(f"Serper search failed: HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Serper search failed: {exc}") from exc
    results = []
    for r in (data.get("organic") or [])[:max_results]:
        snippet = (r.get("snippet") or "")[:600]
        results.append({
            "title": r.get("title", "") or "",
            "summary": snippet,
            "content": snippet,
            "url": r.get("link", "") or "",
            "source": "serper",
        })
    return results


def serper_mode_search(query: str, mode: str, max_results: int = 10) -> list[dict]:
    """Serper news/images/videos (same free query credits). Raises on
    failure; callers fall back honestly. Only modes Serper really
    serves — no fake tabs."""
    if mode not in ("news", "images", "videos"):
        raise RuntimeError(f"Serper mode not supported: {mode}")
    if not serper_configured():
        raise RuntimeError("Serper is not configured (no SERPER_API_KEY)")
    payload = json.dumps({"q": query.strip()[:500],
                          "num": max(1, min(max_results, 20))}).encode("utf-8")
    req = urllib.request.Request(
        f"https://google.serper.dev/{mode}", data=payload,
        headers={"X-API-KEY": settings.SERPER_API_KEY,
                 "Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=SERPER_TIMEOUT_S) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Serper {mode} failed: HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Serper {mode} failed: {exc}") from exc
    out = []
    for r in (data.get(mode) or [])[:max_results]:
        url = r.get("link") or r.get("imageUrl") or ""
        if not url:
            continue
        out.append({"title": r.get("title", "") or url, "url": url,
                    "summary": (r.get("snippet") or r.get("source") or "")[:600],
                    "thumbnail": r.get("thumbnailUrl") or r.get("imageUrl") or "",
                    "source": "serper"})
    return out
