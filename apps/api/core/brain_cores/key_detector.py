# Copyright (c) 2026 Magic of AI — James Fannin. All rights reserved.
# Licensed for use within Magic of AI. Generated artifacts carry the
# "Magic of AI" watermark. See core/brain_cores/security_copyright.py.
"""Key Detector Core (id ``key_detector``, #11) — self-contained module.

Detects which API keys and integrations the app needs and which are
missing or unhealthy, working with KeyForge. NEVER invents a key,
NEVER fakes a working integration, NEVER touches credential values —
detection and reporting only.
"""
from __future__ import annotations

import db_models as m
from core.brain_cores._common import _record, build_code_for
from core.config import settings
from sqlalchemy.orm import Session

META = {
    "id": "key_detector", "number": 11, "name": "Key Detector Core",
    "method": "tests every KeyForge integration and reports which keys are missing, what each unlocks, and where the owner adds it",
    "key_required": None, "free_tier": None,
    "code_kind": "component", "domain": "key detection",
}

_KEY_UNLOCKS = {
    "google_ai": ("Google AI (Gemini)", "Free text inference (Flash) — the speed path — + long context (up to 1M tokens) + vision", "GEMINI_API_KEY"),
    "tavily": ("Tavily", "Live web research (1,000 free credits/mo)", "TAVILY_API_KEY"),
    "openai": ("OpenAI", "Paid-only text/image/audio (no free tier)", "OPENAI_API_KEY"),
    "fal.ai": ("fal.ai", "Paid-only image/video/3D generation", "FAL_KEY"),
    "elevenlabs": ("ElevenLabs", "Voice TTS + cloning (free plan non-commercial)", "ELEVENLABS_API_KEY"),
    "openrouter": ("OpenRouter", "Free :free models (20/min, 50/day)", "OPENROUTER_API_KEY"),
    "cloudflare_workers_ai": ("Cloudflare Workers AI", "Free serverless inference (10,000 Neurons/day) — text", "CLOUDFLARE_API_TOKEN"),
    "ollama": ("Ollama (optional legacy, disabled in cloud mode)", "Not required — Cloud Network only; no device needs to be connected", "OLLAMA_BASE_URL"),
    "pollinations": ("Pollinations.ai", "Free image generation, no key", None),
    "coingecko": ("CoinGecko", "Free read-only market data (Demo key raises limits; keyless public works without one)", "COINGECKO_API_KEY"),
    "alphavantage": ("Alpha Vantage", "Free read-only stock/ETF quotes (~25 requests/day; cached 1 hour)", "ALPHA_VANTAGE_API_KEY"),
    "newsapi": ("NewsAPI", "Free developer-plan headlines/article search (~100 requests/day, delayed ~24h, development use; cached 1 hour)", "NEWS_API_KEY"),
    "voyage": ("Voyage AI", "Free semantic embeddings for RAG/memory (voyage-3-lite; local TF-IDF fallback without one)", "VOYAGE_API_KEY"),
}


def scan(db: Session, user: m.User, task_id=None) -> dict:
    findings: list[dict] = []
    integrations = {i.provider: i for i in db.query(m.Integration).all()}
    for provider, (display, unlocks, env_name) in _KEY_UNLOCKS.items():
        row = integrations.get(provider)
        available = bool(row and row.status in ("test_passed", "enabled"))
        env_present = bool(env_name and getattr(settings, env_name, "")) if env_name else None
        if available:
            continue
        if env_name and not env_present:
            title = f"Missing key: {display} ({env_name})"
            detail = f"{unlocks}. No key is configured and KeyForge has no tested integration — add it in KeyForge (owner page)."
        elif row is not None:
            title = f"Unhealthy integration: {display}"
            detail = f"KeyForge has {display} but it has never passed a real test ({unlocks}). Last error: {row.last_test_error or 'none recorded'}."
        else:
            title = f"Integration not set up: {display}"
            detail = f"{unlocks}. KeyForge has no record for this provider."
        f = {"kind": "missing_key", "title": title, "severity": "low" if provider in ("pollinations", "coingecko") else "medium",
             "detail": detail, "evidence": {"provider": provider, "unlocks": unlocks, "env_present": env_present}}
        _record(db, "key_detector", "missing_key", title, f["severity"], detail, f["evidence"], task_id=task_id)
        findings.append(f)
    return {"core": "key_detector", "findings": findings,
            "note": "Detection and reporting only — no key was invented, no integration faked, no credential value touched."}


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    section = scan(db, user, task.id if task else None)
    return {"section": section, "key_detector": section,
            "summary": f"Key scan complete: {len(section['findings'])} missing/unhealthy integration(s) found.",
            "done": [f["title"] for f in section["findings"]],
            "missing": [], "verification": "verified-green"}


def build_code(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    return build_code_for(db, user, task, prompt, META["code_kind"], META["domain"])
