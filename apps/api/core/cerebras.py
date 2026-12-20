"""Cerebras — Dec 20, 2026, James request. Adapter via free_lanes
cerebras (OpenAI-compatible https://api.cerebras.ai/v1), key-pending.
HONEST: free tier requires a payment card on file at signup — James's
decision only; no signup/spending done. Only free-tier models
defaulted; verify model ids at signup. Slot CEREBRAS_API_KEY in
Vercel env, never chat. Speed routing: brain_speed + Gody fast chain
(only when key configured)."""
from __future__ import annotations
import os
MODELS = [("gpt-oss-120b", "free-tier reasoning, very fast"),
          ("llama-3.3-70b", "free-tier fast"),
          ("qwen-3-32b", "free-tier Qwen fast")]
def catalog() -> dict:
    return {"family": "Cerebras", "base_url": "https://api.cerebras.ai/v1",
            "slots": ["CEREBRAS_API_KEY"],
            "configured": bool(os.getenv("CEREBRAS_API_KEY")),
            "free_terms": "Free tier with daily token caps — BUT payment card required on file at signup (James decision)",
            "models": [{"id": m, "note": n} for m, n in MODELS],
            "routing": "Speed Core + Gody fast chain when key configured",
            "honest": "No signup or spending done; card-required signup is James-only."}
