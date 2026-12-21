"""AI Wallpaper Maker + customizable backgrounds (Dec 11, 2026).

Owner direction: AI can make backgrounds for all users so they can
change their app background to whatever they like, plus an AI
Wallpaper Maker that makes phone wallpapers — all in the Galaxy
theme, app + website (same PWA codebase).

Generation is REAL only, through the already-wired free provider:
Pollinations (``image.pollinations.ai``, free, no key, no account —
verified live Dec 10, 2026; see ``core/brain_image_media.py``).
Classic API limits, stated honestly to users: JPEG, max 768px on the
long side, small Pollinations logo may appear, anonymous use is
rate-limited (one image at a time, >=45s apart per IP) — over-limit
or unreachable-provider errors surface as honest API errors and never
create a wallpaper row or a fake image.

Preset backgrounds are pure CSS Galaxy nebula gradients (zero
provider calls, instant) so every signed-in user — free tier
included — can change their background. The current choice persists
per user in ``user_preferences.preferences["background"]``.
"""
from __future__ import annotations

import datetime as dt
import random
import time
import urllib.parse
import uuid

import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

import db_models as m

from . import plans
from . import unsplash as unsplash_client
from .config import settings

PROVIDER = "pollinations"
FALLBACK_PROVIDER = "ai_horde"
# Round 2: Cloudflare Workers AI FLUX is the primary image route when
# configured (free neurons, no logo, faster than Pollinations anon);
# Pollinations + AI Horde remain fallbacks. Rows are always labelled
# with the provider that actually generated the image.
CLOUDFLARE_PROVIDER = "cloudflare_workers_ai"
CLOUDFLARE_LICENSE = (
    "Cloudflare Workers AI FLUX.1 Schnell (free neurons) — "
    "see Cloudflare Workers AI terms + FLUX.1 Schnell license."
)
CLOUDFLARE_PROVIDER_NOTE = (
    "Generated free via Cloudflare Workers AI FLUX (primary route). "
    "Pollinations / AI Horde are the fallbacks."
)
FALLBACK_LICENSE = (
    "AI Horde free generation (community workers, anonymous/free key) — "
    "see aihorde.net terms."
)
FALLBACK_PROVIDER_NOTE = (
    "Generated free via AI Horde (community GPU workers) because the "
    "primary free provider (Pollinations) failed."
)
LICENSE = (
    "Pollinations free generation (Classic API, keyless) — images are free to use "
    "and may carry a small Pollinations logo; see pollinations.ai terms."
)
PROVIDER_NOTE = (
    "Generated free via Pollinations (no key). Free tier: JPEG, max 768px on the "
    "long side, a small Pollinations logo may appear."
)

# aspect -> (width, height); long side capped at the free tier's 768px.
ASPECTS: dict[str, tuple[int, int]] = {
    "9:16": (432, 768),
    "9:19.5": (354, 768),
    "16:9": (768, 432),
}
#: Aspects every Wallpaper Maker user gets; the rest need Creator.
STARTER_ASPECTS: frozenset[str] = frozenset({"9:16"})

STYLES: dict[str, dict[str, str]] = {
    "galaxy": {
        "label": "Galaxy",
        "suffix": "deep-space galaxy, violet and cyan nebula, glowing stars, cinematic, ultra detailed",
    },
    "nebula": {
        "label": "Nebula",
        "suffix": "colorful nebula clouds, cosmic dust, pink and purple gas, stars, dreamy space art",
    },
    "cosmic-anime": {
        "label": "Cosmic Anime",
        "suffix": "anime style, cosmic sky, glowing stars, vibrant colors, detailed illustration",
    },
    "cyberpunk": {
        "label": "Cyberpunk",
        "suffix": "cyberpunk, neon violet and cyan glow, futuristic city lights, cinematic",
    },
    "nature": {
        "label": "Nature",
        "suffix": "breathtaking nature landscape, golden light, ultra detailed photography",
    },
    "ocean": {
        "label": "Ocean",
        "suffix": "deep ocean, bioluminescent glow, waves under a starry sky, serene, ultra detailed",
    },
    "abstract": {
        "label": "Abstract",
        "suffix": "abstract flowing light ribbons, violet pink and cyan gradients, dark background, elegant",
    },
    "minimal": {
        "label": "Minimal",
        "suffix": "minimalist, soft gradient, lots of negative space, calm, elegant wallpaper",
    },
}
DEFAULT_STYLE = "galaxy"

