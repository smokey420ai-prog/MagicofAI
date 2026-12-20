"""All-free-LLM round Dec 20, 2026: catalog, adapters, alternates."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "packages", "db"))

from core import free_models, gateway, providers  # noqa: E402
from core.key_registry import REGISTRY, credential_env_vars  # noqa: E402
from core.keyforge import CATALOG  # noqa: E402


def test_catalog_exhaustive_enriched_no_paid():
    cat = free_models.catalog()
    assert cat["count"] >= 100, cat["count"]
    assert cat["paid_models_included"] == 0
    for prov in ("gemini", "openrouter", "cloudflare_workers_ai", "cohere",
                 "kilo", "zai", "gonka", "llm7", "requesty", "agnes",
                 "pollinations", "siliconflow", "ovh"):
        assert cat["by_provider"].get(prov, 0) >= 1, prov
    for m in cat["models"]:
        assert m["free_limits"] and m["access"] and m["strengths"], m
        assert "verified_responding" in m
    names = {(m["provider"], m["model"]) for m in cat["models"]}
    assert len(names) == cat["count"]  # deduped
    for newest in (("gemini", "gemini-helium"), ("gemini", "gemma-4-31b-it"),
                   ("cohere", "north-mini-code-1.0"),
                   ("requesty", "nvidia/nemotron-3-ultra-550b-a55b"),
                   ("llm7", "gemma4:31b"), ("gonka", "zai-org/GLM-5.3-Flash")):
        assert newest in names, newest
    # Owner-excluded / paid never cataloged as free routes
    assert not any(p in ("groq", "sambanova", "openai") for p, _ in names)


def test_new_adapters_free_and_registered():
    for name in ("gonka", "llm7", "requesty"):
        adapter = providers.get_adapter(name)
        assert adapter.paid_only is False
        assert name in gateway.FREE_TEXT_PROVIDERS
        assert name in REGISTRY
    catalog = {c["provider"] for c in CATALOG}
    assert {"llm7", "requesty", "gonka"} <= catalog
    covered = set(credential_env_vars())
    assert {"LLM7_API_KEY", "REQUESTY_API_KEY", "GONKA_BROKER_API_KEY"} <= covered
    # Spend-safe defaults: only catalog free models
    names = {(m["provider"], m["model"]) for m in free_models.FREE_MODELS}
    for name in ("gonka", "llm7", "requesty", "kilo", "zai", "agnes"):
        model = providers.get_adapter(name).default_models["text"]
        assert (name, model) in names, (name, model)


def test_alternates_quality_ranked():
    alts = free_models.alternates("openrouter", "z-ai/glm-5.3:free", "code")
    assert alts and "flint" in alts[0]
    assert free_models.alternates("gemini", "gemini-helium")[0] == "gemini-4-hydrogen"
