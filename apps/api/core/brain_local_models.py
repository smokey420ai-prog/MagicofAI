"""Cloud Models Core (id ``local_models``, #24) — cloud network only.

Owner direction Dec 19, 2026: "make it all cloud Network so no device
needs to be connected to my app." This core (id kept for compatibility)
no longer uses a local Ollama server or any connected device. It runs
open/cloud models through the motherboard's cloud providers
(OpenRouter free, Cloudflare Workers AI, Gemini, Cohere, Pollinations),
reached ONLY through the motherboard registry.
"""
from __future__ import annotations

import db_models as m
from core import motherboard
from sqlalchemy.orm import Session

#: Cloud providers tried in order. No local/device provider is listed.
CLOUD_PROVIDERS = ("openrouter", "cloudflare_workers_ai", "gemini")


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    errors: list[str] = []
    for provider in CLOUD_PROVIDERS:
        if not motherboard.provider_configured(db, provider):
            continue
        try:
            result = motherboard.generate_text(provider, prompt)
        except Exception as exc:  # noqa: BLE001 - try next cloud provider
            errors.append(f"{provider}: {exc}")
            continue
        return {
            "local_models": {"status": "available", "cloud_status": "available",
                             "provider": provider, "model": result.model,
                             "key_present": True, "key_required": None,
                             "latency_ms": result.latency_ms,
                             "output": (result.text or "")[:4000],
                             "note": "Cloud Network model — runs in the cloud, no device connected."},
            "summary": f"Cloud model {result.model} via {provider} answered in {result.latency_ms}ms.",
            "done": ["Cloud model answered with a real cloud call; no device was connected."],
            "missing": [], "verification": "verified-green",
        }
    return {
        "local_models": {"status": "not_configured", "cloud_status": "not_configured",
                         "model": None, "key_present": False, "key_required": None,
                         "note": "No cloud model provider is configured yet. Connect a free cloud key (OpenRouter, Cloudflare, or Gemini) — no device or local server is ever needed.",
                         "errors": errors},
        "summary": "Cloud models not configured: no cloud provider key is connected.",
        "done": [], "missing": ["A free cloud provider key (OpenRouter / Cloudflare / Gemini)."],
        "verification": "needs_setup",
    }