# Galaxy preset backgrounds — CSS gradients in the theme tokens
# (--acol-violet #7c3aed, --acol-pink #d946ef, --acol-cyan #22d3ee,
# --acol-blue #3b82f6 on --acol-bg #07070f). Zero provider calls.
PRESETS: list[dict[str, str]] = [
    {
        "id": "violet-nebula",
        "name": "Violet Nebula",
        "description": "The signature Magic of AI nebula — violet clouds over deep space.",
        "css": (
            "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(124,58,237,0.45), transparent),"
            "radial-gradient(ellipse 55% 40% at 90% 110%, rgba(34,211,238,0.18), transparent),"
            "radial-gradient(ellipse 55% 40% at 10% 110%, rgba(217,70,239,0.22), transparent),"
            "linear-gradient(180deg, #0a0a18 0%, #07070f 100%)"
        ),
    },
    {
        "id": "cyan-deep-space",
        "name": "Cyan Deep Space",
        "description": "Cold blue depths with a cyan tech glow.",
        "css": (
            "radial-gradient(ellipse 70% 45% at 80% 0%, rgba(34,211,238,0.32), transparent),"
            "radial-gradient(ellipse 60% 50% at 10% 100%, rgba(59,130,246,0.28), transparent),"
            "linear-gradient(180deg, #060a18 0%, #04060f 100%)"
        ),
    },
    {
        "id": "pink-supernova",
        "name": "Pink Supernova",
        "description": "A supernova burst in nebula pink and purple.",
        "css": (
            "radial-gradient(circle at 50% 30%, rgba(217,70,239,0.42), transparent 55%),"
            "radial-gradient(ellipse 60% 40% at 85% 100%, rgba(168,85,247,0.3), transparent),"
            "linear-gradient(180deg, #12071c 0%, #07070f 100%)"
        ),
    },
    {
        "id": "aurora-galaxy",
        "name": "Aurora Galaxy",
        "description": "Aurora ribbons drifting over a violet galaxy.",
        "css": (
            "linear-gradient(115deg, transparent 30%, rgba(52,211,153,0.22) 45%, rgba(34,211,238,0.26) 55%, transparent 72%),"
            "radial-gradient(ellipse 75% 45% at 50% -10%, rgba(124,58,237,0.35), transparent),"
            "linear-gradient(180deg, #071018 0%, #05070f 100%)"
        ),
    },
    {
        "id": "golden-stardust",
        "name": "Golden Stardust",
        "description": "Warm golden stardust over a dark violet sky.",
        "css": (
            "radial-gradient(ellipse 65% 45% at 70% 10%, rgba(245,197,66,0.26), transparent),"
            "radial-gradient(ellipse 55% 40% at 15% 100%, rgba(124,58,237,0.3), transparent),"
            "linear-gradient(180deg, #100c14 0%, #07070f 100%)"
        ),
    },
    {
        "id": "midnight-void",
        "name": "Midnight Void",
        "description": "Near-black void with the faintest violet rim — maximum calm.",
        "css": (
            "radial-gradient(ellipse 90% 55% at 50% 115%, rgba(124,58,237,0.16), transparent),"
            "linear-gradient(180deg, #05050c 0%, #030308 100%)"
        ),
    },
    {
        "id": "emerald-cosmos",
        "name": "Emerald Cosmos",
        "description": "Emerald nebula with cyan starlight.",
        "css": (
            "radial-gradient(ellipse 70% 50% at 20% 0%, rgba(16,185,129,0.3), transparent),"
            "radial-gradient(ellipse 55% 40% at 90% 105%, rgba(34,211,238,0.2), transparent),"
            "linear-gradient(180deg, #06120e 0%, #050a0c 100%)"
        ),
    },
    {
        "id": "crimson-eclipse",
        "name": "Crimson Eclipse",
        "description": "A crimson eclipse glow behind violet shadow.",
        "css": (
            "radial-gradient(circle at 50% 22%, rgba(244,63,94,0.36), transparent 50%),"
            "radial-gradient(ellipse 60% 45% at 50% 110%, rgba(124,58,237,0.28), transparent),"
            "linear-gradient(180deg, #140710 0%, #07070f 100%)"
        ),
    },
    # Continue-build 10 (Dec 14, 2026, MAGICOFAAI-7): 4 more presets,
    # backing the 4 new Phone Studio theme packs. Free for everyone.
    {
        "id": "solar-flare",
        "name": "Solar Flare",
        "description": "Amber solar fire curling over a violet horizon.",
        "css": (
            "radial-gradient(circle at 50% 108%, rgba(245,158,11,0.42), transparent 55%),"
            "radial-gradient(ellipse 70% 45% at 50% -10%, rgba(244,63,94,0.24), transparent),"
            "linear-gradient(180deg, #120a10 0%, #07070f 100%)"
        ),
    },
    {
        "id": "frozen-nebula",
        "name": "Frozen Nebula",
        "description": "Ice-blue nebula crystals in deep frozen space.",
        "css": (
            "radial-gradient(ellipse 75% 50% at 25% 0%, rgba(125,211,252,0.34), transparent),"
            "radial-gradient(ellipse 55% 40% at 90% 105%, rgba(99,102,241,0.26), transparent),"
            "linear-gradient(180deg, #050b16 0%, #03060f 100%)"
        ),
    },
    {
        "id": "royal-amethyst",
        "name": "Royal Amethyst",
        "description": "Regal amethyst purple with a gold crown glow.",
        "css": (
            "radial-gradient(ellipse 70% 45% at 50% -8%, rgba(168,85,247,0.42), transparent),"
            "radial-gradient(ellipse 50% 35% at 85% 108%, rgba(245,197,66,0.2), transparent),"
            "linear-gradient(180deg, #0e0618 0%, #06030f 100%)"
        ),
    },
    {
        "id": "ocean-of-stars",
        "name": "Ocean of Stars",
        "description": "A starry ocean horizon under teal nebula waves.",
        "css": (
            "linear-gradient(180deg, transparent 55%, rgba(20,184,166,0.2) 100%),"
            "radial-gradient(ellipse 80% 45% at 50% -10%, rgba(45,212,191,0.28), transparent),"
            "linear-gradient(180deg, #041014 0%, #03080d 100%)"
        ),
    },
    {
        "id": "dragon-sky",
        "name": "Dragon Sky",
        "description": "Wizard-and-dragon sky — ember orange over violet storm clouds.",
        "css": (
            "radial-gradient(ellipse 70% 45% at 75% 0%, rgba(249,115,22,0.34), transparent),"
            "radial-gradient(ellipse 60% 45% at 15% 100%, rgba(124,58,237,0.38), transparent),"
            "linear-gradient(180deg, #140a18 0%, #07070f 100%)"
        ),
    },
    {
        "id": "wizard-orb",
        "name": "Wizard Orb",
        "description": "Gody's glowing orb — a bright magical core in deep space.",
        "css": (
            "radial-gradient(circle at 50% 28%, rgba(165,243,252,0.5), rgba(124,58,237,0.25) 32%, transparent 58%),"
            "radial-gradient(ellipse 80% 45% at 50% 115%, rgba(217,70,239,0.22), transparent),"
            "linear-gradient(180deg, #090818 0%, #05050f 100%)"
        ),
    },
    {
        "id": "eclipse-gold",
        "name": "Eclipse Gold",
        "description": "A golden eclipse ring over a black-violet sky.",
        "css": (
            "radial-gradient(circle at 50% 22%, transparent 18%, rgba(245,197,66,0.45) 24%, transparent 38%),"
            "radial-gradient(ellipse 75% 45% at 50% 110%, rgba(88,28,135,0.4), transparent),"
            "linear-gradient(180deg, #0a0712 0%, #04040a 100%)"
        ),
    },
    {
        "id": "nebula-reef",
        "name": "Nebula Reef",
        "description": "Coral and teal reef colors drifting through a nebula sea.",
        "css": (
            "radial-gradient(ellipse 60% 40% at 15% 10%, rgba(251,113,133,0.3), transparent),"
            "radial-gradient(ellipse 65% 45% at 85% 95%, rgba(45,212,191,0.32), transparent),"
            "linear-gradient(180deg, #07101a 0%, #04070f 100%)"
        ),
    },
    {
        "id": "candy-cosmos",
        "name": "Candy Cosmos",
        "description": "Playful candy pink, blue and mint cosmic swirls.",
        "css": (
            "radial-gradient(ellipse 55% 40% at 20% 0%, rgba(244,114,182,0.38), transparent),"
            "radial-gradient(ellipse 55% 40% at 85% 45%, rgba(96,165,250,0.34), transparent),"
            "radial-gradient(ellipse 55% 40% at 40% 110%, rgba(110,231,183,0.26), transparent),"
            "linear-gradient(180deg, #120a1e 0%, #07070f 100%)"
        ),
    },
    {
        "id": "forest-galaxy",
        "name": "Forest Galaxy",
        "description": "Emerald forest glow under a starry violet canopy.",
        "css": (
            "linear-gradient(180deg, transparent 45%, rgba(22,101,52,0.35) 100%),"
            "radial-gradient(ellipse 75% 45% at 50% -10%, rgba(52,211,153,0.3), transparent),"
            "radial-gradient(ellipse 50% 35% at 90% 20%, rgba(124,58,237,0.28), transparent),"
            "linear-gradient(180deg, #06120c 0%, #040a07 100%)"
        ),
    },
    {
        "id": "lava-planet",
        "name": "Lava Planet",
        "description": "Molten lava rivers on a dark volcanic world.",
        "css": (
            "radial-gradient(ellipse 65% 40% at 50% 112%, rgba(234,88,12,0.45), transparent),"
            "radial-gradient(ellipse 45% 30% at 85% 85%, rgba(220,38,38,0.3), transparent),"
            "linear-gradient(180deg, #140806 0%, #070405 100%)"
        ),
    },
    {
        "id": "ice-crystal",
        "name": "Ice Crystal",
        "description": "Pale ice crystals sparkling in frozen blue space.",
        "css": (
            "radial-gradient(ellipse 60% 40% at 25% 5%, rgba(224,242,254,0.36), transparent),"
            "radial-gradient(ellipse 55% 40% at 85% 100%, rgba(56,189,248,0.3), transparent),"
            "linear-gradient(180deg, #071422 0%, #030912 100%)"
        ),
    },
]
PRESETS_BY_ID: dict[str, dict[str, str]] = {p["id"]: p for p in PRESETS}


