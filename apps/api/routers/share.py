"""Public share config — ``GET /v1/share/config``.

Feeds the Share Magic of AI buttons on the app and website (Web Share
API on mobile, platform share links as fallback). Public and read-only:
title, text, app/website URL, and per-platform share-intent URLs.
Copy is accurate: six tiers ($5/$10/$20/$50/$70/$100; Universe = all features, Multiverse = all features + most credits/lowest costs/highest caps), 7-day trial with 15,000 credits, cloud
network only. No user data, no keys.
"""
from __future__ import annotations

from fastapi import APIRouter

from core import promo_team

router = APIRouter(prefix="/v1/share", tags=["share"])


@router.get("/config")
def share_config():
    return promo_team.share_config()
