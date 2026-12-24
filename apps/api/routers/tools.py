"""Built-in creator tools + directory/launcher/skills router.

Dec 23, 2026 (James): everything inside Magic of AI costs credits.
Browsing/searching cards, reference data, favorites/library saving
and skill/collection browsing are free to view; actions charge on
success (creator calculator 1, Real Tool run 1, open-inside/launch/
download handoff 1, workflow plan 2, launch kit 5), owner always 0,
locked blocked. Launcher credit pays for the Magic of AI launcher/
inside experience only — external tools are free at their official
sites and users may go there directly (disclosed in UI/API).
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


def _charge_creator(db: Session, user: m.User, result):
    """Charge 1 credit after a successful creator-tool computation.
    Reference/story-beats browsing stays free; explicit calculator
    runs cost credits (owner 0, locked/insufficient honest errors
    raised by precheck inside spend before returning result)."""
    from core import credits as _credits
    charged = _credits.spend(db, user, "creator_tool")
    if isinstance(result, dict):
        return {**result, "credits_charged": charged}
    return result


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
    return _charge_creator(db, user, _wrap(tools.video_bitrate_estimator, resolution=resolution, fps=fps,
                 duration_seconds=duration_seconds, motion=motion))


@router.get("/print-size")
def print_size(
    width_px: int = Query(gt=0),
    height_px: int = Query(gt=0),
    dpi: int = Query(default=300, gt=0),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    return _charge_creator(db, user, _wrap(tools.image_print_size, width_px=width_px, height_px=height_px, dpi=dpi))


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
    return _charge_creator(db, user, _wrap(tools.audio_file_size, duration_seconds=duration_seconds,
                 sample_rate_hz=sample_rate_hz, bit_depth=bit_depth, channels=channels))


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
    return _charge_creator(db, user, _wrap(tools.convert_units, value=value, from_unit=from_unit, to_unit=to_unit, kind=kind))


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
        return _charge_creator(db, user, _wrap(tools.seconds_to_timecode, seconds=seconds, fps=fps))
    if timecode is not None:
        return _charge_creator(db, user, _wrap(tools.timecode_to_seconds, timecode=timecode, fps=fps))
    raise HTTPException(status_code=422, detail="pass seconds or timecode")


@router.get("/color-harmony")
def color_harmony(
    hex: str = Query(default="#7c3aed"),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    return _charge_creator(db, user, _wrap(tools.color_harmony, hex_color=hex))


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
    return _charge_creator(db, user, _wrap(tools.music_scale, root=root, scale=scale))


@router.get("/music-chord")
def music_chord(
    root: str = Query(default="C"),
    chord: str = Query(default="major"),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _guard(db, user)
    return _charge_creator(db, user, _wrap(tools.music_chord, root=root, chord=chord))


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
# free tools; launcher handoff 1 credit, external tool free at
# its official site, honest disclosure) ---
from core import free_directory as _free_directory  # noqa: E402


@router.get("/directory")
def free_directory_search(q: str = "", category: str = "",
                          free_basis: str = "", source: str = "",
                          tier: str = "", skill: str = "", sort: str = "",
                          page: int = Query(default=1, ge=1),
                          page_size: int = Query(default=24, ge=1, le=60),
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    _guard(db, user)
    return _free_directory.search(q=q, category=category,
                                  free_basis=free_basis, source=source,
                                  tier=tier, skill=skill, sort=sort,
                                  page=page, page_size=page_size)


@router.get("/directory/meta")
def free_directory_meta(user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    _guard(db, user)
    return {**_free_directory.counts(),
            "categories": _free_directory.categories(),
            "free_basis_labels": _free_directory.FREE_BASIS_LABELS,
            "source_labels": _free_directory.SOURCE_LABELS}

# --- Per-user tool library: favorites + recent (Phase 5, one version) ---
# Stored in the user's own UserPreference JSON (no new table/migration).
# Only directory URLs that really exist are accepted; caps keep the
# JSON small. Private to the user; never used for learning content.
class ToolLibraryBody(_BaseModel):
    url: str


def _library(db: Session, user: m.User):
    row = (db.query(m.UserPreference)
           .filter(m.UserPreference.user_id == user.id).first())
    if row is None:
        row = m.UserPreference(user_id=user.id, preferences={})
        db.add(row); db.flush()
    prefs = dict(row.preferences or {})
    lib = dict(prefs.get("tool_library") or {})
    lib.setdefault("favorites", []); lib.setdefault("recent", []); lib.setdefault("collections", [])
    return row, prefs, lib


def _library_out(lib: dict) -> dict:
    def enrich(urls):
        out = []
        for u in urls:
            t = _free_directory.by_url(u)
            if t:
                out.append(t)
        return out
    cols = []
    for c in lib.get("collections", []):
        if isinstance(c, dict):
            cols.append({"name": str(c.get("name") or "Collection")[:80],
                         "tools": enrich(c.get("urls", []))})
    return {"favorites": enrich(lib.get("favorites", [])),
            "recent": enrich(lib.get("recent", [])),
            "collections": cols,
            "note": ("Private to your account in the one Magic of AI app. "
                     "Saving/browsing your library is free; launching a "
                     "tool costs 1 credit (launcher handoff; external "
                     "tool free at its official site). Owner free.")}


@router.get("/library")
def tool_library(user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    _guard(db, user)
    _, _, lib = _library(db, user)
    return _library_out(lib)


@router.post("/library/favorite")
def tool_library_favorite(body: ToolLibraryBody,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    _guard(db, user)
    if _free_directory.by_url(body.url) is None:
        raise HTTPException(status_code=422, detail="unknown directory tool")
    row, prefs, lib = _library(db, user)
    favs = list(lib.get("favorites", []))
    if body.url in favs:
        favs.remove(body.url)
    else:
        favs = [body.url] + favs
    lib["favorites"] = favs[:200]
    prefs["tool_library"] = lib; row.preferences = prefs
    db.add(row); db.commit()
    return _library_out(lib)


@router.post("/library/recent")
def tool_library_recent(body: ToolLibraryBody,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    _guard(db, user)
    if _free_directory.by_url(body.url) is None:
        raise HTTPException(status_code=422, detail="unknown directory tool")
    row, prefs, lib = _library(db, user)
    recent = [u for u in lib.get("recent", []) if u != body.url]
    lib["recent"] = ([body.url] + recent)[:50]
    prefs["tool_library"] = lib; row.preferences = prefs
    db.add(row); db.commit()
    return _library_out(lib)


# --- Creator Launch Kit (Cycle 5 new feature) ------------------------
# QR + palette + promo-holiday timing + local NLP + CC media in one
# pack, saved to the Universe. Costs 5 credits on success
# (owner free, locked blocked) — everything inside costs credits.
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
    from core import credits as _credits
    from core import launch_kit as _lk
    _credits.precheck(db, user, "launch_kit")
    try:
        result = _lk.build_launch_kit(
            db, user, title=body.title, description=body.description,
            share_url=body.share_url, seed_hex=body.seed_hex,
            country=body.country, save=body.save)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    if isinstance(result, dict):
        result = {**result, "credits_charged": _credits.spend(db, user, "launch_kit")}
    return result


# --- Tool graph wiring (Dec 23, 2026 mega-wire) ---------------------
# Directory <-> in-app equivalents <-> search/Gody/agents planning.
# Browsing/recommendations are free to view; workflow planning costs 2 credits;
# executing an in-app step charges only on real success upstream;
# external Launch costs 1 launcher credit on handoff and is never auto-run.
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
    idempotency_key: str = ""


@router.post("/graph/plan")
def tool_graph_plan(body: WorkflowPlanBody,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    _guard(db, user)
    from core import credits as _credits
    _credits.precheck(db, user, "workflow_plan")  # owner 0, locked 403
    try:
        plan = _tool_graph.plan_workflow(body.goal)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    key = body.idempotency_key.strip() or f"plan:{user.id}:{hash(body.goal.strip().lower())}"
    charge = _credits.spend_idempotent(db, user, "workflow_plan", key,
                                       note=f"workflow_plan:{body.goal.strip()[:80]}")
    return {**plan, **charge,
            "disclosure": ("Planning costs 2 credits (owner free). "
                           "Execution steps charge per step; launcher "
                           "handoffs cost 1 credit; external tools are "
                           "free at their official sites.")}


@router.get("/provider-fabric")
def provider_fabric(_owner: m.User = Depends(_require_owner)):
    """Owner-only truthful key/provider status (presence only)."""
    return _tool_graph.provider_fabric()


# --- Launcher credit handoff + Real Tools + skills features ---
# (Dec 23, 2026: everything inside costs credits; browsing free.)
class LaunchChargeBody(_BaseModel):
    url: str
    action: str  # open_inside | launch | download
    idempotency_key: str


@router.post("/launch")
def tool_launch_charge(body: LaunchChargeBody,
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    """Charge 1 credit for a successful launcher handoff.

    Client contract: launch/download opens a blank tab first, calls
    this, and only navigates on success (close tab on failure = no
    handoff, and this endpoint charges only after validating the
    tool + option really exist). Open-inside calls this from the
    viewer's iframe onLoad, so a blocked/blank embed is never
    charged. Idempotency key prevents double-charge on retry/back.
    Credit pays for the Magic of AI launcher/inside experience; the
    external tool is free at its official site (disclosure returned).
    """
    _guard(db, user)
    tool = _free_directory.by_url(body.url)
    if tool is None:
        raise HTTPException(status_code=422, detail="unknown directory tool")
    action_map = {"open_inside": "tool_open_inside",
                  "launch": "tool_launch", "download": "tool_download"}
    if body.action not in action_map:
        raise HTTPException(status_code=422,
                            detail="action must be open_inside, launch or download")
    if body.action == "open_inside" and not (tool["runs_inside"] and tool["embed_url"]):
        raise HTTPException(status_code=422,
                            detail="this tool is not embed-verified; use Launch instead — no charge was made")
    if body.action == "download" and not tool["download_url"]:
        raise HTTPException(status_code=422,
                            detail="no verified official download page for this tool — no charge was made")
    from core import control_plane as _cp
    if not plans.is_owner(user) and _cp.tool_disabled(
            db, name=tool["name"], url=tool["url"]):
        from core import brain_fallback as _bf
        raise HTTPException(status_code=503, detail=(
            "This tool is temporarily disabled by the owner (kill "
            "switch) — no charge was made. Brain fallback: use the "
            "in-app equivalent or an alternative by skill via "
            "POST /tools/fallback-plan."))
    from core import credits as _credits
    charge = _credits.spend_idempotent(
        db, user, action_map[body.action], body.idempotency_key,
        note=f"{action_map[body.action]}:{tool['name'][:80]}")
    # Record recent only on a real (charged or owner-free) handoff;
    # idempotent replay does not re-charge but recent is harmless.
    row, prefs, lib = _library(db, user)
    recent = [u for u in lib.get("recent", []) if u != body.url]
    lib["recent"] = ([body.url] + recent)[:50]
    prefs["tool_library"] = lib; row.preferences = prefs
    db.add(row); db.commit()
    target = (tool["embed_url"] if body.action == "open_inside"
              else tool["download_url"] if body.action == "download"
              else tool["url"])
    # Brain learns from every tool outcome (metadata only; owner
    # full, users aggregate/consented, opt-out nothing). Best-effort.
    try:
        from core import brain_fallback as _bf
        _bf.record_outcome(
            db, user, surface="tools", action=body.action,
            tool=tool["name"][:80],
            skill=(tool.get("skills") or [""])[0],
            success=True, credit_cost=int(charge.get("credits_charged") or 0))
    except Exception:
        pass
    return {**charge, "ok": True, "action": body.action, "target": target,
            "tool": tool["name"],
            "disclosure": _free_directory.LAUNCHER_DISCLOSURE,
            "library": _library_out(lib)}


class RealToolChargeBody(_BaseModel):
    tool: str
    idempotency_key: str


REAL_TOOL_IDS = {
    "summarize", "subtitles", "grammar", "prompt", "background",
    "study", "calendar", "storyboard", "briefs", "reader", "styled",
    "keywords", "readability", "mdtable", "palette", "passphrase",
    "json", "regex", "csvjson",
    "workbench-slides", "workbench-data", "workbench-study",
    "workbench-access",
    # Phase F fix sweep (Dec 23, 2026): local-generation surfaces that
    # previously ran free now charge 1 credit on success, owner 0 —
    # Inkstar Canvas local fix/summarize, CPU Studio edit/render,
    # Starcut Editor photo/snapshot/clip export.
    "workbench-grammar", "workbench-summarize",
    "cpu-image-edit", "cpu-video-render",
    "starcut-photo", "starcut-snapshot", "starcut-clip",
    "orbit-explain", "orbit-family",
    # Avatar movement stage (Dec 23, 2026): walking/navigation free;
    # collecting a quest item and story-character talk charge 1.
    "avatar-collect", "avatar-talk",
    # Magic Theater Planet: watch session / licensed download,
    # 1 credit success-only, owner 0. Watch-party hosting moved to
    # the unified party_host action (base 2, tier discounts) via
    # POST /v1/starphone/party in v38 — one party price everywhere.
    "theater-watch", "theater-download",
    "haven-companion", "haven-scene",
    "orbit-life", "orbit-tutor", "orbit-meeting", "orbit-journey",
    "orbit-sim",
    # Mirrorforge similar-app planets (Dec 23, 2026): paid-category
    # workflows rebuilt as Magic originals, 1 credit, owner 0.
    "mirror-brandwave", "mirror-docunebula", "mirror-datacomet",
    "mirror-linguaorbit", "mirror-questforge", "mirror-appspark",
    "mirror-researchraven", "mirror-moneymoon", "mirror-fitstar",
    "mirror-legallantern",
    "mirror-remixrelay", "mirror-voicebooth", "mirror-flashcomet",
    "mirror-brandnebula", "mirror-citationtrail", "mirror-masterdock",
    "mirror-avatartalk", "mirror-storyboard", "starquest-relic",
    # Magic Royale match entry (v33 credit-leak fix): 1 credit on
    # drop-in success, owner 0, failed/blocked uncharged.
    "royale-match",
    # v35 Keyless AI panel on every planet (browser-CPU deterministic
    # summarize/keywords/mood): 1 credit on success, owner 0.
    # Read-aloud accessibility stays free.
    "keyless-planet-ai",
    # v35 4K HD detail: planet poster export rendered on-device CPU
    # at measured 480/720/1080/3840x2160, 1 credit on success, owner 0.
    "hd-poster-export",
    # v36 Emblem/Costume Forge: generate/save/export original
    # logos + uniforms, 1 credit success-only, owner 0.
    "emblem-forge", "costume-forge",
    # v36 story loot crafting/upgrading (pickup/equip/learn free):
    # 1 credit success-only, owner 0, no pay-to-win stats.
    "loot-craft", "loot-upgrade",
    # v36 checkpoints/health/mana: story chapter checkpoint, power
    # use, keeper healing service — 1 credit success-only, owner 0.
    # Checkpoint resume + earned stat-point upgrades included free.
    "story-checkpoint", "power-use", "heal-service",
    # v42 Lunachapter Rewind.ai narration synthesis (downloadable AI
    # audio): 1 credit on success only, owner 0; key-pending/queued/
    # failed uncharged; browser read-aloud Listen stays free.
    "rewind-narration",
}


@router.post("/real-tool/charge")
def real_tool_charge(body: RealToolChargeBody,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    """Charge 1 credit for a Real Tools run (owner free, locked
    blocked, idempotent per run key). Client validates input first,
    charges, then runs the deterministic local tool — a failed/
    empty run is never charged because validation happens first."""
    _guard(db, user)
    if body.tool not in REAL_TOOL_IDS:
        raise HTTPException(status_code=422, detail="unknown real tool")
    from core import credits as _credits
    charge = _credits.spend_idempotent(
        db, user, "real_tool", body.idempotency_key,
        note=f"real_tool:{body.tool}")
    try:
        from core import brain_fallback as _bf
        _bf.record_outcome(db, user, surface="real_tools", action="run",
                           tool=body.tool, success=True,
                           credit_cost=int(charge.get("credits_charged") or 0))
    except Exception:
        pass
    return {**charge, "ok": True, "tool": body.tool,
            "disclosure": "Real Tools run inside Magic of AI: 1 credit per run, owner free."}


SHIP_KINDS = {"ship_scout", "ship_cruiser", "ship_royal",
              "ship_legend", "ship_mythic", "ship_build_own"}


class ShipChargeBody(_BaseModel):
    kind: str
    ship_id: str
    idempotency_key: str


@router.post("/ship/charge")
def ship_charge(body: ShipChargeBody,
                user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    """Buy a prebuilt ship with credits, or unlock build-your-own
    shipyard for fewer credits (10 < cheapest prebuilt 25). Owner:
    all 50 ships free + build free (cost 0 via credits engine).
    Idempotent per purchase key — re-taps never double-charge.
    Cosmetics/rooms/convenience only, no pay-to-win."""
    _guard(db, user)
    if body.kind not in SHIP_KINDS or not body.ship_id.strip():
        raise HTTPException(status_code=422, detail="unknown ship kind")
    from core import credits as _credits
    charge = _credits.spend_idempotent(
        db, user, body.kind, body.idempotency_key,
        note=f"ship:{body.kind}:{body.ship_id.strip()[:80]}")
    return {**charge, "ok": True, "kind": body.kind,
            "ship_id": body.ship_id,
            "disclosure": ("Ships are cosmetics/rooms/convenience, never "
                           "pay-to-win. Owner: all ships + building free.")}


ACTION_KINDS = {
    "home_planet_create", "home_planet_contribute", "planet_customize",
    "planet_generate_ai", "quest_create", "minigame_create",
    "character_create", "villain_create", "hologram_redesign",
    "robot_agent_create", "ship_travel", "surprise_jump",
    "planet_enter", "quest_play", "minigame_play", "boss_fight",
    "party_host", "marketplace_list", "publish_creation", "character_brain_chat",
    "agent_create", "assistant_create", "hd_4k_export",
}


class ActionChargeBody(_BaseModel):
    kind: str
    ref: str = ""
    idempotency_key: str


@router.post("/action/charge")
def action_charge(body: ActionChargeBody,
                  user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    """Generic credit gate (James, Dec 23, 2026: everything users do
    costs credits, including making planets; owner James is the ONLY
    everything-free account, always 0). Allowlisted kinds only,
    success-only + idempotent via spend_idempotent; locked accounts
    403, insufficient balance 402, unknown kind 422 never charged.
    Free exceptions (sign-in, pricing/legal, own balance/library,
    checkout, support, report/block, export/delete own data, map
    previews) never call this endpoint."""
    _guard(db, user)
    if body.kind not in ACTION_KINDS:
        raise HTTPException(status_code=422, detail="unknown action kind")
    from core import credits as _credits
    charge = _credits.spend_idempotent(
        db, user, body.kind, body.idempotency_key,
        note=f"action:{body.kind}:{body.ref.strip()[:80]}")
    return {**charge, "ok": True, "kind": body.kind,
            "base_cost": _credits.CREDIT_COSTS.get(body.kind),
            "disclosure": ("Charged on success only; retries with the "
                           "same key never double-charge. No refunds; "
                           "failed actions are not charged. Owner: 0.")}


@router.get("/three-stars/status")
def three_stars_status(user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    """Three Stars progress for the signed-in user. Star of Creation
    profit is verified from the creator commission ledger only.
    Hidden moon locations are never exposed by this or any API."""
    _guard(db, user)
    from core import creator_commission as _cc
    from core import three_stars as _ts
    dash = _cc.dashboard(db, user)
    profit = _ts.verify_profit(
        dash.get("ledger") or [], creator_id=str(user.id),
        creator_email=getattr(user, "email", "") or "")
    creations = dash.get("creations") or []
    return {
        "stars": _ts.STARS,
        "creation": {
            "creations_registered": len(creations),
            "published": sum(1 for c in creations
                             if c.get("status") == "published"),
            "profit": profit,
            "stages": [
                "Find the hidden moon (clues across planets/characters)",
                "Design your own app (originality check)",
                "Build it in Magic of AI (App Builder + studios + agents)",
                "Publish/monetize under creator 90/10 terms",
                "Market it (promo kit, showcase, quests)",
                "Earn first genuine verified net profit",
                "Advance: $100 profit, then $1,000 profit milestones",
            ],
        },
        "hidden_moons": "Locations are secret by design and never "
                        "returned by any API, search or sitemap. Clues "
                        "live with planet characters and quest moons.",
        "rewards": "Legendary titles, unique ship/planet cosmetics, "
                   "avatar effects, creator spotlight, guild honors, "
                   "secret galaxy access. Digital rewards only — no "
                   "cash prizes without James's explicit approval.",
    }


@router.get("/skills")
def tool_skills(user: m.User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    """Skill taxonomy + coverage counts (browsing free)."""
    _guard(db, user)
    return _free_directory.skill_coverage()


@router.get("/skills/gaps")
def tool_skill_gaps(_owner: m.User = Depends(_require_owner)):
    """Owner-only skill gap list: skills with no embedded (B)
    coverage yet — Phase 2 build/audit priorities. Owner internals
    stay invisible to regular users."""
    cov = _free_directory.skill_coverage()
    gaps = [r for r in cov["skills"] if r["gap"]]
    gaps.sort(key=lambda r: -r["tools"])
    return {"gaps": gaps, "taxonomy_size": cov["taxonomy_size"],
            "note": "Owner-only. Gap = no B embed yet; A in-app surface still covers the skill where listed."}


@router.get("/alternatives")
def tool_alternatives(url: str, limit: int = Query(default=6, ge=1, le=12),
                      user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    _guard(db, user)
    out = _free_directory.alternatives(url, limit=limit)
    if out["tool"] is None:
        raise HTTPException(status_code=422, detail="unknown directory tool")
    return out


@router.get("/compare")
def tool_compare(urls: str, user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Compare up to 6 tools side by side (browsing free).
    urls = comma-separated directory URLs (URL-encoded)."""
    _guard(db, user)
    from urllib.parse import unquote
    wanted = [unquote(u).strip() for u in urls.split(",") if u.strip()]
    if not wanted:
        raise HTTPException(status_code=422, detail="pass urls to compare")
    tier = plans.get_user_tier(db, user)
    cap = plans.limits_for_tier(tier).get("compare_tools_max") or 4
    if plans.is_owner(user):
        cap = 6
    return {**_free_directory.compare(wanted[:cap]),
            "compare_cap": cap, "your_tier": tier}