# ------------------------------------------------------------------ helpers
def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def generations_today(db: Session, user: m.User) -> int:
    """AI background + wallpaper generations since UTC midnight."""
    start = _utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    return (
        db.query(m.Wallpaper)
        .filter(m.Wallpaper.user_id == user.id, m.Wallpaper.created_at >= start)
        .count()
    )


def generation_cap(db: Session, user: m.User) -> int | None:
    """Daily generation cap for the user's tier (None = unlimited)."""
    return plans.limits_for_tier(plans.get_user_tier(db, user)).get(
        "wallpaper_generations_per_day"
    )


def require_generation_budget(db: Session, user: m.User) -> None:
    """Raise 429 when the user has used today's generation allowance."""
    cap = generation_cap(db, user)
    if cap is None:
        return
    used = generations_today(db, user)
    if used >= cap:
        tier = plans.get_user_tier(db, user)
        upgrade = (
            " Creator ($10/mo) raises it to 50/day."
            if tier == "starter"
            else ""
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                f"Daily AI generation limit reached ({used}/{cap} today). "
                f"It resets at midnight UTC.{upgrade}"
            ),
        )


def _cloudflare_configured() -> bool:
    from .config import env_or_setting
    return bool(env_or_setting("CLOUDFLARE_API_TOKEN")
                and env_or_setting("CLOUDFLARE_ACCOUNT_ID"))


