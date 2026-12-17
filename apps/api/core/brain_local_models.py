"""Local Models Core (id ``local_models``, #24) — Ollama, free and private.

Built on local open models via Ollama, reached ONLY through the
motherboard's provider registry — the core never imports a provider
adapter directly (one brain, one registry). Free, no key, no rate
limits, private. OpenAI-compatible API at localhost:11434.

Works when the user's Ollama server is running; says so clearly when it
is not. ``is_configured`` is only true when ``OLLAMA_BASE_URL`` is
explicitly set in the environment (the default localhost URL must NOT
opt the core in by itself, or every fresh install would try a server
that isn't running). Hardware-bound: speed and available models depend
on the user's machine.
"""
from __future__ import annotations

import db_models as m
from core import motherboard
from sqlalchemy.orm import Session


def run(db: Session, user: m.User, task: m.BrainTask | None, prompt: str) -> dict:
    # Ollama is reached ONLY through the motherboard (one brain, one
    # provider registry) — no direct adapter import in this core module.
    enabled = motherboard.provider_configured(db, "ollama")
    if not enabled:
        return {
            "local_models": {"status": "not_running", "ollama_status": "not_running",
                             "model": None, "key_present": True, "key_required": None,
                             "note": "Ollama is free and needs no key — but it is not enabled here. Set OLLAMA_BASE_URL in the environment and start the Ollama server (ollama serve) to enable local models.",
                             "next_step": "Set OLLAMA_BASE_URL and run `ollama serve`, then pull a model (`ollama pull llama3.1`)."},
            "summary": "Local models not enabled: no Ollama server is configured.",
            "done": [], "missing": ["Ollama server (free, local) — set OLLAMA_BASE_URL and start it."],
            "verification": "needs_setup",
        }
    ok, detail = motherboard.provider_probe("ollama")
    if not ok:
        return {
            "local_models": {"status": "not_running", "ollama_status": "not_running",
                             "model": None, "key_present": True, "key_required": None,
                             "error": detail,
                             "next_step": "Start the Ollama server (`ollama serve`) — it is not reachable right now."},
            "summary": f"Ollama server is not running: {detail}",
            "done": [], "missing": [f"Ollama server not reachable: {detail}"],
            "verification": "needs_setup",
        }
    try:
        result = motherboard.generate_text("ollama", prompt)
    except Exception as exc:  # noqa: BLE001
        return {
            "local_models": {"status": "degraded", "ollama_status": "running", "model": None,
                             "key_present": True, "key_required": None, "error": str(exc)},
            "summary": f"Ollama call failed: {exc}",
            "done": [], "missing": [f"Ollama request failed: {exc}"],
            "verification": "failed-with-details",
        }
    return {
        "local_models": {"status": "available", "ollama_status": "running", "model": result.model,
                         "key_present": True, "key_required": None,
                         "latency_ms": result.latency_ms, "output": (result.text or "")[:4000],
                         "probe": detail,
                         "note": "Free local inference — no key, no rate limits, private (runs on the user's machine)."},
        "summary": f"Ollama local model {result.model} answered in {result.latency_ms}ms.",
        "done": ["Local Ollama model answered with a real local call."],
        "missing": [],
        "verification": "verified-green",
    }
