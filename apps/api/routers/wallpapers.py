"""AI Wallpaper Maker + customizable backgrounds (Dec 11, 2026).

Owner direction: AI can make backgrounds for all users so they can
change their app background to whatever they like, plus an AI
Wallpaper Maker that makes phone wallpapers — Galaxy theme, app +
website.

All rows are user-scoped (404, never a leak, for another user's ids).
Tier gates are enforced server-side via ``core/plans``:

- ``backgrounds`` (every signed-in user, free tier included): preset
  gallery, reset to the default Galaxy theme, set an own wallpaper as
  the app background.
- ``backgrounds_ai`` (Starter+): AI-generate a custom background.
- ``wallpaper_maker`` (Starter+): generate 9:16 phone wallpapers,
  own gallery, download.
- ``wallpaper_maker_full`` (Creator): 9:19.5 + 16:9 sizes too.
- Daily generation cap per tier (see ``core/wallpapers``); owner
  unlimited, everything free forever.

Generation is real only (Pollinations free tier); provider failures
surface honestly and create no rows.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import credits, plans, wallpapers as wp
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1", tags=["wallpapers"])


class BackgroundChoiceIn(BaseModel):
    kind: str = Field(description="default | preset | wallpaper")
    preset_id: str | None = None
    wallpaper_id: str | None = None


class GenerateIn(BaseModel):
    prompt: str = Field(min_length=1, max_length=400)
    style: str | None = None


class WallpaperGenerateIn(GenerateIn):
    aspect: str = "9:16"


# ------------------------------------------------------------- backgrounds
@router.get("/backgrounds/presets")
def list_presets(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "backgrounds")
    return {
        "presets": wp.PRESETS,
        "styles": [
            {"id": key, "label": value["label"]} for key, value in wp.STYLES.items()
        ],
        "aspects": [
            {"id": aspect, "width": w, "height": h, "starter": aspect in wp.STARTER_ASPECTS}
            for aspect, (w, h) in wp.ASPECTS.items()
        ],
        "provider_note": wp.PROVIDER_NOTE,
    }


@router.get("/backgrounds/me")
def my_background(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans.require_feature(db, user, "backgrounds")
    return wp.background_state(db, user)


@router.patch("/backgrounds/me")
def set_my_background(
    payload: BackgroundChoiceIn,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "backgrounds")
    if payload.kind == "default":
        choice: dict = {"kind": "default"}
    elif payload.kind == "preset":
        if payload.preset_id not in wp.PRESETS_BY_ID:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"preset_id must be one of {sorted(wp.PRESETS_BY_ID)}",
            )
        choice = {"kind": "preset", "preset_id": payload.preset_id}
    elif payload.kind == "wallpaper":
        if not payload.wallpaper_id:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="wallpaper_id is required when kind is 'wallpaper'",
            )
        row = wp.own_wallpaper(db, user, payload.wallpaper_id)
        choice = {"kind": "wallpaper", "wallpaper_id": str(row.id)}
    else:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="kind must be one of ['default', 'preset', 'wallpaper']",
        )
    wp.set_background_choice(db, user, choice)
    return wp.background_state(db, user)


@router.post("/backgrounds/generate", status_code=status.HTTP_201_CREATED)
def generate_background(
    payload: GenerateIn,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """AI-generate a custom app background (16:9) and apply it at once."""
    plans.require_feature(db, user, "backgrounds_ai")
    credits.precheck(db, user, "wallpaper")  # owner 0, locked blocked
    row = wp.generate(
        db, user, prompt=payload.prompt, style=payload.style,
        aspect="16:9", purpose="background",
    )
    wp.set_background_choice(db, user, {"kind": "wallpaper", "wallpaper_id": str(row.id)})
    return {"wallpaper": wp.wallpaper_out(row), "background": wp.background_state(db, user),
            "credits_charged": credits.spend(db, user, "wallpaper")}


class StockUseIn(BaseModel):
    photo: dict
    aspect: str = "16:9"
    apply_as_background: bool = True


# ------------------------------------------------------ Unsplash stock
@router.get("/backgrounds/stock")
def stock_photos(
    query: str = Query(default="galaxy nebula", min_length=1, max_length=200),
    orientation: str | None = Query(default="landscape"),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Real Unsplash stock photos (free tier) with attribution.

    Demo mode is 50 requests/hour; results are cached server-side.
    """
    plans.require_feature(db, user, "backgrounds")
    if orientation not in (None, "landscape", "portrait", "squarish"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="orientation must be landscape, portrait, or squarish",
        )
    photos = wp.stock_search(query, orientation=orientation)
    return {
        "source": "unsplash",
        "query": query,
        "photos": photos,
        "provider_note": (
            "Real stock photos from Unsplash (free tier, Demo mode "
            "50 requests/hour). Photographer attribution is included "
            "with every photo."
        ),
    }


