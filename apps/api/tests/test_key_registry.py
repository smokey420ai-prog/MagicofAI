"""All-keys KeyForge registry tests (Dec 19, 2026): zero missing."""
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "packages", "db"))

from core.key_registry import REGISTRY, credential_env_vars  # noqa: E402
from core.keyforge import CATALOG  # noqa: E402

# Dec 20, 2026 (James: ALL keys in KeyForge): config env vars are
# registered too — zero exceptions, zero missing.
NON_CREDENTIAL: set = set()


def test_every_credential_env_var_in_keyforge():
    example = open(os.path.join(os.path.dirname(__file__), "..", "..", "..",
                                ".env.example")).read()
    env_names = set(re.findall(r"^#?\s*([A-Z][A-Z0-9_]+)=", example, re.M))
    covered = set(credential_env_vars())
    missing = env_names - NON_CREDENTIAL - covered
    assert not missing, f"credential env vars missing from KeyForge: {sorted(missing)}"


def test_registry_matches_catalog():
    catalog = {e["provider"] for e in CATALOG}
    assert set(REGISTRY) == catalog, (set(REGISTRY) ^ catalog)


def test_required_entries():
    for p in ("google_ai", "openrouter", "cloudflare_workers_ai", "cohere",
              "tavily", "jina", "serper", "elevenlabs", "assemblyai", "ai_horde",
              "pollinations", "huggingface", "unsplash", "jamendo", "openweather",
              "coingecko", "alphavantage", "newsapi", "voyage", "brevo", "neon",
              "stripe", "cron_secret", "withdrawal_passkey", "custom",
              "app_secret", "keyforge_vault", "redis", "app_config",
              "web_urls", "owner_identity", "pricing_config",
              "session_config", "stripe_mock", "opencode", "cerebras",
              "grexlabs", "vaaya", "orcarouter", "aihubmix"):
        assert p in REGISTRY, p
    stripe_envs = REGISTRY["stripe"][2]
    for e in ("STRIPE_SECRET_KEY", "STRIPE_PUBLISHABLE_KEY", "STRIPE_WEBHOOK_SECRET",
              "STRIPE_PRICE_STARTER", "STRIPE_PRICE_STUDIO",
              "STRIPE_PRICE_CREDITS_10000"):
        assert e in stripe_envs


if __name__ == "__main__":
    test_every_credential_env_var_in_keyforge()
    test_registry_matches_catalog()
    test_required_entries()
    print(f"key registry tests pass ({len(REGISTRY)} entries, "
          f"{len(credential_env_vars())} env vars, zero missing)")