def _fetch_cloudflare_flux(prompt: str, width: int, height: int) -> tuple[bytes, str, str]:
    """Cloudflare FLUX primary. Raises HTTPException honestly on failure
    so the caller falls through to Pollinations -> AI Horde."""
    from . import providers as _providers
    try:
        result = _providers.get_adapter("cloudflare_workers_ai").generate_image(
            prompt, timeout=30.0)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Cloudflare FLUX failed: {exc}") from exc
    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Cloudflare FLUX returned no image bytes.")
    return result.data, result.mime_type or "image/png", f"cloudflare:{result.model}"


def _fetch_pollinations(prompt: str, width: int, height: int) -> tuple[bytes, str, str]:
    """Real Pollinations call. Returns (image_bytes, content_type, url).

    Raises HTTPException with an honest message on any failure —
    nothing is faked and no row is created by the caller.
    """
    seed = random.randint(1, 2_147_483_647)
    # No `model` param: model=flux returns HTTP 503 on the keyless
    # Classic API (verified live Dec 11, 2026); the default model
    # serves real JPEGs at the requested portrait sizes.
    url = (
        "https://image.pollinations.ai/prompt/"
        + urllib.parse.quote(prompt[:400])
        + f"?width={width}&height={height}&seed={seed}"
    )
    try:
        r = httpx.get(url, timeout=40, follow_redirects=True)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                "The free image provider (Pollinations) could not be reached, "
                f"so no image was generated. Nothing was faked. ({exc})"
            ),
        ) from exc
    if r.status_code in (402, 429):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                "The free image provider (Pollinations) is rate-limiting right now "
                "(anonymous free tier: one image at a time, about 45 seconds apart). "
                "Wait a minute and try again — no image was generated and nothing was faked."
            ),
        )
    if r.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                f"The free image provider (Pollinations) returned HTTP {r.status_code}, "
                "so no image was generated. Nothing was faked."
            ),
        )
    ctype = r.headers.get("content-type", "")
    if not ctype.startswith("image/") or not r.content:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                "The free image provider (Pollinations) returned non-image content, "
                "so no image was generated. Nothing was faked."
            ),
        )
    return r.content, ctype.split(";")[0].strip(), url


