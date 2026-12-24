"""Free image/video providers API (Dec 23, 2026 7:10 PM EST).

GET  /v1/media/providers       public matrix (names/status only)
POST /v1/media/stock-search    auth; 1 credit on real results
POST /v1/media/image-generate  auth; 5 credits on real image
Credits shown first in UI, charged on success only, owner free,
locked accounts blocked by credits precheck. No paid lane enabled;
owner-spend gate stands. NSFW/face-swap/impersonation prompts
blocked before any provider call (never charged)."""
from __future__ import annotations

import base64

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m
from core import credits as _credits
from core import media_providers as mp
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1/media", tags=["media-providers"])


@router.get("/providers")
def providers(resp: Response):
    resp.headers["Cache-Control"] = \
        "public, s-maxage=300, stale-while-revalidate=3600"
    return {"providers": mp.provider_matrix(),
            "tools": [
                {"name": "Nebula Canvas", "href": "/images",
                 "what": "Image studio (generate/edit)"},
                {"name": "Starframe Cinema", "href": "/videos",
                 "what": "Animated storyboard/Ken Burns WebM "
                         "renderer (labelled animated)"},
                {"name": "Starcut Editor", "href": "/media-editor",
                 "what": "Trim/crop/speed/filters/captions/"
                         "thumbnail/GIF/frame tools in-browser"},
                {"name": "Oracle Lantern", "href": "/search-planet",
                 "what": "Internet + Multiverse search; image/video "
                         "tabs backed by real stock lanes"},
                {"name": "Wonder Tools", "href": "/real-tools",
                 "what": "Background remove, upscale, collage, "
                         "meme/poster/wallpaper utilities"},
            ],
            "rules": "Free lanes only; no paid/trial/card-gated "
                     "provider enabled. Credits shown first, "
                     "success-only, owner free. Attribution/license "
                     "per item. NSFW/face-swap/impersonation "
                     "blocked."}


class StockIn(BaseModel):
    q: str = Field(min_length=1, max_length=200)
    kind: str = Field(default="image", pattern="^(image|video)$")
    limit: int = Field(default=12, ge=1, le=24)


@router.post("/stock-search")
def stock_search(body: StockIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    if mp.prompt_blocked(body.q):
        raise HTTPException(status_code=422, detail=(
            "Safe search: that query is blocked (NSFW/face-swap/"
            "impersonation). Nothing was searched or charged."))
    _credits.precheck(db, user, "search")
    out = mp.stock_search(body.q, body.kind, body.limit)
    charged = _credits.spend(db, user, "search") \
        if out["results"] else 0
    return {**out, "credits_charged": charged,
            "credit_note": "1 credit on real results (owner free); "
                           "empty/blocked never charged."}


class ImageIn(BaseModel):
    prompt: str = Field(min_length=3, max_length=1000)
    width: int = Field(default=512, ge=256, le=1024)
    height: int = Field(default=512, ge=256, le=1024)


@router.post("/image-generate")
def image_generate(body: ImageIn,
                   user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    if mp.prompt_blocked(body.prompt):
        raise HTTPException(status_code=422, detail=(
            "Blocked prompt (NSFW/face-swap/impersonation). "
            "Nothing was generated or charged."))
    _credits.precheck(db, user, "maker_image")
    from core.wallpapers import _fetch_image
    # Router: Cloudflare FLUX (free Neurons) -> Pollinations keyless
    # -> AI Horde anonymous fallback. Raises honestly if all fail.
    data, ctype, url, provider, license_ = _fetch_image(
        body.prompt.strip(), body.width, body.height)
    charged = _credits.spend(db, user, "maker_image")
    return {"provider": provider, "license": license_,
            "source_url": url, "content_type": ctype,
            "image_data_url": f"data:{ctype};base64,"
                              + base64.b64encode(data).decode(),
            "bytes": len(data), "credits_charged": charged,
            "credit_note": "5 credits base on real image (tier "
                           "rate applied; owner free). Failed "
                           "generation never charged."}