@router.post("/backgrounds/stock/use", status_code=status.HTTP_201_CREATED)
def use_stock_photo(
    payload: StockUseIn,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Save a chosen Unsplash photo and optionally apply as background.

    Triggers Unsplash download tracking and stores attribution.
    """
    plans.require_feature(db, user, "backgrounds")
    credits.precheck(db, user, "creator_tool")
    row = wp.use_stock_photo(
        db, user, photo=payload.photo, aspect=payload.aspect, purpose="background"
    )
    if payload.apply_as_background:
        wp.set_background_choice(
            db, user, {"kind": "wallpaper", "wallpaper_id": str(row.id)}
        )
    return {"wallpaper": wp.wallpaper_out(row), "background": wp.background_state(db, user),
            "credits_charged": credits.spend(db, user, "creator_tool")}


# -------------------------------------------------------------- wallpapers
@router.post("/wallpapers/generate", status_code=status.HTTP_201_CREATED)
def generate_wallpaper(
    payload: WallpaperGenerateIn,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "wallpaper_maker")
    if payload.aspect not in wp.ASPECTS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"aspect must be one of {sorted(wp.ASPECTS)}",
        )
    if payload.aspect not in wp.STARTER_ASPECTS:
        # 9:19.5 / 16:9 sizes are Creator (owner bypasses via plans).
        plans.require_feature(db, user, "wallpaper_maker_full")
    credits.precheck(db, user, "wallpaper")  # owner 0, locked blocked
    row = wp.generate(
        db, user, prompt=payload.prompt, style=payload.style,
        aspect=payload.aspect, purpose="wallpaper",
    )
    return {
        "credits_charged": credits.spend(db, user, "wallpaper"),
        "wallpaper": wp.wallpaper_out(row),
        "generations_used_today": wp.generations_today(db, user),
        "generations_limit": wp.generation_cap(db, user),
    }


@router.get("/wallpapers")
def list_wallpapers(
    purpose: str | None = Query(default=None),
    limit: int = Query(default=60, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plans.require_feature(db, user, "backgrounds")
    query = db.query(m.Wallpaper).filter(m.Wallpaper.user_id == user.id)
    if purpose is not None:
        if purpose not in m.WALLPAPER_PURPOSES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"purpose must be one of {list(m.WALLPAPER_PURPOSES)}",
            )
        query = query.filter(m.Wallpaper.purpose == purpose)
    total = query.count()
    rows = (
        query.order_by(m.Wallpaper.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return {
        "items": [wp.wallpaper_out(r) for r in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get("/wallpapers/{wallpaper_id}/image")
def wallpaper_image(
    wallpaper_id: str,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = wp.own_wallpaper(db, user, wallpaper_id)
    return Response(
        content=row.image_bytes,
        media_type=row.content_type,
        headers={"Cache-Control": "private, max-age=86400"},
    )


@router.get("/wallpapers/{wallpaper_id}/download")
def wallpaper_download(
    wallpaper_id: str,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Attachment download so the wallpaper lands on the user's phone."""
    row = wp.own_wallpaper(db, user, wallpaper_id)
    ext = "png" if "png" in row.content_type else "jpg"
    filename = f"magic-of-ai-wallpaper-{row.aspect.replace(':', 'x')}-{str(row.id)[:8]}.{ext}"
    return Response(
        content=row.image_bytes,
        media_type=row.content_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "private, no-store",
        },
    )


@router.delete("/wallpapers/{wallpaper_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_wallpaper(
    wallpaper_id: str,
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = wp.own_wallpaper(db, user, wallpaper_id)
    choice = wp.get_background_choice(db, user)
    db.delete(row)
    db.commit()
    if choice.get("kind") == "wallpaper" and choice.get("wallpaper_id") == str(row.id):
        wp.set_background_choice(db, user, {"kind": "default"})
    return Response(status_code=status.HTTP_204_NO_CONTENT)
