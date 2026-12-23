"""Full-text search + recommendations router (non-AI intelligence).

- GET /search — TF-IDF search over the user's own projects, characters,
  stories, marketplace assets and ingested docs. Starter: top 5;
  Creator/owner/trial: up to 20.
- GET /search/counts — how many searchable items exist per type.
- GET /recommendations — "because you made X, try Y" (content-based).
  Starter: up to 3; Creator/owner/trial: up to 10.

No model calls anywhere; everything is local and free.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import db_models as m

from core import plans, recommend, search
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/search", tags=["search"])
rec_router = APIRouter(prefix="/recommendations", tags=["recommendations"])


def _search_top_k(db: Session, user: m.User, requested: int) -> int:
    limits = plans.limits_for_tier(plans.get_user_tier(db, user))
    cap = limits.get("search_top_k")
    if cap is None:
        return max(1, min(requested, 50))
    if cap == 0:
        plans.require_feature(db, user, "search_basic")
    if plans.has_feature(db, user, "search_full"):
        return max(1, min(requested, 20))
    plans.require_feature(db, user, "search_basic")
    return max(1, min(requested, 5))


def _rec_limit(db: Session, user: m.User, requested: int) -> int:
    limits = plans.limits_for_tier(plans.get_user_tier(db, user))
    cap = limits.get("recommendations_limit")
    if cap is None:
        return max(1, min(requested, 20))
    if cap == 0:
        plans.require_feature(db, user, "recommendations_basic")
    if plans.has_feature(db, user, "recommendations_full"):
        return max(1, min(requested, 10))
    plans.require_feature(db, user, "recommendations_basic")
    return max(1, min(requested, 3))


@router.get("", response_model=list[dict])
def search_endpoint(
    q: str = Query(min_length=1),
    type: str | None = Query(default=None, description="comma-separated: project,character,story,product,document"),
    top_k: int = Query(default=10, ge=1, le=50),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    types = None
    if type:
        types = {t.strip() for t in type.split(",") if t.strip()}
        bad = types - set(search.SEARCH_TYPES)
        if bad:
            raise HTTPException(status_code=422, detail=f"unknown type(s): {sorted(bad)}")
    return search.search(db, user, q, top_k=_search_top_k(db, user, top_k), types=types)


@router.get("/counts")
def counts(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "search_basic")
    return search.search_counts(db, user)


@rec_router.get("", response_model=list[dict])
def recommendations(
    project_id: str | None = None,
    character_id: str | None = None,
    limit: int = Query(default=5, ge=1, le=20),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    limit = _rec_limit(db, user, limit)
    if project_id:
        return recommend.recommend_for_project(db, user, project_id, limit=limit)
    if character_id:
        return recommend.recommend_for_character(db, user, character_id, limit=limit)
    return recommend.recommend_for_user(db, user, limit=limit)

from pydantic import BaseModel as _BM
class WebSearchIn(_BM):
    q: str
    mode: str = "web"  # web | news | images | videos (only real modes ship)
    history: list[dict] = []  # follow-up context [{q: previous question}]

@router.get("/web/modes")
def web_search_modes(user: m.User = Depends(get_current_user)):
    """Search-engine modes + provider status (presence only, never
    key values). Images/videos appear only when a configured free
    provider really serves them — no fake tabs."""
    from core import search_engine
    return {"modes": search_engine.available_modes(),
            "degraded": search_engine.degraded(),
            "providers": search_engine.provider_status()}

@router.post("/web")
def web_search(payload: WebSearchIn, user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    """Magic of AI search engine (Dec 22, 2026; upgraded Dec 23):
    search anything on the internet through one service every AI
    surface shares — multi-provider free fan-out, dedupe/rank,
    top-page reading, cited synthesis, news/images/videos when a
    configured free provider serves them, follow-up context.
    Credits on real success only; owner free; locked blocked by
    credits.precheck."""
    q = payload.q.strip()
    if not q or len(q) > 500:
        raise HTTPException(status_code=422, detail="Enter a search up to 500 characters.")
    from core import credits, search_engine
    credits.precheck(db, user, "search")
    result = search_engine.search(db, user, q, mode=payload.mode,
                                  history=payload.history[:5])
    charged = credits.spend(db, user, "search") if result["sources"] else 0
    return {**result, "credits_charged": charged}
