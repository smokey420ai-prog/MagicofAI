"""Image understanding / vision (AI DEPTH worker, Dec 7 2026).

Upload an image (base64 JSON), get a description + analysis — objects,
style, colors, suggested character/story ideas — from a multimodal
provider through the gateway's credential-gated adapters.

Providers (credential-gated, free build only — no paid call without a key):
- Gemini 2.5 Flash (``GEMINI_API_KEY``) — free tier, native vision.
  Tried first.
- OpenAI-compatible vision (``OPENAI_API_KEY`` + ``OPENAI_BASE_URL``) —
  ``gpt-4o`` with an ``image_url`` message part. PAID ONLY on OpenAI's
  own API; any OpenAI-compatible endpoint works the same way.

This module calls the provider HTTP APIs directly (small, vision-shaped
requests the text-only ``generate_text`` adapters cannot express) using
the same env-var credentials as ``core/providers.py``. It does NOT modify
``providers.py`` and never calls a paid API without its key set.

Honest stub: with no vision-capable provider configured the endpoint
returns ``analyzed: false`` + ``stub: true`` and explains which key
unlocks vision. An analysis is NEVER faked — the structured fields are
parsed from the provider's own words, and unparseable output is returned
as raw text with empty structured fields, not invented ones.
"""

from __future__ import annotations

import base64
import json
import re
import time

import httpx
from sqlalchemy.orm import Session

import db_models as m

from .config import settings

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp", "image/gif"}

#: The analysis prompt — asks for a structured answer the parser can read.
ANALYSIS_PROMPT = """You are the Magic of AI wizard's eyes. Analyze this image carefully and answer in this exact structure:

DESCRIPTION: <one or two sentences describing what the image shows>
OBJECTS: <comma-separated list of the main objects, people, animals, places>
STYLE: <art style / medium / mood, e.g. cinematic photo, anime, oil painting>
COLORS: <comma-separated dominant colors / palette>
CHARACTER IDEAS: <one or two original character ideas inspired by the image>
STORY IDEAS: <one or two short story or scene ideas inspired by the image>

Describe only what is actually visible. Do not invent details that are not in the image."""

_GEMINI_API = "https://generativelanguage.googleapis.com/v1beta"
_OPENAI_VISION_MODEL = "gpt-4o"


def _env(name: str) -> str:
    import os

    return (os.environ.get(name) or "").strip()


def vision_status() -> dict:
    """Which vision-capable providers are actually configured (no secrets)."""
    gemini = bool(settings.GEMINI_API_KEY)
    openai = bool(settings.OPENAI_API_KEY)
    return {
        "vision_connected": gemini or openai,
        "providers": [
            {"provider": "gemini", "model": "gemini-3.5-flash-lite",
             "configured": gemini, "free_tier": True,
             "note": "Free tier: Gemini 2.5 Flash (per-model quotas)" if gemini
                     else "Set GEMINI_API_KEY to enable (free tier)"},
            {"provider": "openai", "model": _OPENAI_VISION_MODEL,
             "configured": openai, "free_tier": False,
             "note": "Paid only on OpenAI's API — no free tier" if openai
                     else "Set OPENAI_API_KEY to enable (paid only)"},
        ],
        "detail": (
            "Vision connected — images are analyzed by a real multimodal model."
            if gemini or openai else
            "Vision not connected yet — set GEMINI_API_KEY (free tier) or "
            "OPENAI_API_KEY (paid only) to enable real image analysis. "
            "No analysis is faked without a provider."
        ),
    }


def record_vision_cost(db: Session, user: m.User, provider: str, model: str,
                       prompt_tokens: int | None = None,
                       completion_tokens: int | None = None) -> int:
    """Write one vision analysis into the gateway cost ledger
    (``cost_records`` + ``provider_usage``), like ``gateway.route_job``.

    - Gemini 2.5 Flash is a free tier: 0 cents, no charge — recorded
      anyway so spend is visible, never silently absent.
    - OpenAI gpt-4o is paid-only: the API reports token usage, so the
      cost is estimated from published list prices (Dec 2026:
      $2.50/1M input tokens, $10/1M output tokens) and labelled
      "estimated" — never presented as a quote or a real charge.
    Returns the recorded cost in integer cents.
    """
    import uuid as _uuid

    if provider == "openai":
        cost_cents = int(round(
            (prompt_tokens or 0) * 0.00025 + (completion_tokens or 0) * 0.001))
        cost_note = ("REAL (estimated cost — published list prices, Dec 2026; "
                     "not a quote)")
        usage_status = "completed"
    else:
        cost_cents = 0
        cost_note = "free tier — no charge"
        usage_status = "completed"
    job_ref = str(_uuid.uuid4())
    db.add(m.ProviderUsage(
        user_id=user.id, project_id=None, job_type="vision", tier="standard",
        provider=provider, model=model, units=1, cost_cents=cost_cents,
        status=usage_status, job_ref=job_ref,
    ))
    db.add(m.CostRecord(
        user_id=user.id, project_id=None, studio="vision",
        job_type="vision", provider=provider, cost_cents=cost_cents,
        currency="USD", period=_utcnow_str(),
        description=f"{cost_note} vision analysis via {provider}:{model}",
    ))
    db.commit()
    return cost_cents


