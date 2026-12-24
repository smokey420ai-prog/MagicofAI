"""v35 Keyless Free AI Everywhere locks (Dec 24, 2026).

James: other AI besides Google, free AI all over the internet,
NO new keys he has to put in; keyless AI tools/apps may fully
power app/features/skills/reliability/look/function.
"""
import os
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB = ROOT / "apps" / "web"
API = ROOT / "apps" / "api"
sys.path.insert(0, str(API))


def read(p: pathlib.Path) -> str:
    return p.read_text(encoding="utf-8", errors="ignore")


def test_matrix_zero_new_keys_and_classes():
    from core import keyless_ai as kl
    summary = kl.matrix_summary()
    assert summary["new_keys_for_james"] == 0
    assert summary["keyless_new"] >= 8
    assert summary["existing_key"] >= 4
    assert summary["rejected_key_required"] >= 6
    for row in kl.MATRIX:
        if row["class"] == "keyless_new":
            assert row["james_action"] == "none", row
        if row["class"] == "rejected_key_required":
            assert row["routing"] in ("never_auto", "catalog_only"), row
    # Capability coverage spans every surface family.
    for surface in ("planets_detail_story_quests_citizens",
                    "theater_originals_catalog",
                    "studios_tools_makers_skills", "search_oracle",
                    "gody_sovereign_agents", "home_ship_avatar_companion",
                    "marketplace_support_moderation", "voice_summon_speech"):
        assert surface in kl.CAPABILITY_COVERAGE, surface
        assert kl.CAPABILITY_COVERAGE[surface]["keyless"], surface


def test_never_auto_route_trial_card_topup_ad_research():
    from core import keyless_ai as kl
    for lane in ("cerebras", "aihubmix", "soniox", "cohere", "agnes",
                 "kado", "freeinference", "grexlabs", "llm7",
                 "scaleway", "inception", "qwen_dashscope", "fireworks",
                 "baseten", "friendli", "vercel_ai_gateway",
                 "nvidia-nim", "huggingface"):
        assert not kl.auto_routable(lane), lane
    for lane in ("kilo", "pollinations", "cloudflare_workers_ai",
                 "openrouter", "gemini"):
        assert kl.auto_routable(lane), lane


def test_non_google_first_gemini_last():
    from core import keyless_ai as kl
    assert kl.lane_tier("cloudflare_workers_ai") < kl.lane_tier("openrouter")
    assert kl.lane_tier("openrouter") < kl.lane_tier("kilo")
    assert kl.lane_tier("kilo") < kl.lane_tier("pollinations")
    assert kl.lane_tier("pollinations") < kl.lane_tier("gemini")
    assert not kl.upstream_allowed("google/gemma-4-31b-it:free")
    assert not kl.upstream_allowed("nvidia/nemotron-3.5-lightning:free")
    assert kl.upstream_allowed("z-ai/glm-5.3-flash:free")
    brain = read(API / "core" / "assistant_brain.py")
    assert 'FAST_PROVIDERS: tuple[str, ...] = ("cloudflare_workers_ai", "openrouter", "kilo", "pollinations", "gemini")' in brain


def test_keyless_lanes_configured_with_no_env(monkeypatch):
    for var in ("KILO_FREE_ENABLED", "POLLINATIONS_TEXT_ENABLED",
                "KILO_API_KEY"):
        monkeypatch.delenv(var, raising=False)
    from core import providers
    assert providers.KiloAdapter().is_configured() is True
    assert providers.PollinationsTextAdapter().is_configured() is True
    # Anonymous Kilo sends NO Authorization header (gateway 401s keys).
    assert providers.KiloAdapter()._headers() == {}
    # Off switch still works (operator control, not a James paste ask).
    monkeypatch.setenv("KILO_FREE_ENABLED", "false")
    assert providers.KiloAdapter().is_configured() is False
    monkeypatch.setenv("POLLINATIONS_TEXT_ENABLED", "false")
    assert providers.PollinationsTextAdapter().is_configured() is False


def test_keyless_model_guards_refuse_paid_or_blocked():
    from core import providers
    import pytest
    with pytest.raises(providers.ProviderError):
        providers.KiloAdapter().generate_text("hi", model="openai/gpt-5")
    with pytest.raises(providers.ProviderError):
        providers.KiloAdapter().generate_text(
            "hi", model="google/gemma-4-31b-it:free")
    with pytest.raises(providers.ProviderError):
        providers.PollinationsTextAdapter().generate_text(
            "hi", model="some-key-required-model")


