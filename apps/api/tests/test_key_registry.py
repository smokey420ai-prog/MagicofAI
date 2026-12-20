"""All-keys KeyForge registry tests (Dec 19, 2026): zero missing."""
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "..", "packages", "db"))

from core.key_registry import REGISTRY, credential_env_vars  # noqa: E402
from core.keyforge import CATALOG  # noqa: E402

# Non-credential settings in .env.example (no KeyForge entry needed).
NON_CREDENTIAL = {
    "APP_NAME", "ENV", "DEBUG", "SEED_DEMO", "OWNER_EMAIL", "WEB_BASE_URL",
    "PUBLIC_WEB_URL", "CORS_ORIGINS", "CLOUD_NETWORK_ONLY", "INIT_DB_ON_STARTUP",
    "DEMO_SIGNIN_ENABLED", "NEXT_PUBLIC_API_URL", "NEXT_PUBLIC_SITE_URL",
    "STARTER_PRICE_CENTS", "CREATOR_PRICE_CENTS", "PRO_PRICE_CENTS",
    "STUDIO_PRICE_CENTS", "BILLING_CURRENCY", "TRIAL_DAYS", "SESSION_COOKIE_NAME",
    "SESSION_EXPIRE_MINUTES", "STRIPE_MOCK_ENABLED",
}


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
              "app_secret", "keyforge_vault", "redis"):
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