def _fetch_ai_horde(prompt: str, width: int, height: int) -> tuple[bytes, str, str]:
    """AI Horde fallback (free, anonymous key documented by AI Horde).

    Async generation: submit, poll check, download. Total budget
    ~45s so the Vercel 60s function cap is respected. Raises
    HTTPException honestly on any failure; nothing is faked.
    """
    api_key = (settings.AI_HORDE_API_KEY or "").strip() or "0000000000"
    headers = {"apikey": api_key, "Content-Type": "application/json",
               "Client-Agent": "MagicOfAI:1.0:smokey420ai@gmail.com"}
    # AI Horde wants multiples of 64, min 64. Requests over 576x576
    # need kudos upfront (403 KudosUpfront, verified Dec 19, 2026 —
    # the owner account holds 0 kudos), so scale the fallback down
    # to fit 576 on the long side, keeping the aspect ratio.
    scale = min(1.0, 576 / max(width, height, 1))
    w = max(64, int(width * scale) // 64 * 64)
    h = max(64, int(height * scale) // 64 * 64)
    deadline = time.monotonic() + 45
    try:
        r = httpx.post(
            "https://stablehorde.net/api/v2/generate/async",
            headers=headers, timeout=25,
            json={"prompt": prompt[:1000], "nsfw": False, "censor_nsfw": True,
                  "models": ["stable_diffusion"],
                  "params": {"width": w, "height": h, "steps": 20, "n": 1}},
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI Horde fallback could not be reached. ({exc})") from exc
    if r.status_code not in (200, 202):
        reason = ""
        try:
            reason = str((r.json() or {}).get("message") or "")[:200]
        except Exception:  # noqa: BLE001
            pass
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(f"AI Horde fallback returned HTTP {r.status_code} "
                    f"on submit. {reason}").strip())
    job_id = (r.json() or {}).get("id")
    if not job_id:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI Horde fallback returned no job id.")
    img_url = None
    while time.monotonic() < deadline:
        time.sleep(4)
        try:
            c = httpx.get(f"https://stablehorde.net/api/v2/generate/check/{job_id}",
                          headers=headers, timeout=10)
            if c.status_code == 200 and (c.json() or {}).get("done"):
                sres = httpx.get(
                    f"https://stablehorde.net/api/v2/generate/status/{job_id}",
                    headers=headers, timeout=10)
                gens = (sres.json() or {}).get("generations") or []
                if gens:
                    img_url = gens[0].get("img")
                break
            if c.status_code == 200 and (c.json() or {}).get("faulted"):
                break
        except Exception:  # noqa: BLE001 - keep polling until deadline
            continue
    if not img_url:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI Horde fallback did not finish in time; no image was generated.")
    try:
        img = httpx.get(img_url, timeout=15, follow_redirects=True)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI Horde image download failed. ({exc})") from exc
    ctype = img.headers.get("content-type", "")
    if img.status_code != 200 or not ctype.startswith("image/") or not img.content:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI Horde fallback returned non-image content.")
    return img.content, ctype.split(";")[0].strip(), img_url


def _fetch_image(prompt: str, width: int, height: int) -> tuple[bytes, str, str, str, str]:
    """Cloudflare FLUX (when configured) -> Pollinations -> AI Horde.

    Returns (bytes, content_type, url, provider, license) so rows are
    labeled with the provider that actually generated the image.
    """
    errors: list[str] = []
    if _cloudflare_configured():
        try:
            image_bytes, content_type, url = _fetch_cloudflare_flux(prompt, width, height)
            return image_bytes, content_type, url, CLOUDFLARE_PROVIDER, CLOUDFLARE_LICENSE
        except HTTPException as exc:
            errors.append(f"Cloudflare FLUX: {exc.detail}")
    try:
        image_bytes, content_type, url = _fetch_pollinations(prompt, width, height)
        return image_bytes, content_type, url, PROVIDER, LICENSE
    except HTTPException as primary_exc:
        errors.append(f"Pollinations: {primary_exc.detail}")
        try:
            image_bytes, content_type, url = _fetch_ai_horde(prompt, width, height)
            return image_bytes, content_type, url, FALLBACK_PROVIDER, FALLBACK_LICENSE
        except HTTPException as fallback_exc:
            errors.append(f"AI Horde: {fallback_exc.detail}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=(
                    "All free image providers failed, so no image was "
                    "generated and nothing was faked. " + " ".join(errors)
                ),
            ) from fallback_exc


def generate(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None,
    aspect: str,
    purpose: str,
) -> m.Wallpaper:
    """Generate one image via the free provider and persist it.

    Caller enforces the feature flag + aspect gating first; this
    enforces the daily cap, then makes the real provider call.
    """
    if aspect not in ASPECTS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"aspect must be one of {sorted(ASPECTS)}",
        )
    style_key = (style or DEFAULT_STYLE).strip().lower()
    if style_key not in STYLES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"style must be one of {sorted(STYLES)}",
        )
    clean_prompt = " ".join(prompt.split()).strip()
    if not clean_prompt:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="prompt must not be empty",
        )
    require_generation_budget(db, user)
    width, height = ASPECTS[aspect]
    full_prompt = f"{clean_prompt}, {STYLES[style_key]['suffix']}, wallpaper, no text, no watermark text"
    image_bytes, content_type, url, provider, license_ = _fetch_image(full_prompt, width, height)
    row = m.Wallpaper(
        user_id=user.id,
        purpose=purpose,
        prompt=clean_prompt,
        style=style_key,
        aspect=aspect,
        width=width,
        height=height,
        provider=provider,
        provider_url=url,
        license=license_,
        content_type=content_type,
        image_bytes=image_bytes,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


# ------------------------------------------------------- Unsplash stock
def stock_search(query: str, orientation: str | None = None) -> list[dict]:
    """Real Unsplash stock photos for backgrounds/wallpapers.

    Honest 503 when no key is configured; Unsplash failures (incl.
    Demo-mode 50 req/hour rate limit) surface as honest 502s.
    """
    if not unsplash_client.unsplash_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unsplash stock photos are not configured (no UNSPLASH_ACCESS_KEY).",
        )
    try:
        return unsplash_client.search_photos(query, per_page=12, orientation=orientation)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc


def use_stock_photo(
    db: Session,
    user: m.User,
    *,
    photo: dict,
    aspect: str,
    purpose: str,
) -> m.Wallpaper:
    """Save a chosen Unsplash photo as an own wallpaper/background row.

    Triggers Unsplash download tracking (required when a photo is
    used), downloads the real image bytes from images.unsplash.com,
    and stores attribution in the row license. SSRF-guarded to
    Unsplash hosts only; failures create no row and fake nothing.
    Does not count against the AI generation cap (no generation).
    """
    if aspect not in ASPECTS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"aspect must be one of {sorted(ASPECTS)}",
        )
    image_url = str(photo.get("regular_url") or photo.get("full_url") or "")
    parsed = urllib.parse.urlparse(image_url)
    if parsed.scheme != "https" or parsed.netloc != "images.unsplash.com":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="image_url must be an images.unsplash.com URL from stock search",
        )
    # Download tracking first (Unsplash guideline: on actual use).
    tracked = False
    download_location = str(photo.get("download_location") or "")
    if download_location:
        try:
            tracked = unsplash_client.trigger_download(download_location)
        except RuntimeError:
            tracked = False
    try:
        r = httpx.get(image_url, timeout=25, follow_redirects=True)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Unsplash photo download failed; nothing was saved. ({exc})",
        ) from exc
    ctype = r.headers.get("content-type", "")
    if r.status_code != 200 or not ctype.startswith("image/") or not r.content:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unsplash returned non-image content; nothing was saved.",
        )
    width, height = ASPECTS[aspect]
    photographer = str(photo.get("photographer_name") or "Unknown photographer")[:120]
    attribution = str(photo.get("attribution") or f"Photo by {photographer} on Unsplash")
    page = str(photo.get("photo_page_url") or "")
    license_ = f"{unsplash_client.LICENSE} {attribution}."
    if page:
        license_ += f" Photo: {page}"
    if not tracked:
        license_ += " (Download tracking ping did not confirm.)"
    row = m.Wallpaper(
        user_id=user.id,
        purpose=purpose,
        prompt=(str(photo.get("description") or "Unsplash stock photo"))[:400],
        style="unsplash-stock",
        aspect=aspect,
        width=width,
        height=height,
        provider="unsplash",
        provider_url=page or image_url,
        license=license_,
        content_type=ctype.split(";")[0].strip(),
        image_bytes=r.content,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


# ------------------------------------------------------- background choice
def _preference_row(db: Session, user: m.User) -> m.UserPreference | None:
    return (
        db.query(m.UserPreference)
        .filter(m.UserPreference.user_id == user.id)
        .first()
    )


def get_background_choice(db: Session, user: m.User) -> dict:
    """Stored background choice, defaulting to the Galaxy theme."""
    row = _preference_row(db, user)
    choice = (row.preferences or {}).get("background") if row else None
    if not isinstance(choice, dict) or choice.get("kind") not in ("default", "preset", "wallpaper"):
        return {"kind": "default"}
    return choice


def set_background_choice(db: Session, user: m.User, choice: dict) -> dict:
    row = _preference_row(db, user)
    if row is None:
        row = m.UserPreference(user_id=user.id, preferences={})
        db.add(row)
    prefs = dict(row.preferences or {})
    prefs["background"] = choice
    row.preferences = prefs
    db.commit()
    return choice


def own_wallpaper(db: Session, user: m.User, wallpaper_id: str) -> m.Wallpaper:
    """Fetch one of the user's own wallpapers; 404 for anyone else's."""
    try:
        wid = uuid.UUID(str(wallpaper_id))
    except (ValueError, TypeError):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wallpaper not found")
    row = (
        db.query(m.Wallpaper)
        .filter(m.Wallpaper.id == wid, m.Wallpaper.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wallpaper not found")
    return row


def wallpaper_out(row: m.Wallpaper) -> dict:
    return {
        "id": str(row.id),
        "purpose": row.purpose,
        "prompt": row.prompt,
        "style": row.style,
        "aspect": row.aspect,
        "width": row.width,
        "height": row.height,
        "provider": row.provider,
        "provider_note": (
            unsplash_client.PROVIDER_NOTE if row.provider == "unsplash"
            else FALLBACK_PROVIDER_NOTE if row.provider == FALLBACK_PROVIDER
            else PROVIDER_NOTE
        ),
        "license": row.license,
        "content_type": row.content_type,
        "bytes": len(row.image_bytes or b""),
        "image_path": f"v1/wallpapers/{row.id}/image",
        "download_path": f"v1/wallpapers/{row.id}/download",
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


def background_state(db: Session, user: m.User) -> dict:
    """Resolved current background + tier/cap status for the UI."""
    choice = get_background_choice(db, user)
    state: dict = {
        "kind": choice["kind"],
        "preset": None,
        "wallpaper": None,
        "tier": plans.get_user_tier(db, user),
        "generations_used_today": generations_today(db, user),
        "generations_limit": generation_cap(db, user),
        "provider_note": PROVIDER_NOTE,
    }
    if choice["kind"] == "preset":
        preset = PRESETS_BY_ID.get(str(choice.get("preset_id", "")))
        if preset is None:
            state["kind"] = "default"
        else:
            state["preset"] = preset
    elif choice["kind"] == "wallpaper":
        row = (
            db.query(m.Wallpaper)
            .filter(
                m.Wallpaper.id == _maybe_uuid(choice.get("wallpaper_id")),
                m.Wallpaper.user_id == user.id,
            )
            .first()
        )
        if row is None:
            state["kind"] = "default"
        else:
            state["wallpaper"] = wallpaper_out(row)
    return state


def _maybe_uuid(value: object) -> uuid.UUID | None:
    try:
        return uuid.UUID(str(value))
    except (ValueError, TypeError):
        return None