def test_circuit_breaker_opens_and_recovers():
    from core import keyless_ai as kl
    kl._CIRCUIT.clear()
    for _ in range(kl.FAILURE_THRESHOLD):
        kl.record_lane_result("kilo", False, now=1000.0)
    assert kl.circuit_open("kilo", now=1001.0)
    assert not kl.circuit_open("kilo", now=1000.0 + kl.COOLDOWN_S + 1)
    kl.record_lane_result("kilo", True)
    assert not kl.circuit_open("kilo", now=1001.0)
    kl._CIRCUIT.clear()


def test_gateway_excludes_never_auto_and_orders_by_tier():
    gw = read(API / "core" / "gateway.py")
    assert "NEVER_AUTO_ROUTE" in gw
    assert "_keyless.lane_tier(c[\"provider\"])" in gw
    assert "circuit_open" in gw
    # Gemini quality can no longer win ordering alone.
    assert 'real.sort(key=lambda c: (c["cooldown"], -c["quality"]' not in gw


def test_search_keyless_floor_and_demotions():
    research = read(API / "core" / "brain_research.py")
    assert "hackernews_search" in research
    assert "duckduckgo_search" not in research
    engine = read(API / "core" / "search_engine.py")
    assert "license_hold" in engine and "duckduckgo" in engine
    assert "GOOGLE results — demoted last" in engine
    assert "NON-COMMERCIAL free tier — demoted last" in engine
    # Brave tried before Serper in mode rows.
    assert engine.index("brave_mode_search") < engine.index("serper_mode_search")


def test_provider_health_rejected_off_checklist():
    health = read(WEB / "lib" / "providerHealth.ts")
    for lane in ("cerebras", "aihubmix", "soniox"):
        block = health.split(f'id: "{lane}"')[1].split("},")[0]
        assert 'status: "rejected"' in block, lane
        assert "envName" not in block, lane  # off James's paste checklist
    for lane in ("kilo-keyless", "pollinations-text", "browser-cpu-ai"):
        assert f'id: "{lane}"' in health, lane
    assert "last fallback only" in health
    assert "ZERO keys" in health or "zero new keys" in health.lower()


def test_planet_keyless_panel_and_receipt():
    panel = read(WEB / "components" / "KeylessAiPanel.tsx")
    assert "keyless-planet-ai" in panel
    assert "1 credit" in panel and "owner free" in panel
    assert "Read aloud" in panel and "free accessibility" in panel
    plus = read(WEB / "components" / "PlanetDetailPlusPanel.tsx")
    assert "KeylessAiPanel" in plus  # every planet detail page
    tools = read(API / "routers" / "tools.py")
    assert '"keyless-planet-ai"' in tools
    lib = read(WEB / "lib" / "keylessAi.ts")
    for fn in ("summarizeExtractive", "keywords", "moodOf", "readability",
               "hashEmbedding", "semanticRank", "languageGuess",
               "moderationFlags", "speakOnDevice"):
        assert fn in lib, fn


def test_manual_and_version_markers():
    manual = read(WEB / "lib" / "manual.ts")
    assert "Keyless free AI everywhere — no keys to put in" in manual
    assert "never the default or sole brain" in manual
    assert "EVERYTHING costs credits other than for James" in manual
    version = read(WEB / "lib" / "version.ts")
    sw = read(WEB / "public" / "sw.js")
    assert "v38-2026-12-24-starphone-friends-map-flight-coop" in version
    assert "v38-2026-12-24-starphone-friends-map-flight-coop" in sw
    assert "1,000,153" in version  # base count unchanged
    assert "zero new keys" in version.lower()


def test_4k_hd_detail_honest_labels_and_tiers():
    hd = read(WEB / "lib" / "hdDetail.ts")
    for tier in ("854", "1280", "1920", "3840", "2160"):
        assert tier in hd, tier
    assert "pickRenderTier" in hd and "saveData" in hd
    assert "verifyDimensions" in hd
    assert "never badge a film" in hd or "not a native-4K film badge" in hd
    assert "your phone screen" in hd.lower() or "screen itself" in hd
    hero = read(WEB / "components" / "PlanetVisualHero.tsx")
    assert "renderHdPoster" in hero and "hd-poster-export" in hero
    assert "4K HD detail render" in hero
    assert "Measured" in hero
    tools = read(API / "routers" / "tools.py")
    assert '"hd-poster-export"' in tools
    manual = read(WEB / "lib" / "manual.ts")
    assert "4K HD detail — what the labels really mean" in manual
    assert "Native 4K badge: only a verified full 2160p" in manual
    theater = read(WEB / "components" / "MagicTheaterClient.tsx")
    assert "frame proof" in theater.lower()
    assert "TRUE 4K" in theater