def _utcnow_str() -> str:
    import datetime as _dt

    return _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%d")


def _parse_analysis(text: str) -> dict:
    """Parse the provider's structured answer into fields.

    Anything the provider did not actually say stays empty — never
    invented. Unparseable output is kept whole as the description.
    """
    fields = {"description": "", "objects": [], "style": "",
              "colors": [], "character_ideas": [], "story_ideas": []}
    if not text or not text.strip():
        return fields
    text = text.strip()
    # Section headers: DESCRIPTION: ... OBJECTS: ... etc.
    pattern = re.compile(
        r"(DESCRIPTION|OBJECTS|STYLE|COLORS|CHARACTER IDEAS|STORY IDEAS)\s*:\s*(.*?)(?=\n\s*(?:DESCRIPTION|OBJECTS|STYLE|COLORS|CHARACTER IDEAS|STORY IDEAS)\s*:|\Z)",
        re.IGNORECASE | re.DOTALL,
    )
    found = pattern.findall(text)
    if not found:
        fields["description"] = text
        return fields
    for key, value in found:
        value = re.sub(r"\s+", " ", value).strip()
        key = key.strip().lower()
        if key == "description":
            fields["description"] = value
        elif key == "style":
            fields["style"] = value
        elif key in ("objects", "colors"):
            items = [v.strip(" .") for v in re.split(r"[,;]", value) if v.strip()]
            fields["objects" if key == "objects" else "colors"] = items[:12]
        elif key in ("character ideas", "story ideas"):
            items = [v.strip() for v in re.split(r"\n|;\s*(?=[A-Z0-9])", value) if v.strip()]
            if len(items) == 1 and len(items[0]) > 200:
                items = [s.strip() for s in re.split(r"(?<=[.!?])\s+", items[0]) if s.strip()]
            fields["character_ideas" if key == "character ideas" else "story_ideas"] = items[:4]
    if not fields["description"]:
        fields["description"] = text[:500]
    return fields


