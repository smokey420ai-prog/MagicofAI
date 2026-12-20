"""Brain upgrades Dec 19, 2026: free models, eval suite, new free keys."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "packages", "db"))

from core import free_models, gateway, providers  # noqa: E402
from core.eval_suite import run_eval_suite  # noqa: E402
from core.key_registry import REGISTRY, credential_env_vars  # noqa: E402
from core.keyforge import CATALOG  # noqa: E402


def test_free_catalog_all_free_quality_ranked():
    cat = free_models.catalog()
    assert cat["count"] >= 60
    assert cat["paid_models_included"] == 0
    assert all(0 < m["quality"] <= 1 for m in cat["models"])
    names = {m["model"] for m in cat["models"]}
    for newest in ("gemini-3.8-flash", "google/lyria-4", "kilo-auto/free",
                   "glm-4.7-flash", "@cf/qwen/qwen3.8-27b",
                   "@cf/black-forest-labs/flux-2-klein-9b"):
        assert newest in names, newest


def test_gateway_routes_new_free_providers():
    assert "kilo" in providers.ADAPTERS and "zai" in providers.ADAPTERS
    assert providers.get_adapter("kilo").paid_only is False
    assert providers.get_adapter("zai").paid_only is False
    assert "kilo" in gateway.FREE_TEXT_PROVIDERS
    assert "zai" in gateway.FREE_TEXT_PROVIDERS
    assert gateway.QUALITY[("zai", "glm-4.7-flash")] > 0.7


def test_eval_suite_green():
    result = run_eval_suite()
    assert result["ok"], result["checks"]


def test_new_free_keys_in_keyforge_and_registry():
    catalog = {c["provider"] for c in CATALOG}
    for provider in ("kilo", "zai", "speechify", "rime", "ocr_space",
                     "brightdata", "pixabay", "geoapify", "sightengine"):
        assert provider in catalog, provider
        assert provider in REGISTRY, provider
    covered = set(credential_env_vars())
    for var in ("KILO_API_KEY", "ZAI_API_KEY", "SPEECHIFY_API_KEY",
                "OCR_SPACE_API_KEY", "PIXABAY_API_KEY"):
        assert var in covered, var
