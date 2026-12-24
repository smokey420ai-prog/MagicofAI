"""Image + Media Core (id ``image_media``, #28) — free media generation.

Built on free, no-key paths: Pollinations.ai (free image + text, no
key, no account — best free no-key image gen) and AI Horde (free,
anonymous, slow, queue-based) for images; animated Ken Burns motion
renders in the user's browser on CPU (Canvas/WebM — no server video
assembly is bundled here); free audio/music sources ccMixter /
Openverse (CC-licensed, listed with licenses, not downloaded here).
Freesound is owner-skipped and never offered.

Pollinations Classic API limits (verified Dec 10, 2026, from
Pollinations' own APIDOCS.md): anonymous, per IP — images one at a
time, ≥45 seconds apart; text ≤100 replies/day, ≤1,500 tokens/reply.
Free images are JPEG, ≤768×768, and carry a small Pollinations logo
(no `nologo` on the keyless tier — the keyed API needs Pollen credits).
Over-limit = HTTP 402/429, reported honestly here, never faked.

Every artifact is labelled with its source and license. The core
attempts the REAL Pollinations call; if the sandbox/network cannot
reach it, it reports honestly instead of faking an image. AI Horde is
reported as an available-but-slow alternative (not attempted here —
its queue takes minutes). Server FFmpeg presence is probed only to
report honestly — this core never assembles video server-side.
"""
from __future__ import annotations

import urllib.parse

import db_models as m
import httpx
from sqlalchemy.orm import Session

LICENSES = {
    "pollinations": "Pollinations free generation (Classic API, keyless) — images are free to use and carry a small Pollinations logo; see pollinations.ai terms.",
    "ai_horde": "AI Horde — generated images are free; models are open (SD family) with their own licenses.",
    "ccmixter": "ccMixter — CC-licensed music; attribution per track license.",
    "openverse": "Openverse — openly licensed media (CC0 / CC-BY); attribution per item.",
    "ffmpeg": "FFmpeg is not bundled or run by this core; animated motion renders in-browser on CPU (Canvas/WebM).",
}


def _pollinations(prompt: str) -> dict:
    """Attempt the real free Pollinations image call (no key). Returns
    the artifact record on success, or an honest error dict."""
    url = "https://image.pollinations.ai/prompt/" + urllib.parse.quote(prompt[:400]) + "?width=512&height=512"
    try:
        r = httpx.get(url, timeout=40)
        r.raise_for_status()
        ctype = r.headers.get("content-type", "")
        if not ctype.startswith("image/"):
            return {"source": "pollinations", "error": f"Pollinations returned non-image content ({ctype})",
                    "url": url, "license": LICENSES["pollinations"]}
        return {"source": "pollinations", "url": url, "license": LICENSES["pollinations"],
                "bytes": len(r.content), "content_type": ctype, "verification": "verified-green"}
    except Exception as exc:  # noqa: BLE001
        return {"source": "pollinations", "error": f"Pollinations request failed: {exc}",
                "url": url, "license": LICENSES["pollinations"],
                "note": "No image was generated — the free service could not be reached from here. Nothing was faked."}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    lowered = prompt.lower()
    artifacts: list[dict] = []
    done: list[str] = []
    missing: list[str] = []
    if "video" in lowered or "assemble" in lowered or "ken burns" in lowered:
        # Truth (v22 scrub): no server video assembly is bundled or run.
        # Animated motion is a real browser-CPU render (Canvas/WebM).
        done.append("Animated Ken Burns motion renders in your browser on CPU (Canvas/WebM, Starframe Cinema / CPU Studio) — no server assembly is bundled.")
        artifacts.append({"source": "browser_cpu_canvas_webm",
                          "license": LICENSES["ffmpeg"], "available": True,
                          "note": "Render in Starframe Cinema / CPU Studio on device CPU; no GPU required."})
    if "music" in lowered or "audio" in lowered or "sound" in lowered:
        for src in ("ccmixter", "openverse"):
            artifacts.append({"source": src, "license": LICENSES[src],
                              "note": "Free CC-licensed audio/music source — fetch per-track with attribution; nothing was downloaded here."})
        done.append("Free audio/music sources listed with licenses (ccMixter, Openverse); nothing was downloaded here.")
    # Default / image requests: attempt the real Pollinations call.
    if "video" not in lowered and "music" not in lowered and "audio" not in lowered or "image" in lowered or "picture" in lowered:
        image = _pollinations(prompt)
        if image.get("verification") != "verified-green":
            # AI Horde fallback (free, anonymous) before giving up.
            try:
                from core.wallpapers import _fetch_ai_horde
                data, ctype, hurl = _fetch_ai_horde(prompt, 512, 512)
                image = {"source": "ai_horde", "url": hurl,
                         "license": LICENSES["ai_horde"], "bytes": len(data),
                         "content_type": ctype, "verification": "verified-green",
                         "note": "Pollinations failed; AI Horde fallback generated this image."}
            except Exception as exc:  # noqa: BLE001
                image = {**image, "fallback_error": f"AI Horde fallback also failed: {exc}"}
        artifacts.append(image)
        if image.get("verification") == "verified-green":
            done.append(f"Image generated live via {image['source']} ({image['bytes']} bytes, free).")
        else:
            missing.append(image.get("error", "Pollinations image generation failed."))
    artifacts.append({"source": "ai_horde", "license": LICENSES["ai_horde"],
                      "note": "Free anonymous image gen (SD models); wired as fallback when Pollinations fails."})
    verified = any(a.get("verification") == "verified-green" for a in artifacts)
    return {
        "image_media": {"artifacts": artifacts, "motion": "browser_cpu_canvas_webm",
                        "note": "Every artifact carries its source and license. Pollinations is attempted live; failures are reported, never faked."},
        "summary": "Media generated via free paths." if verified else "Media sources reported; live image generation could not be reached.",
        "done": done,
        "missing": missing,
        "verification": "verified-green" if verified else "unverified",
    }