@router.get("/collections")
def tool_collections(user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    """Curated goal collections (browsing free; actions cost credits)."""
    _guard(db, user)
    return _free_directory.collections()


class FallbackPlanBody(_BaseModel):
    tool_url: str = ""
    skill: str = ""
    failure_kind: str = "tool_failed"


@router.post("/fallback-plan")
def tool_fallback_plan(body: FallbackPlanBody,
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    """Fallback onto the brain when a tool/embed/provider fails.

    Browsing the plan is free; executing a step charges that step's
    normal cost once (failed attempt/embed never charged, owner 0).
    Steps: in-app equivalent, launch handoff, alternatives by skill,
    alternate provider lanes, distilled knowledge labeled degraded.
    """
    _guard(db, user)
    from core import brain_fallback as _bf
    from core import control_plane as _cp
    plan = _bf.fallback_plan(
        tool_url=body.tool_url.strip(), skill=body.skill.strip(),
        failure_kind=body.failure_kind.strip()[:60] or "tool_failed",
        disabled_providers=_cp.get_switches(db)["providers"])
    try:
        _bf.record_outcome(db, user, surface="tools", action="fallback_plan",
                           skill=(plan["skills"] or [""])[0],
                           success=False)
    except Exception:
        pass
    return plan


@router.get("/brain-learning")
def tool_brain_learning(_owner: m.User = Depends(_require_owner),
                        db: Session = Depends(get_db)):
    """Owner-only: what the brain learns from + health/circuits.

    Brain internals stay invisible to regular users. Summary covers
    every tool/skill/feature/provider + creator aggregate; privacy
    rails and fallback rules included for audit.
    """
    from core import brain_fallback as _bf
    return _bf.learn_from_everything_summary(db)


class CollectionBody(_BaseModel):
    name: str
    urls: list[str] = []


@router.post("/library/collection")
def tool_library_collection(body: CollectionBody,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Save/replace a personal collection (free to save; launching
    tools from it costs the usual 1-credit handoff)."""
    _guard(db, user)
    name = body.name.strip()[:80]
    if not name:
        raise HTTPException(status_code=422, detail="collection name required")
    urls = [u for u in body.urls if _free_directory.by_url(u) is not None][:100]
    row, prefs, lib = _library(db, user)
    cols = [c for c in lib.get("collections", [])
            if not (isinstance(c, dict) and c.get("name") == name)]
    tier = plans.get_user_tier(db, user)
    cap = plans.limits_for_tier(tier).get("saved_collections_max") or 20
    if plans.is_owner(user):
        cap = 500
    cols = ([{"name": name, "urls": urls}] + cols)[:cap]
    lib["collections"] = cols
    prefs["tool_library"] = lib; row.preferences = prefs
    db.add(row); db.commit()
    return _library_out(lib)


@router.post("/library/collection/delete")
def tool_library_collection_delete(body: CollectionBody,
                                   user: m.User = Depends(get_current_user),
                                   db: Session = Depends(get_db)):
    _guard(db, user)
    row, prefs, lib = _library(db, user)
    lib["collections"] = [c for c in lib.get("collections", [])
                          if not (isinstance(c, dict)
                                  and c.get("name") == body.name.strip()[:80])]
    prefs["tool_library"] = lib; row.preferences = prefs
    db.add(row); db.commit()
    return _library_out(lib)


@router.get("/library/export")
def tool_library_export(user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Export the user's own tool library (privacy: own data only)."""
    _guard(db, user)
    _, _, lib = _library(db, user)
    return {"export": _library_out(lib),
            "note": "Your favorites, recent launches and collections. Delete anytime from your library."}


@router.post("/library/clear")
def tool_library_clear(user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    """Delete the user's tool library (favorites/recent/collections)."""
    _guard(db, user)
    row, prefs, lib = _library(db, user)
    lib = {"favorites": [], "recent": [], "collections": []}
    prefs["tool_library"] = lib; row.preferences = prefs
    db.add(row); db.commit()
    return _library_out(lib)


# --- User realm (own assistant/avatar) vs owner control plane ---
# Dec 23, 2026: users do anything they can dream of through their
# own assistant/avatar or directly with tools; owner realm (brain/
# cores/motherboard/workforce/financials/controls) is require_owner
# server-side. User endpoints only ever query the caller's rows.

@router.get("/my-realm")
def my_realm(user: m.User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    """The caller's own realm: assistant/avatar/agents/library/
    creations/ledger counts + doors to everything. Own data only;
    no owner internals, no other users' data."""
    _guard(db, user)
    from core import creator_commission as _cc
    from core import v11 as _v11
    _, _, lib = _library(db, user)
    dash = _cc.dashboard(db, user)
    characters = (db.query(m.Character)
                  .filter(m.Character.user_id == user.id).count())
    return {
        "tier": plans.get_user_tier(db, user),
        "owner": plans.is_owner(user),
        "my_assistants": len(_v11.my_assistants(db, user)),
        "my_agents": len(_v11.my_agents(db, user)),
        "my_avatars_characters": characters,
        "library": {"favorites": len(lib.get("favorites") or []),
                    "recent": len(lib.get("recent") or []),
                    "collections": len(lib.get("collections") or [])},
        "creations": len(dash["creations"]),
        "commission_totals": dash["totals"],
        "doors": {
            "my_assistant": "/assistant-maker",
            "my_agents": "/my-agents",
            "avatar_companions": "/companions-3d",
            "characters": "/characters",
            "tools_skills": "/tools",
            "real_tools": "/real-tools",
            "makers": "/makers",
            "studios": "/studios",
            "media_editor": "/media-editor",
            "search": "/search",
            "app_builder": "/app-builder",
            "creator_commission": "/creator-commission",
        },
        "capabilities": (
            "Your assistant/avatar can plan and execute across search, "
            "tools by skill, launch/open-inside/download handoffs, "
            "makers/studios/Real Tools/Media Editor, Agent/Assistant "
            "Maker, workflows, and app/website/media creation + "
            "publish/monetize (90/10). Direct UI access is equally "
            "powerful — the assistant is a door, not a gate."),
        "honest_limits": (
            "Anything the tools/skills/free-cloud providers support. "
            "If a dream needs paid/external/hardware capability not "
            "available free/cloud, your assistant says so and offers "
            "the closest in-app or external-free path — never fake "
            "completion. Credits per action on success; owner free."),
        "separation": (
            "You see only your own data. Owner brain/cores/"
            "motherboard/workforce/financials are server-side "
            "owner-only and cannot be commanded from user assistants."),
    }


class AssistantPlanBody(_BaseModel):
    goal: str
    credit_threshold: int = 25
    confirm_external: bool = False


def _assistant_estimate(plan: dict) -> int:
    est = 2  # workflow planning
    for st in plan.get("steps") or []:
        est += {"search": 1, "verify": 1, "embedded_free": 1,
                "external_free": 1, "in_app": 5}.get(st.get("kind"), 1)
    return est


@router.post("/my-assistant/plan")
def my_assistant_plan(body: AssistantPlanBody,
                      user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    """Cost-preview a dream workflow (free preview summary).

    Full plan/execution charges workflow_plan once in /execute.
    Approval is required before consequential steps: estimated cost
    above the user's threshold, external handoffs (if confirm on),
    publishing or deleting (never auto-run here).
    """
    _guard(db, user)
    try:
        plan = _tool_graph.plan_workflow(body.goal)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    est = _assistant_estimate(plan)
    kinds = [st["kind"] for st in plan["steps"]]
    reasons = []
    if est > max(0, body.credit_threshold):
        reasons.append(f"estimated {est} credits exceeds your "
                       f"{body.credit_threshold}-credit threshold")
    if body.confirm_external and "external_free" in kinds:
        reasons.append("includes external launch handoff (confirm enabled)")
    return {
        "goal": body.goal, "skills": plan.get("skills", []),
        "step_kinds": kinds, "steps_preview": [
            {"step": st["step"], "kind": st["kind"], "label": st["label"],
             "cost": st["cost"]} for st in plan["steps"]],
        "estimated_credits": est,
        "approval_required": bool(reasons), "approval_reasons": reasons,
        "charge_rule": ("Preview free. Execute charges workflow "
                        "planning once (2 base credits, tier rate, "
                        "owner free); each step then charges its own "
                        "cost only on success. Failed steps free."),
        "honest_limits": ("Assistant attempts anything tools/skills/"
                          "providers support; paid/hardware-only dreams "
                          "get the closest free/in-app path, never a "
                          "fake completion."),
    }


class AssistantExecuteBody(AssistantPlanBody):
    approved: bool = False
    idempotency_key: str = ""


@router.post("/my-assistant/execute")
def my_assistant_execute(body: AssistantExecuteBody,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Execute the assistant workflow setup: charge planning once,
    return executable steps (search -> in-app/tool -> verify) with
    fallback per step, and save tool steps to the user's library
    collection. External/publish/delete steps are never auto-run;
    they stay approval-gated handoffs."""
    _guard(db, user)
    try:
        plan = _tool_graph.plan_workflow(body.goal)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    est = _assistant_estimate(plan)
    kinds = [st["kind"] for st in plan["steps"]]
    needs_approval = (
        est > max(0, body.credit_threshold)
        or (body.confirm_external and "external_free" in kinds))
    if needs_approval and not body.approved and not plans.is_owner(user):
        raise HTTPException(status_code=409, detail=(
            f"Approval required before spending: estimated {est} "
            f"credits (your threshold {body.credit_threshold}). "
            "Nothing was charged. Re-send with approved=true to run."))
    from core import brain_fallback as _bf
    from core import control_plane as _cp
    from core import credits as _credits
    key = body.idempotency_key.strip() or f"assistant:{user.id}:{hash(body.goal.strip().lower())}"
    charge = _credits.spend_idempotent(
        db, user, "workflow_plan", key,
        note=f"my_assistant:{body.goal.strip()[:80]}")
    # Save directory tool steps to the user's own library collection.
    urls = []
    for st in plan["steps"]:
        surface = str(st.get("surface") or "")
        if surface.startswith("https://") and _free_directory.by_url(surface):
            urls.append(surface)
        elif "official=" in surface:
            from urllib.parse import parse_qs, urlparse
            official = parse_qs(urlparse(surface).query).get("official", [""])[0]
            if official and _free_directory.by_url(official):
                urls.append(official)
    saved = None
    if urls:
        row, prefs, lib = _library(db, user)
        name = ("Assistant: " + body.goal.strip()[:60]) or "Assistant workflow"
        cols = [c for c in lib.get("collections", [])
                if not (isinstance(c, dict) and c.get("name") == name)]
        lib["collections"] = ([{"name": name, "urls": list(dict.fromkeys(urls))}]
                              + cols)[:50]
        prefs["tool_library"] = lib; row.preferences = prefs
        db.add(row); db.commit()
        saved = {"collection": name, "tools_saved": len(set(urls))}
    _cp.audit(db, user, "my_assistant.execute", "workflow", "",
              {"estimated_credits": est, "kinds": kinds,
               "credits_charged": charge.get("credits_charged")})
    try:
        _bf.record_outcome(db, user, surface="my_assistant",
                           action="execute", skill=(plan.get("skills") or [{}])[0].get("id", "")
                           if plan.get("skills") else "",
                           success=True,
                           credit_cost=int(charge.get("credits_charged") or 0))
    except Exception:
        pass
    return {**plan, **charge, "estimated_credits": est,
            "saved_to_library": saved,
            "execution_rule": (
                "Steps are ready to run in order; each charges only "
                "on its own success (owner free). External launch, "
                "publishing and deleting stay approval-gated "
                "handoffs — never auto-run. If a step fails, brain "
                "fallback reroutes (equivalent/alternative/lane).")}


class OwnerControlBody(_BaseModel):
    tools: list[str] | None = None
    providers: list[str] | None = None
    features: list[str] | None = None
    learning_paused: bool | None = None


@router.get("/owner/control")
def owner_control(_owner: m.User = Depends(_require_owner),
                  db: Session = Depends(get_db)):
    """Owner control plane inventory (James only, server-side)."""
    from core import control_plane as _cp
    return _cp.owner_inventory(db)


@router.patch("/owner/control")
def owner_control_update(body: OwnerControlBody,
                         owner: m.User = Depends(_require_owner),
                         db: Session = Depends(get_db)):
    """Kill switches: disable tools/providers/features, pause
    learning. Audited. Disabled tools refuse launch with brain
    fallback offered and no charge; disabled providers are excluded
    from fallback lanes."""
    from core import control_plane as _cp
    switches = _cp.set_switches(
        db, owner, tools=body.tools, providers=body.providers,
        features=body.features, learning_paused=body.learning_paused)
    return {"kill_switches": switches,
            "note": "Audited. Brain fallback reroutes around disabled tools/providers."}



# --- My Agent Team (Ipsion replacement, original Magic of AI build) ---
# Dec 23, 2026: James let Ipsion AI shut off Dec 26, pay nothing, and
# directed its features/skills be replaced inside Magic of AI. This
# adds the gaps not already covered: approvals inbox ("needs you"),
# trust levels, scheduled goals, corrections learning. Agent team,
# plain-goal planning, memory, research/build/social/app creation,
# model routing/fallback and multi-device PWA already exist
# (Agent/Assistant Maker, My Realm assistant, workflow, brain).
# Device/phone control + private cloud computer are NOT feasible
# free/cloud with no hardware — honest alternative is PWA + launcher.

TRUST_LEVELS = ["supervised", "guided", "trusted", "autonomous"]
TRUST_NOTES = {
    "supervised": "Asks before every external/consequential step.",
    "guided": "Drafts freely; asks before send/publish/spend/delete.",
    "trusted": "Runs routine steps; asks before spend/delete/new contacts.",
    "autonomous": "Runs within your written rules; still asks before spending, deleting, or messaging someone new.",
}


def _team(db: Session, user: m.User):
    row, prefs, _lib = _library(db, user)
    team = prefs.get("agent_team") if isinstance(prefs.get("agent_team"), dict) else {}
    team.setdefault("trust_level", "guided")
    team.setdefault("approvals", [])
    team.setdefault("schedules", [])
    team.setdefault("corrections", [])
    return row, prefs, team


def _save_team(db: Session, row, prefs: dict, team: dict) -> None:
    prefs["agent_team"] = team
    row.preferences = prefs
    from sqlalchemy.orm.attributes import flag_modified as _fm
    _fm(row, "preferences")
    db.add(row)
    db.commit()


def _team_out(team: dict) -> dict:
    return {
        "trust_level": team["trust_level"],
        "trust_levels": [{"id": t, "note": TRUST_NOTES[t]} for t in TRUST_LEVELS],
        "needs_you": [a for a in team["approvals"] if a.get("status") == "pending"],
        "approvals": team["approvals"][-50:],
        "schedules": team["schedules"],
        "corrections": team["corrections"][-20:],
        "honest_limits": (
            "Your team plans/drafts/researches/builds inside Magic of AI "
            "and hands off external steps for your approval. It cannot "
            "control your phone/computer or run a private cloud computer "
            "(no-hardware, free/cloud rule) — install Magic of AI as a "
            "PWA and use launcher handoffs instead. Scheduled goals are "
            "saved here; each run charges credits only on success and "
            "consequential steps wait in Needs you."),
    }


@router.get("/my-team")
def my_team(user: m.User = Depends(get_current_user),
            db: Session = Depends(get_db)):
    _guard(db, user)
    _row, _prefs, team = _team(db, user)
    return _team_out(team)


class TeamApprovalBody(_BaseModel):
    kind: str = "send"  # send | publish | spend | delete | external
    title: str
    detail: str = ""


@router.post("/my-team/approval")
def my_team_approval_create(body: TeamApprovalBody,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Queue a consequential step in the user's Needs-you inbox.
    Creating the approval card is account management (no charge);
    the action itself charges only when approved and run."""
    _guard(db, user)
    if body.kind not in ("send", "publish", "spend", "delete", "external"):
        raise HTTPException(status_code=422, detail="Unknown approval kind.")
    if not body.title.strip():
        raise HTTPException(status_code=422, detail="Title required.")
    import uuid as _uuid
    from datetime import datetime, timezone
    row, prefs, team = _team(db, user)
    card = {"id": _uuid.uuid4().hex, "kind": body.kind,
            "title": body.title.strip()[:200],
            "detail": body.detail.strip()[:1000], "status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat()}
    team["approvals"] = (team["approvals"] + [card])[-100:]
    _save_team(db, row, prefs, team)
    return {"approval": card, **_team_out(team)}


class TeamDecideBody(_BaseModel):
    decision: str  # send | change | not_now


@router.post("/my-team/approval/{approval_id}/decide")
def my_team_approval_decide(approval_id: str, body: TeamDecideBody,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    _guard(db, user)
    if body.decision not in ("send", "change", "not_now"):
        raise HTTPException(status_code=422,
                            detail="Decision must be send, change, or not_now.")
    from datetime import datetime, timezone
    row, prefs, team = _team(db, user)
    card = next((a for a in team["approvals"] if a.get("id") == approval_id), None)
    if card is None:
        raise HTTPException(status_code=404, detail="Approval not found in your inbox.")
    card["status"] = {"send": "approved", "change": "changes_requested",
                      "not_now": "declined"}[body.decision]
    card["decided_at"] = datetime.now(timezone.utc).isoformat()
    _save_team(db, row, prefs, team)
    from core import control_plane as _cp
    _cp.audit(db, user, "my_team.approval_decided", "approval", approval_id,
              {"kind": card.get("kind"), "decision": body.decision})
    return {"approval": card, **_team_out(team)}


class TeamScheduleBody(_BaseModel):
    goal: str
    cadence: str = "daily"  # daily | weekly | monthly
    idempotency_key: str = ""


@router.post("/my-team/schedule")
def my_team_schedule(body: TeamScheduleBody,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    """Save a scheduled goal for the user's team. Setup charges
    workflow planning once (owner free); each run charges its steps
    on success; consequential steps wait in Needs you."""
    _guard(db, user)
    if body.cadence not in ("daily", "weekly", "monthly"):
        raise HTTPException(status_code=422, detail="Cadence must be daily, weekly, or monthly.")
    if not body.goal.strip():
        raise HTTPException(status_code=422, detail="Goal required.")
    row, prefs, team = _team(db, user)
    limit = 100 if plans.is_owner(user) else 20
    if len(team["schedules"]) >= limit:
        raise HTTPException(status_code=403,
                            detail=f"Schedule limit reached ({limit}). Delete one first.")
    from core import credits as _credits
    charge = _credits.spend_idempotent(
        db, user, "workflow_plan",
        body.idempotency_key.strip() or f"schedule:{user.id}:{hash(body.goal.strip().lower())}",
        note=f"my_team_schedule:{body.goal.strip()[:80]}")
    import uuid as _uuid
    from datetime import datetime, timezone
    sched = {"id": _uuid.uuid4().hex, "goal": body.goal.strip()[:300],
             "cadence": body.cadence, "enabled": True,
             "created_at": datetime.now(timezone.utc).isoformat(),
             "run_rule": "Each run charges steps on success; send/publish/spend/delete wait in Needs you."}
    if charge.get("charged_now") or plans.is_owner(user):
        team["schedules"] = team["schedules"] + [sched]
        _save_team(db, row, prefs, team)
    return {"schedule": sched, **charge, **_team_out(team)}


@router.post("/my-team/schedule/{schedule_id}/delete")
def my_team_schedule_delete(schedule_id: str,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    _guard(db, user)
    row, prefs, team = _team(db, user)
    before = len(team["schedules"])
    team["schedules"] = [s for s in team["schedules"] if s.get("id") != schedule_id]
    if len(team["schedules"]) == before:
        raise HTTPException(status_code=404, detail="Schedule not found.")
    _save_team(db, row, prefs, team)
    return _team_out(team)


class TeamTrustBody(_BaseModel):
    trust_level: str


@router.post("/my-team/trust")
def my_team_trust(body: TeamTrustBody,
                  user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    _guard(db, user)
    if body.trust_level not in TRUST_LEVELS:
        raise HTTPException(status_code=422, detail="Unknown trust level.")
    row, prefs, team = _team(db, user)
    team["trust_level"] = body.trust_level
    _save_team(db, row, prefs, team)
    return _team_out(team)


class TeamCorrectionBody(_BaseModel):
    correction: str


@router.post("/my-team/correction")
def my_team_correction(body: TeamCorrectionBody,
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    """Record a correction: team learns from it (your data only) and
    trust drops one level until it earns it back — mistakes have
    consequences, approvals/corrections are remembered."""
    _guard(db, user)
    if not body.correction.strip():
        raise HTTPException(status_code=422, detail="Correction required.")
    from datetime import datetime, timezone
    row, prefs, team = _team(db, user)
    team["corrections"] = (team["corrections"] + [{
        "text": body.correction.strip()[:500],
        "created_at": datetime.now(timezone.utc).isoformat()}])[-50:]
    idx = TRUST_LEVELS.index(team["trust_level"])
    team["trust_level"] = TRUST_LEVELS[max(0, idx - 1)]
    _save_team(db, row, prefs, team)
    return _team_out(team)


# --- Planet allowance (Dec 23, 2026) ---------------------------------
# Distinct new planets per calendar month by tier (Starter 1,000 ...
# Universe/trial 45,000, Multiverse/owner unlimited, locked 0 new but
# revisits always allowed). No _guard here on purpose: locked users
# must still see status and revisit explored planets; planet_access
# enforces the allowance itself. Credit-paid user activity: no owner
# approval is ever created for exploring (see core.approval_policy).
from pydantic import Field as _Field  # noqa: E402


class PlanetExploreBody(_BaseModel):
    planet_id: str = _Field(min_length=1, max_length=200)


@router.get("/planet-allowance")
def planet_allowance(user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    from core import planet_access
    return planet_access.status(db, user)


@router.post("/planet-explore")
def planet_explore(body: PlanetExploreBody,
                   user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    from core import planet_access
    return planet_access.explore(db, user, body.planet_id)
