"""NewsAPI headlines + article search (developer/free plan).

Wired Dec 19, 2026 at owner direction:
- Search: ``GET https://newsapi.org/v2/everything``
- Headlines: ``GET https://newsapi.org/v2/top-headlines``
  with the owner's ``NEWS_API_KEY`` sent as the ``X-Api-Key``
  header (never in the URL, never returned to callers, never in
  error messages).
- Every article is labelled ``source=newsapi`` and carries its
  outlet, title, URL, and publishedAt timestamp.

Developer-plan honesty: ~100 requests/day, articles are delayed
(~24h on the free developer plan), and the plan is officially for
development use — a paid plan is required for production/commercial
use, which was NOT bought. Results are cached in-process for
1 hour so repeat lookups are free. Note: on this plan
``top-headlines?country=us`` returned ``status: ok`` with an empty
article list (verified Dec 19, 2026) while ``everything`` returned
real articles — empty results are reported as empty, never filled
with invented headlines. Activates ONLY when ``NEWS_API_KEY`` is set.
"""
from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request

from core.config import settings

NEWSAPI_BASE = "https://newsapi.org/v2"
NEWSAPI_TIMEOUT_S = 15
CACHE_TTL_S = 3600  # 1 hour — developer plan is ~100 requests/day
_cache: dict[tuple, tuple[float, dict]] = {}

PROVIDER_NOTE = (
    "Real articles from NewsAPI (developer plan: ~100 requests/day, "
    "articles delayed ~24h, officially development use only), "
    "cached up to 1 hour. Empty headline lists are reported as "
    "empty — headlines are never invented."
)

_VALID_CATEGORIES = {
    "business", "entertainment", "general", "health", "science",
    "sports", "technology",
}
_VALID_SORT = {"publishedAt", "relevancy", "popularity"}


def newsapi_configured() -> bool:
    """True only when the owner configured a NewsAPI key."""
    return bool((getattr(settings, "NEWS_API_KEY", "") or "").strip())


def _fetch(path: str, params: dict) -> dict:
    if not newsapi_configured():
        raise RuntimeError("NewsAPI is not configured (no NEWS_API_KEY)")
    url = NEWSAPI_BASE + path + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "X-Api-Key": settings.NEWS_API_KEY,
            "User-Agent": "MagicOfAI/1.0",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=NEWSAPI_TIMEOUT_S) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = ""
        try:
            body = json.loads(exc.read().decode("utf-8"))
            detail = str(body.get("message") or body.get("code") or "")[:200]
        except Exception:  # noqa: BLE001 — error body is best-effort
            detail = ""
        if exc.code == 401:
            raise RuntimeError(
                "NewsAPI rejected the API key (HTTP 401) — the key is "
                "invalid or missing. No articles were fetched."
            ) from exc
        if exc.code == 429:
            raise RuntimeError(
                "NewsAPI rate limit reached (developer plan is "
                "~100 requests/day); try again later — no articles "
                "were fetched."
            ) from exc
        if exc.code == 426:
            raise RuntimeError(
                "NewsAPI requires a plan upgrade for this request "
                "(HTTP 426, developer-plan limit). No articles were "
                "fetched and no upgrade was bought."
            ) from exc
        raise RuntimeError(
            f"NewsAPI request failed: HTTP {exc.code}"
            + (f" ({detail})" if detail else "")
        ) from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"NewsAPI request failed: {exc.reason}") from exc
    if data.get("status") != "ok":
        message = str(data.get("message") or data.get("code") or "unknown")[:200]
        raise RuntimeError(f"NewsAPI returned an error: {message}")
    return data


def _article_out(article: dict) -> dict:
    outlet = (article.get("source") or {}).get("name") or ""
    return {
        "source": "newsapi",
        "outlet": outlet,
        "author": article.get("author") or "",
        "title": article.get("title") or "",
        "description": article.get("description") or "",
        "url": article.get("url") or "",
        "image_url": article.get("urlToImage") or "",
        "published_at": article.get("publishedAt") or "",
    }


def _result_out(data: dict, kind: str) -> dict:
    articles = [_article_out(a) for a in (data.get("articles") or [])]
    result = {
        "source": "newsapi",
        "attribution": "News articles via NewsAPI",
        "kind": kind,
        "total_results": data.get("totalResults"),
        "articles": articles,
    }
    if not articles:
        result["empty_note"] = (
            "NewsAPI returned no articles for this request (the "
            "developer plan can return empty headline lists); "
            "nothing was invented to fill the gap."
        )
    return result


def _cached(kind: str, params: dict, build) -> dict:
    cache_key = (kind, tuple(sorted(params.items())))
    hit = _cache.get(cache_key)
    if hit and (time.monotonic() - hit[0]) < CACHE_TTL_S:
        return json.loads(json.dumps(hit[1]))
    result = build()
    _cache[cache_key] = (time.monotonic(), result)
    return json.loads(json.dumps(result))


def search_news(query: str, language: str = "en",
                sort_by: str = "publishedAt", limit: int = 10) -> dict:
    """Search articles (v2/everything). Raises RuntimeError honestly."""
    clean = " ".join((query or "").split()).strip()[:200]
    if not clean:
        raise RuntimeError("News search needs a query")
    sort_by = sort_by if sort_by in _VALID_SORT else "publishedAt"
    language = (language or "en").strip().lower()[:2] or "en"
    limit = max(1, min(int(limit), 20))
    params = {
        "q": clean, "language": language, "sortBy": sort_by,
        "pageSize": str(limit),
    }
    return _cached(
        "search", params,
        lambda: _result_out(_fetch("/everything", params), "search"),
    )


def top_headlines(country: str = "us", category: str | None = None,
                  query: str | None = None, limit: int = 10) -> dict:
    """Top headlines (v2/top-headlines). Raises RuntimeError honestly.

    On the developer plan this can return an empty article list with
    status ok — that empty result is reported as-is.
    """
    country = (country or "us").strip().lower()[:2] or "us"
    limit = max(1, min(int(limit), 20))
    params: dict = {"country": country, "pageSize": str(limit)}
    if category:
        category = category.strip().lower()
        if category not in _VALID_CATEGORIES:
            raise RuntimeError(
                "Unknown news category — use one of: "
                + ", ".join(sorted(_VALID_CATEGORIES))
            )
        params["category"] = category
    clean_q = " ".join((query or "").split()).strip()[:200]
    if clean_q:
        params["q"] = clean_q
    return _cached(
        "headlines", params,
        lambda: _result_out(_fetch("/top-headlines", params), "headlines"),
    )
