"""Jina AI search + reader client (free tier) — research fallback.

Wired Dec 19, 2026 as the second live-research source behind Tavily:
- Search: ``GET https://s.jina.ai/{query}`` with ``Accept: application/json``
  returns ranked results with title/url/description/content.
- Reader: ``GET https://r.jina.ai/{url}`` returns clean markdown text.

Free tier: a Jina API key comes with free tokens (10M at signup as
published Dec 2026); search/reader calls draw tokens, no card. When the
free tokens run out the calls fail honestly and callers fall back to
local RAG / queue-doc research — nothing is faked and nothing is billed
by this code. Activates ONLY when ``JINA_API_KEY`` is configured.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request

from core.config import settings

JINA_SEARCH_BASE = "https://s.jina.ai/"
JINA_READER_BASE = "https://r.jina.ai/"
# Well inside the Vercel 60s function cap, including a Tavily attempt first.
JINA_TIMEOUT_S = 20


def jina_configured() -> bool:
    """True only when the owner configured a Jina key (free tier)."""
    return bool((getattr(settings, "JINA_API_KEY", "") or "").strip())


def _get(url: str, accept: str) -> bytes:
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Bearer {settings.JINA_API_KEY}",
            "Accept": accept,
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=JINA_TIMEOUT_S) as resp:
            return resp.read()
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Jina request failed: HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Jina request failed: {exc}") from exc


def jina_search(query: str, max_results: int = 5) -> list[dict]:
    """Live web search via Jina. Raises on failure — callers fall back
    and record the error honestly. Results are labelled source=jina."""
    if not jina_configured():
        raise RuntimeError("Jina is not configured (no JINA_API_KEY)")
    url = JINA_SEARCH_BASE + urllib.parse.quote(query.strip()[:500])
    data = json.loads(_get(url, "application/json").decode("utf-8"))
    results = []
    for r in (data.get("data") or [])[:max_results]:
        summary = (r.get("description") or r.get("content") or "")[:600]
        results.append({
            "title": r.get("title", "") or "",
            "summary": summary,
            "content": summary,
            "url": r.get("url", "") or "",
            "source": "jina",
        })
    return results


def jina_read(url: str, max_chars: int = 8000) -> str:
    """Fetch a page as clean markdown via the Jina reader. Raises on
    failure. Truncated so one page cannot blow the function budget."""
    if not jina_configured():
        raise RuntimeError("Jina is not configured (no JINA_API_KEY)")
    if not url.startswith(("https://", "http://")):
        raise RuntimeError("Jina reader needs an http(s) URL")
    body = _get(JINA_READER_BASE + url, "text/plain").decode("utf-8", "replace")
    return body[:max_chars]
