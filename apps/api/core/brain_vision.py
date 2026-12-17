"""Vision Core (id ``vision``, #27) — free vision.

Built on the existing vision scaffolding (``core.vision``): Gemini
free-tier vision first, OpenAI-compatible vision second, Ollama local
vision models as the private path. Image understanding, OCR,
character-sheet and screenshot analysis.

An image URL in the prompt is fetched and analysed for real; with no
image supplied the core reports provider status honestly and says what
it needs — it NEVER fakes an analysis (``vision.analyze_image`` returns
``analyzed: False`` with an honest stub when no provider is configured).
"""
from __future__ import annotations

import base64
import re

import db_models as m
from core import motherboard
from core import vision as vision_mod
from sqlalchemy.orm import Session

_URL_RE = re.compile(r"https?://\S+\.(?:png|jpg|jpeg|webp|gif)", re.I)


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    status = vision_mod.vision_status()
    gemini = bool(__import__("core.config", fromlist=["settings"]).settings.GEMINI_API_KEY)
    # Ollama presence is answered by the motherboard (one brain, one
    # provider registry) — no direct adapter import in this core module.
    ollama = motherboard.provider_configured(db, "ollama")
    match = _URL_RE.search(prompt)
    done: list[str] = []
    missing: list[str] = []
    analysis = None
    model = None
    if match:
        import httpx
        try:
            r = httpx.get(match.group(0), timeout=30)
            r.raise_for_status()
            mime = r.headers.get("content-type", "image/png").split(";")[0].strip()
            result = vision_mod.analyze_image(db, user, base64.b64encode(r.content).decode(),
                                              mime_type=mime, prompt=prompt)
            analysis = result
            model = result.get("model")
            if result.get("analyzed"):
                done.append(f"Image analysed by {result.get('provider')} ({model}).")
            else:
                missing.append("Vision provider is not configured — no analysis was faked.")
        except Exception as exc:  # noqa: BLE001
            missing.append(f"Image could not be fetched/analysed: {exc}")
    else:
        missing.append("No image URL in the prompt — supply an image URL to analyse (e.g. 'analyse https://…/shot.png').")
    if not status.get("vision_connected"):
        missing.append("Vision is not connected — set GEMINI_API_KEY (free tier) to enable real image analysis.")
    return {
        "vision": {"status": status, "analysis": analysis, "model": model,
                   "providers": {"gemini_free": gemini, "ollama_local": ollama},
                   "note": "Gemini free-tier vision first; Ollama local vision models as the private path. No analysis is ever faked."},
        "summary": "Vision analysis complete." if analysis and analysis.get("analyzed") else "Vision status reported; no analysis faked.",
        "done": done,
        "missing": missing,
        "verification": "verified-green" if analysis and analysis.get("analyzed") else "needs_setup",
    }