def _gemini_analyze(image_b64: str, mime_type: str, prompt: str) -> tuple[str, dict]:
    """Gemini generateContent with an inline image part. Returns (text, usage)."""
    started = time.monotonic()
    payload = {"contents": [{"parts": [
        {"text": prompt},
        {"inline_data": {"mime_type": mime_type, "data": image_b64}},
    ]}]}
    with httpx.Client(timeout=120.0, trust_env=False) as client:
        resp = client.post(
            f"{_GEMINI_API}/models/gemini-2.5-flash:generateContent",
            params={"key": settings.GEMINI_API_KEY}, json=payload)
    if resp.status_code >= 400:
        raise RuntimeError(f"gemini HTTP {resp.status_code}: {resp.text[:300]}")
    body = resp.json()
    parts = (body.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
    text = "".join(p.get("text", "") for p in parts)
    usage = body.get("usageMetadata", {}) or {}
    return text, {"provider": "gemini", "model": "gemini-3.5-flash-lite",
                  "latency_ms": int((time.monotonic() - started) * 1000),
                  "prompt_tokens": usage.get("promptTokenCount"),
                  "completion_tokens": usage.get("candidatesTokenCount")}


def _openai_analyze(image_b64: str, mime_type: str, prompt: str) -> tuple[str, dict]:
    """OpenAI-compatible chat completion with an image_url part."""
    started = time.monotonic()
    payload = {
        "model": _OPENAI_VISION_MODEL,
        "messages": [{"role": "user", "content": [
            {"type": "text", "text": prompt},
            {"type": "image_url", "image_url": {
                "url": f"data:{mime_type};base64,{image_b64}"}},
        ]}],
        "max_tokens": 1024,
    }
    base_url = (settings.OPENAI_BASE_URL or "https://api.openai.com/v1").rstrip("/")
    with httpx.Client(timeout=120.0, trust_env=False) as client:
        resp = client.post(f"{base_url}/chat/completions",
                           headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                           json=payload)
    if resp.status_code >= 400:
        raise RuntimeError(f"openai HTTP {resp.status_code}: {resp.text[:300]}")
    body = resp.json()
    text = body["choices"][0]["message"]["content"] or ""
    usage = body.get("usage", {}) or {}
    return text, {"provider": "openai", "model": _OPENAI_VISION_MODEL,
                  "latency_ms": int((time.monotonic() - started) * 1000),
                  "prompt_tokens": usage.get("prompt_tokens"),
                  "completion_tokens": usage.get("completion_tokens")}


def analyze_image(
    db: Session,
    user: m.User,
    image_b64: str,
    mime_type: str = "image/png",
    prompt: str | None = None,
    detail: str = "auto",
) -> dict:
    """Analyze one image. Real when a vision provider is configured;
    an honest ``analyzed: false`` stub otherwise. Never fakes an analysis."""
    mime_type = (mime_type or "image/png").lower()
    if mime_type not in ALLOWED_MIME:
        raise ValueError(f"mime_type must be one of {sorted(ALLOWED_MIME)}")
    try:
        raw = base64.b64decode(image_b64, validate=True)
    except Exception:
        raise ValueError("image_b64 is not valid base64")
    if not raw:
        raise ValueError("Empty image upload")
    if len(raw) > MAX_IMAGE_BYTES:
        raise ValueError("Image upload is limited to 10 MB")

    status = vision_status()
    if not status["vision_connected"]:
        return {
            "analyzed": False, "stub": True, "provider": None, "model": None,
            "description": None, "objects": [], "style": None, "colors": [],
            "character_ideas": [], "story_ideas": [], "raw_text": None,
            "detail": status["detail"],
        }

    ask = (prompt or "").strip() or ANALYSIS_PROMPT
    if prompt and prompt.strip():
        ask = f"{ANALYSIS_PROMPT}\n\nExtra focus requested by the user: {prompt.strip()}"
    errors: list[str] = []
    text = ""
    meta: dict = {}
    # Gemini first (free tier), then OpenAI-compatible vision.
    for attempt in (_gemini_analyze, _openai_analyze):
        name = "gemini" if attempt is _gemini_analyze else "openai"
        configured = bool(settings.GEMINI_API_KEY) if name == "gemini" else bool(settings.OPENAI_API_KEY)
        if not configured:
            continue
        try:
            text, meta = attempt(image_b64, mime_type, ask)
            break
        except Exception as exc:  # noqa: BLE001 - try the next provider
            errors.append(f"{name}: {exc}")
    if not text:
        return {
            "analyzed": False, "stub": True, "provider": None, "model": None,
            "description": None, "objects": [], "style": None, "colors": [],
            "character_ideas": [], "story_ideas": [], "raw_text": None,
            "detail": "Vision providers are configured but the analysis failed: "
                      + "; ".join(errors) + ". No analysis was faked.",
        }

    parsed = _parse_analysis(text)
    # Cost ledger: a real analysis writes its cost (0 for the Gemini
    # free tier, estimated for paid OpenAI) — never silently absent.
    # Best-effort: a ledger failure must not fail the analysis itself.
    cost_cents: int | None = None
    try:
        cost_cents = record_vision_cost(
            db, user, meta.get("provider") or "unknown", meta.get("model") or "unknown",
            prompt_tokens=meta.get("prompt_tokens"),
            completion_tokens=meta.get("completion_tokens"))
    except Exception:  # noqa: BLE001 - ledger is a bonus, not the result
        pass
    result = {
        "analyzed": True, "stub": False,
        "provider": meta.get("provider"), "model": meta.get("model"),
        "latency_ms": meta.get("latency_ms"),
        "usage": {"prompt_tokens": meta.get("prompt_tokens"),
                  "completion_tokens": meta.get("completion_tokens")},
        "cost_cents": cost_cents,
        "cost_recorded": cost_cents is not None,
        "description": parsed["description"],
        "objects": parsed["objects"],
        "style": parsed["style"],
        "colors": parsed["colors"],
        "character_ideas": parsed["character_ideas"],
        "story_ideas": parsed["story_ideas"],
        "raw_text": text,
        "detail": f"Real analysis via {meta.get('provider')}:{meta.get('model')}.",
    }

    # Remember the analysis in the user's own RAG memory so the wizard can
    # ground later answers on it. Best-effort: a RAG failure must not fail
    # the analysis itself.
    try:
        from . import rag as _rag

        memory_text = (
            f"Image analysis ({mime_type}): {parsed['description']} "
            f"Objects: {', '.join(parsed['objects'])}. "
            f"Style: {parsed['style']}. Colors: {', '.join(parsed['colors'])}. "
            f"Character ideas: {' '.join(parsed['character_ideas'])} "
            f"Story ideas: {' '.join(parsed['story_ideas'])}"
        )
        _rag.ingest_text(db, user, memory_text, source="vision",
                         title=f"Vision analysis ({meta.get('provider')})")
    except Exception:  # noqa: BLE001 - memory is a bonus, not the result
        pass
    return result
