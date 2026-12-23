"""Built-in creator tools router — pure functions, no auth cost.

All endpoints are deterministic calculations / reference data; no
model calls, no external services. ``creator_tools`` is in every
tier (including free), so these are open to any signed-in user.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

import db_models as m

from core import creator_tools as tools
from core import plans
from core.deps import get_db
from core.security import get_current_user
from sqlalchemy.orm import Session

router = APIRouter(prefix="/tools", tags=["creator-tools"])


def _guard(db: Session, user: m.User) -> None:
    plans.require_feature(db, user, "creator_tools")


def _wrap(fn, **kwargs):
    try:
        return fn(**kwargs)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/reference")
def reference(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    _guard(db, user)
    return tools.reference_data()


@router.get("/video-bitrate")
def video_bitrate(
    resolution: str = Query(default="1080p"),
    fps: int = Query(default=30, ge=1, le=240),
    duration_seconds: float = Query(default=60.0, gt=0),
    motion: str = Query(default="medium"),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    return _wrap(tools.video_bitrate_estimator, resolution=resolution, fps=fps,
                 duration_seconds=duration_seconds, motion=motion)


@router.get("/print-size")
def print_size(
    width_px: int = Query(gt=0),
    height_px: int = Query(gt=0),
    dpi: int = Query(default=300, gt=0),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    return _wrap(tools.image_print_size, width_px=width_px, height_px=height_px, dpi=dpi)


@router.get("/audio-size")
def audio_size(
    duration_seconds: float = Query(gt=0),
    sample_rate_hz: int = Query(default=44100, gt=0),
    bit_depth: int = Query(default=16, gt=0),
    channels: int = Query(default=2, gt=0),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    return _wrap(tools.audio_file_size, duration_seconds=duration_seconds,
                 sample_rate_hz=sample_rate_hz, bit_depth=bit_depth, channels=channels)


@router.get("/convert")
def convert(
    value: float,
    from_unit: str,
    to_unit: str,
    kind: str = Query(default="length"),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    return _wrap(tools.convert_units, value=value, from_unit=from_unit, to_unit=to_unit, kind=kind)


@router.get("/timecode")
def timecode(
    seconds: float | None = Query(default=None, ge=0),
    timecode: str | None = None,
    fps: int = Query(default=30, ge=1, le=240),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    if seconds is not None:
        return _wrap(tools.seconds_to_timecode, seconds=seconds, fps=fps)
    if timecode is not None:
        return _wrap(tools.timecode_to_seconds, timecode=timecode, fps=fps)
    raise HTTPException(status_code=422, detail="pass seconds or timecode")


@router.get("/color-harmony")
def color_harmony(
    hex: str = Query(default="#7c3aed"),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    return _wrap(tools.color_harmony, hex_color=hex)


@router.get("/story-beats")
def story_beats(
    structure: str = Query(default="three_act"),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    beats = tools.STORY_BEATS.get(structure)
    if beats is None:
        raise HTTPException(status_code=422, detail=f"structure must be one of {sorted(tools.STORY_BEATS)}")
    return {"structure": structure, "beats": beats}


@router.get("/music-scale")
def music_scale(
    root: str = Query(default="C"),
    scale: str = Query(default="major"),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    return _wrap(tools.music_scale, root=root, scale=scale)


@router.get("/music-chord")
def music_chord(
    root: str = Query(default="C"),
    chord: str = Query(default="major"),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    return _wrap(tools.music_chord, root=root, chord=chord)


# --- Free AI tools (Cycle 4, Dec 20, 2026) ---------------------------
# Catalog + invoke for core/free_tools.py: keyless tools live now,
# key-pending tools honest-stub until James adds the free key in
# Vercel env, catalog-only/rejected never routed. Same creator_tools
# Tier-gated by subscription (Dec 21, 2026): each tool has a min tier
# (Starter basics -> Studio model/crypto); trial/owner get everything.
# Invoke costs 1 credit (search) for non-owners, charged on success.
from pydantic import BaseModel as _BaseModel  # noqa: E402

from core import free_tools as _free_tools  # noqa: E402


class FreeToolInvoke(_BaseModel):
    tool: str
    params: dict = {}


@router.get("/free-tools/catalog")
def free_tools_catalog(user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    _guard(db, user)
    tier = plans.get_user_tier(db, user)
    rows = _free_tools.catalog(user_tier=tier)
    return {"tools": rows, "count": len(rows), "your_tier": tier,
            "unlocked": sum(1 for r in rows if r["unlocked"] and r["routed"]),
            "keyless_live": sum(1 for r in rows
                                if r["access"] == "keyless"),
            "key_pending": sum(1 for r in rows
                               if r["access"] == "key_pending"),
            "never_routed": sum(1 for r in rows if not r["routed"])}


@router.post("/free-tools/invoke")
def free_tools_invoke(body: FreeToolInvoke,
                      user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    _guard(db, user)
    min_tier = _free_tools.tool_min_tier(body.tool)
    if min_tier is None:
        raise HTTPException(status_code=422, detail=f"unknown free tool: {body.tool}")
    plans.require_min_tier(db, user, min_tier, what=f"AI tool '{body.tool}'")
    from core import credits as _credits
    _credits.precheck(db, user, "search")  # owner 0, locked/insufficient honest
    try:
        result = _free_tools.invoke(body.tool, body.params)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    if result.get("configured") and not result.get("stub"):
        result = {**result, "credits_charged": _credits.spend(db, user, "search")}
    return result


# --- Free AI tools directory (Dec 23, 2026: 5,000+ verified external
# free tools; launch is external + free, no credits, honest labels) ---
from core import free_directory as _free_directory  # noqa: E402


@router.get("/directory")
def free_directory_search(q: str = "", category: str = "",
                          free_basis: str = "", source: str = "",
                          page: int = Query(default=1, ge=1),
                          page_size: int = Query(default=24, ge=1, le=60),
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    _guard(db, user)
    return _free_directory.search(q=q, category=category,
                                  free_basis=free_basis, source=source,
                                  page=page, page_size=page_size)


@router.get("/directory/meta")
def free_directory_meta(user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    _guard(db, user)
    return {**_free_directory.counts(),
            "categories": _free_directory.categories(),
            "free_basis_labels": _free_directory.FREE_BASIS_LABELS,
            "source_labels": _free_directory.SOURCE_LABELS}


# --- Creator Launch Kit (Cycle 5 new feature) ------------------------
# QR + palette + promo-holiday timing + local NLP + CC media in one
# pack, saved to the Universe. Free tools only, no credits.
class LaunchKitBody(_BaseModel):
    title: str
    description: str = ""
    share_url: str = ""
    seed_hex: str = "7C3AED"
    country: str = "US"
    save: bool = True


@router.post("/launch-kit")
def launch_kit(body: LaunchKitBody,
               user: m.User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    plans.require_feature(db, user, "creator_launch_kit")
    from core import launch_kit as _lk
    try:
        return _lk.build_launch_kit(
            db, user, title=body.title, description=body.description,
            share_url=body.share_url, seed_hex=body.seed_hex,
            country=body.country, save=body.save)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


# --- Tool graph wiring (Dec 23, 2026 mega-wire) ---------------------
# Directory <-> in-app equivalents <-> search/Gody/agents planning.
# Planning/recommendations are free (no provider call, no credits);
# executing an in-app step charges only on real success upstream;
# external Launch is free/no credits and never auto-run.
from core import tool_graph as _tool_graph  # noqa: E402
from core.security import require_owner as _require_owner  # noqa: E402


@router.get("/graph")
def tool_graph_summary(q: str = "", user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    _guard(db, user)
    out = _tool_graph.graph_summary()
    if q.strip():
        out["recommendations"] = _tool_graph.recommend_tools(q, limit=5)
    return out


class WorkflowPlanBody(_BaseModel):
    goal: str


@router.post("/graph/plan")
def tool_graph_plan(body: WorkflowPlanBody,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    _guard(db, user)
    try:
        return _tool_graph.plan_workflow(body.goal)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/provider-fabric")
def provider_fabric(_owner: m.User = Depends(_require_owner)):
    """Owner-only truthful key/provider status (presence only)."""
    return _tool_graph.provider_fabric()
