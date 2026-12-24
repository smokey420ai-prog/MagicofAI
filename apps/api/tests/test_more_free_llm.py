"""More-free-LLM addendum Dec 20, 2026: GrexLabs keyless + 29 lanes."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "packages", "db"))

from core import free_models, gateway, providers  # noqa: E402
from core.free_lanes import LANES, SLOTS  # noqa: E402
from core.key_health import BRAIN_KEYS  # noqa: E402
from core.key_registry import REGISTRY, credential_env_vars  # noqa: E402
from core.keyforge import CATALOG, _TESTERS  # noqa: E402


def test_lanes_cataloged_registered_spend_safe():
    cat = free_models.catalog()
    assert cat["count"] >= 220 and cat["paid_models_included"] == 0
    names = {(m["provider"], m["model"]) for m in free_models.FREE_MODELS}
    assert len(names) == cat["count"]
    catalog_providers = {c["provider"] for c in CATALOG}
    covered = set(credential_env_vars())
    for name, _d, _b, env, _a, _lim, _q, models, _url, _c in LANES:
        assert cat["by_provider"].get(name, 0) == len(models), name
        adapter = providers.get_adapter(name)
        assert adapter.paid_only is False
        # v35 supersedes: trial/ad/research/unverifiable lanes are
        # cataloged spend-safe but NEVER auto-routed.
        from core import keyless_ai as _kl
        if _kl.auto_routable(name):
            assert name in gateway.FREE_TEXT_PROVIDERS, name
        else:
            assert name not in gateway.FREE_TEXT_PROVIDERS, name
        assert name in REGISTRY and name in BRAIN_KEYS
        assert name in catalog_providers
        assert env in covered
        # Spend-safe: default + alternates are catalog free models only
        assert (name, adapter.default_models["text"]) in names
        for alt in free_models.alternates(name, adapter.default_models["text"]):
            assert (name, alt) in names
        if name != "grexlabs":
            assert name in _TESTERS  # health tester wired
    # Owner-excluded never routed/cataloged
    assert not any(p in ("groq", "sambanova") for p, _ in names)
    assert "nvidia-nim" not in gateway.FREE_TEXT_PROVIDERS


def test_grexlabs_keyless_opt_in(monkeypatch):
    monkeypatch.delenv("GREXLABS_FREE_ENABLED", raising=False)
    adapter = providers.get_adapter("grexlabs")
    assert adapter.default_models["text"] == "auto:free"
    assert adapter.is_configured() is False  # opt-in, tests deterministic
    monkeypatch.setenv("GREXLABS_FREE_ENABLED", "true")
    assert providers.get_adapter("grexlabs").is_configured() is True
    grex = [m for m in free_models.FREE_MODELS if m["provider"] == "grexlabs"]
    assert len(grex) == 30  # live zero-price list Dec 20, 2026
    assert all(m["verified_responding"] if "verified_responding" in m else True
               for m in free_models.catalog()["models"]
               if m["provider"] == "grexlabs")


def test_slots_not_routed():
    for name, _d, env, _terms, _url in SLOTS:
        assert name not in providers.ADAPTERS, name
        assert name not in gateway.FREE_TEXT_PROVIDERS, name
        assert name in REGISTRY and env in set(credential_env_vars())
    # Mistral/Ollama Cloud free API ended — never cataloged as free
    assert not any(m["provider"] in ("mistral", "ollama_cloud", "upstage",
                                     "vertex_express")
                   for m in free_models.FREE_MODELS)


def test_trial_lanes_labeled_fallback():
    for name in ("scaleway", "inception", "qwen_dashscope", "fireworks",
                 "baseten", "friendli", "vercel_ai_gateway"):
        meta = free_models.PROVIDER_META[name]
        assert "TRIAL" in meta["free_limits"] or "$5" in meta["free_limits"]
        assert providers.get_adapter(name).free_tier
