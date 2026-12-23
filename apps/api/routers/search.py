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
@router.post("/web")
def web_search(payload: WebSearchIn, user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    """AI internet search bar (Dec 22, 2026): search anything on the
    internet through the brain research chain (keyed search lanes,
    keyless Wikipedia/DuckDuckGo fallback), cited sources + original
    synthesis. Costs credits on success only; owner free."""
    q = payload.q.strip()
    if not q or len(q) > 500:
        raise HTTPException(status_code=422, detail="Enter a search up to 500 characters.")
    from core import brain_research, credits
    credits.precheck(db, user, "search")
    brief = brain_research.research_brief(db, user, q)
    sources = [s for s in brief.get("sources", []) if s.get("url")]
    charged = credits.spend(db, user, "search") if sources else 0
    return {"query": q, "mode": brief.get("mode"), "confidence": brief.get("confidence"),
            "answer": brief.get("distillation", {}).get("synthesis") or "",
            "findings": brief.get("findings", []), "sources": sources[:10],
            "credits_charged": charged,
            "note": ("Live web results with citations." if sources else
                     "No live source returned — not charged. Try again or reword.")}
