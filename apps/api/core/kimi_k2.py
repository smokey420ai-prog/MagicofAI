"""Kimi K2 (Moonshot AI) — Dec 20, 2026, James request.

Honest free status, checked live Dec 20, 2026:
- Moonshot direct API: NO free tier/trial; minimum $1 recharge before
  calls work. Adapter slot MOONSHOT_API_KEY exists (config/KeyForge)
  but is NEVER routed while no-spending stands. James decision only.
- OpenRouter: live catalog checked — all Kimi rows paid
  (kimi-k2.5/k2.6/k2.7-code/k3...), old kimi-k2:free is GONE.
  Drift check re-detects a future :free Kimi automatically.
- Cloudflare Workers AI Kimi: paid-access only. SiliconFlow lists
  moonshotai/Kimi-K2.5/K2.6/K2.7-Code but intl is $1 starter credit,
  not free — catalogued, never defaulted.
- Free Kimi-family routes ALREADY in routing: GrexLabs keyless
  moonshotai/kimi-k4:free (fallback), AIHubMix coding-kimi-k3-free
  (key-pending, 5 RPM). K2 weights are open (Modified MIT) but
  self-hosting needs hardware — cloud-only rule, catalog only.
"""
from __future__ import annotations
import os

K2_MODELS = [
    ("kimi-k2.7-code", "Moonshot direct, paid, retiring late Dec 2026"),
    ("kimi-k2.6", "Moonshot direct, paid, retiring late Dec 2026"),
    ("kimi-k2.5", "Moonshot direct, paid"),
    ("moonshotai/kimi-k2.7-code", "OpenRouter/SiliconFlow, paid"),
    ("moonshotai/kimi-k2.6", "OpenRouter/SiliconFlow, paid"),
    ("moonshotai/kimi-k2.5", "OpenRouter/SiliconFlow, paid"),
]
FREE_ROUTES = [
    {"provider": "grexlabs", "model": "moonshotai/kimi-k4:free",
     "role": "keyless Kimi fallback in routing", "access": "keyless_opt_in"},
    {"provider": "aihubmix", "model": "coding-kimi-k3-free",
     "role": "free coding Kimi, 5 RPM", "access": "key_pending"},
]

def catalog() -> dict:
    return {
        "family": "Kimi K2 (Moonshot AI)",
        "moonshot": {"base_url": "https://api.moonshot.ai/v1",
                     "slots": ["MOONSHOT_API_KEY"],
                     "configured": bool(os.getenv("MOONSHOT_API_KEY")),
                     "free_terms": "No free tier — $1 minimum recharge; spend-guarded, never routed without James approving spending",
                     "models": [{"id": m, "note": n} for m, n in K2_MODELS]},
        "openrouter": {"free_models_live_checked_2026_12_20": [],
                       "note": "All Kimi rows paid Dec 20, 2026; kimi-k2:free gone. Drift check watches for a return."},
        "free_routes": FREE_ROUTES,
        "honest": "K2 itself has no free hosted route today. Free Kimi K3/K4 routes above are in the app; K2 turns on only if a :free route returns or James approves the $1 Moonshot recharge.",
    }
