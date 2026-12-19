"""Stock music search (Jamendo, Dec 19, 2026).

Real Creative Commons tracks for music/audio makers, alongside the
Unsplash stock-photo pattern (``GET /v1/backgrounds/stock``). Every
track carries artist attribution and its exact CC license; NC
(non-commercial) licenses are labelled as such and can be filtered
out with ``commercial_only=true``. Tier gate: ``music_studio``
(Starter+, trial/Creator included; owner everything free forever).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

import db_models as m

from core import jamendo, plans
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1", tags=["music"])


@router.get("/music/stock")
def stock_music(
    query: str = Query(default="galaxy ambient", min_length=1, max_length=200),
    limit: int = Query(default=12, ge=1, le=50),
    commercial_only: bool = Query(default=False),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Real Jamendo Creative Commons tracks with attribution + license.

    Free tier is rate-limited; results are cached server-side.
    ``commercial_only=true`` returns only tracks whose CC license
    allows commercial use (no NC term).
    """
    plans.require_feature(db, user, "music_studio")
    if not jamendo.jamendo_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Stock music is not configured yet (no Jamendo Client "
                "ID) — no track was fetched."
            ),
        )
    try:
        tracks = jamendo.search_tracks(
            query, limit=limit, commercial_only=commercial_only
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc
    return {
        "source": "jamendo",
        "query": query,
        "commercial_only": commercial_only,
        "tracks": tracks,
        "provider_note": jamendo.PROVIDER_NOTE,
    }
