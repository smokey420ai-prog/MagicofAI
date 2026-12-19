"""News headlines + search (NewsAPI, Dec 19, 2026).

Real articles for Gody and research: keyword search
(``v2/everything``) and top headlines (``v2/top-headlines``),
labelled ``source=newsapi`` with outlet/title/url/publishedAt,
cached server-side for 1 hour. Developer-plan honesty: ~100
requests/day, articles delayed ~24h, officially development use
only (no paid plan bought); top-headlines can return an empty
list on this plan and that is reported as empty, never filled
with invented headlines. Signed-in users; no tier gate (cached,
cheap).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status

import db_models as m

from core import newsapi
from core.security import get_current_user

router = APIRouter(prefix="/v1", tags=["news"])


def _run(call):
    if not newsapi.newsapi_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "News is not configured yet (no NewsAPI key) — "
                "no articles were fetched."
            ),
        )
    try:
        result = call()
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc
    result["provider_note"] = newsapi.PROVIDER_NOTE
    return result


@router.get("/news/search")
def news_search(
    q: str = Query(min_length=1, max_length=200),
    language: str = Query(default="en", max_length=2),
    sort_by: str = Query(default="publishedAt"),
    limit: int = Query(default=10, ge=1, le=20),
    user: m.User = Depends(get_current_user),
):
    """Search NewsAPI articles by keyword (developer plan, delayed)."""
    return _run(lambda: newsapi.search_news(
        q, language=language, sort_by=sort_by, limit=limit
    ))


@router.get("/news/headlines")
def news_headlines(
    country: str = Query(default="us", max_length=2),
    category: str | None = Query(default=None, max_length=30),
    q: str | None = Query(default=None, max_length=200),
    limit: int = Query(default=10, ge=1, le=20),
    user: m.User = Depends(get_current_user),
):
    """NewsAPI top headlines by country/category (may be empty on
    the developer plan — reported honestly)."""
    return _run(lambda: newsapi.top_headlines(
        country=country, category=category, query=q, limit=limit
    ))
