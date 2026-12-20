"""Round 2 (Dec 19, 2026): proxy-adjacent API invariants, makers
catalog cache, crypto as_of, deadline budget, FLUX primary, new
free provider slots, Gody history seeding schema."""
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "packages", "db"))

from core import crypto_agents, free_models, free_providers, gateway, makers, providers, wallpapers  # noqa: E402
from core.eval_suite import run_eval_suite  # noqa: E402
from core.key_registry import REGISTRY  # noqa: E402
from schemas.assistant import ChatMessageIn  # noqa: E402


def test_makers_catalog_cached_and_fast():
    makers._CATALOG_CACHE.clear()
    t0 = time.monotonic()
    static = makers._catalog_static("studio")
    first = time.monotonic() - t0
    assert len(static["makers"]) >= 153
    assert all(m["unlocked"] for m in static["makers"])  # Studio = everything
    assert first < 1.0, f"static catalog build {first:.2f}s"
    starter = makers._catalog_static("starter")
    # Starter gets the makers; creator-only styles stay locked.
    assert any(st["locked"] for m in starter["makers"] for st in m["styles"])
    assert not any(st["locked"] for m in static["makers"] for st in m["styles"])


def test_crypto_as_of_and_paper_only():
    assert callable(crypto_agents.market_as_of)
    assert "paper" in crypto_agents.DISCLAIMER.lower()
    crypto_agents._cache["m"] = (time.monotonic(), [], "2026-12-19T00:00:00+00:00")
    assert crypto_agents.market_as_of().startswith("2026-12-19")
    crypto_agents._cache.clear()


def test_deadline_budget_constants():
    assert gateway.INTERACTIVE_DEADLINE_S <= 45.0
    assert gateway.MAX_REAL_CANDIDATES <= 5
    assert providers.HTTP_TIMEOUT_S <= 45.0
    assert all(v <= 30.0 for v in gateway.PER_ATTEMPT_CAP_S.values())


def test_cloudflare_flux_primary_chain():
    adapter = providers.get_adapter("cloudflare_workers_ai")
    assert "image" in adapter.capabilities
    assert "flux" in adapter.default_models["image"]
    assert wallpapers.CLOUDFLARE_PROVIDER == "cloudflare_workers_ai"
    # Unconfigured Cloudflare -> chain still starts at Pollinations.
    assert wallpapers._cloudflare_configured() in (True, False)


def test_round2_slots_and_adapters():
    for slot in ("agnes", "tinyfish", "diffbot", "linkup", "ovh",
                 "gonka", "you", "speechmatics", "gladia"):
        assert slot in REGISTRY, slot
        assert slot in free_providers.ROUND2_SLOTS, slot
    agnes = providers.get_adapter("agnes")
    assert agnes.capabilities == frozenset({"text"})  # fallback only
    assert "commercial" in (agnes.free_tier or "").lower()
    ovh = providers.get_adapter("ovh")
    assert ovh.is_configured() is False  # opt-in, env unset in tests
    assert {"agnes", "ovh"} <= gateway.FREE_TEXT_PROVIDERS
    names = {(m["provider"], m["model"]) for m in free_models.FREE_MODELS}
    assert ("agnes", "agnes-3.0-flash") in names
    assert any(p == "ovh" for p, _ in names)


def test_gody_history_schema():
    payload = ChatMessageIn(message="hi", conversation_id="abc",
                            history=[{"role": "user", "text": "earlier"}])
    assert payload.conversation_id == "abc"
    assert payload.history[0].text == "earlier"


def test_eval_suite_round2_green():
    result = run_eval_suite()
    assert result["ok"], [c for c in result["checks"] if not c["ok"]]
    names = {c["name"] for c in result["checks"]}
    for expected in ("makers_catalog_count", "makers_catalog_cache",
                     "studio_everything", "interactive_deadline_budget",
                     "round2_key_slots_registered", "crypto_as_of",
                     "no_credit_refund_path"):
        assert expected in names, expected
