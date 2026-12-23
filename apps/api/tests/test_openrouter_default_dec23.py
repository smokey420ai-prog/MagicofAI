"""Dec 23, 2026: OpenRouter default switched to openrouter/free.

The z-ai/glm-5.3:free default returned 429 "Provider returned error"
in the Dec 23 provider health check while the openrouter/free auto
router answered 200 at cost 0; James approved switching the default.
GLM stays available as a fallback model everywhere.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "packages", "db"))

from core import assistant_brain, free_models, gateway, providers  # noqa: E402


def test_openrouter_default_is_free_router_everywhere():
    assert providers.OpenRouterAdapter().default_models["text"] == "openrouter/free"
    assert free_models.REASONING_MODELS["openrouter"] == "openrouter/free"
    assert assistant_brain.FAST_MODELS["openrouter"] == "openrouter/free"
    assert gateway._real_model_for("openrouter", "draft", "reasoning") == "openrouter/free"
    assert gateway.QUALITY[("openrouter", "openrouter/free")] > 0


def test_glm_kept_as_fallback():
    names = {(m["provider"], m["model"]) for m in free_models.FREE_MODELS}
    assert ("openrouter", "z-ai/glm-5.3:free") in names
    assert ("openrouter", "openrouter/free") in names
    assert gateway.QUALITY[("openrouter", "z-ai/glm-5.3:free")] > 0
    # Gateway alternates for the router default still offer GLM.
    alts = free_models.alternates("openrouter", "openrouter/free", limit=4)
    assert "z-ai/glm-5.3:free" in alts
    # Catalog notes tell the truth about which is default vs fallback.
    notes = {m["model"]: m["note"] for m in free_models.FREE_MODELS
             if m["provider"] == "openrouter"}
    assert "default" in notes["openrouter/free"]
    assert "fallback" in notes["z-ai/glm-5.3:free"]
