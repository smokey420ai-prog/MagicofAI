# All keys in KeyForge — Dec 19, 2026

James: "Put all keys in keyforge."

## What shipped
- `apps/api/core/key_registry.py`: registry of **54 KeyForge entries**
  covering **76 credential env vars** — every credential in
  `.env.example` + code config maps to exactly one entry (test-asserted,
  zero missing).
- Coverage: all AI/research/media providers (Gemini, OpenRouter,
  Cloudflare, Cohere, Tavily, Jina, Serper, ElevenLabs, AssemblyAI,
  AI Horde, Pollinations, Hugging Face, Unsplash, Jamendo, OpenWeather,
  CoinGecko, Alpha Vantage, NewsAPI, Voyage, OpenAI/Anthropic/fal/
  HeyGen/Exa catalog, NVIDIA, custom slot, Ollama legacy, Edge/Kokoro
  keyless), Brevo SMTP (all 5 vars), Neon `DATABASE_URL`, Redis,
  Stripe (secret/publishable/webhook/all 7 Price IDs/URLs), app infra
  (`SECRET_KEY`, `KEYFORGE_VAULT_KEY`, `CRON_SECRET`,
  `WITHDRAWAL_PASSKEY_HASH` hash-only), all 10 social slots, dev/design/
  productivity catalog slots (GitHub, Vercel, Canva, Figma, Notion, Slack).
- Catalog seed gained the 5 missing entries (app_secret, keyforge_vault,
  cron_secret, withdrawal_passkey, redis): catalog = registry = 54.
- `GET /v1/keyforge/registry` (owner-only): per entry — name, category,
  env var names, per-var configured presence, health state/light/detail
  from brain key-health, tester type (live/presence), rotate guidance.
  **Presence + health only; values stay in Vercel env, never stored,
  displayed, or logged.**
- Owner KeyForge page: "🗝️ All keys in KeyForge" section with counts
  (entries / env vars / configured / zero missing) and per-entry cards.
- `.env.example` completed with catalog-slot names.

## Verification
- `test_key_registry.py`: 54 entries, 76 env vars, zero missing;
  registry == catalog; required entries present.
- `test_key_health.py` pass; py_compile ok; `tsc` clean; web build clean.
- Live: owner-gated (401 unauth / 403 trial), health + web verified.
