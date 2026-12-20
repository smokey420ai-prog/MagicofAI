# Brain Key Health — Dec 19, 2026

James: "Make the keys in the brain healthy."

## Audit (live, fresh trial user, before fix)
- Healthy through real features: Gemini (gateway text), NewsAPI,
  Jamendo, Alpha Vantage search, CoinGecko, Unsplash, OpenWeather,
  ElevenLabs TTS (real audio), Stripe checkout session (unpaid),
  Neon (register/DB), Brevo (verified earlier Dec 19).
- Degraded: OpenRouter default free model `z-ai/glm-5.3:free`
  HTTP 429 upstream rate-limited — gateway retried it 3x per job,
  wasting time/quota, and recorded no health.
- Risk: Hugging Face (paid-only inference) was in automatic gateway
  routing — a configured token could spend or 402-fail jobs.
- Missing: no testers for HF / AI Horde / Pollinations / Brevo /
  Neon / Stripe; no true per-key health view; brain cycle never
  re-checked keys; gateway never routed around a dead key.

## Shipped
- `core/key_health.py`: registry of all 22 brain keys (Gemini,
  OpenRouter, Cloudflare, Cohere, Pollinations, Hugging Face,
  Tavily, Jina, Serper, ElevenLabs, AssemblyAI, AI Horde, Unsplash,
  Jamendo, OpenWeather, CoinGecko, Alpha Vantage, NewsAPI, Voyage,
  Brevo SMTP, Neon, Stripe) with env names + recheck intervals.
  New real testers: HF whoami (honest degraded: inference needs
  paid credits), AI Horde find_user, Pollinations models, Brevo
  SMTP login (no mail sent), Neon SELECT 1, Stripe prices list.
  Classification: healthy / degraded (429/quota/network) / dead
  (401/403 auth) / not_configured, secrets sanitized from details.
- Owner endpoints: `GET /v1/keyforge/health`,
  `POST /v1/keyforge/health/run` (owner-only, no secret values).
- KeyForge owner page: 🧠 Brain key health panel — green/yellow/
  red/grey per key, reason, last checked, latency, cooldown,
  rotate flag, Run health check button.
- Gateway routing around unhealthy keys: every real success/
  failure records health; auth-dead keys cool down 6h, rate-limited
  15min, network 5min and sort last; auth/rate failures no longer
  retry 3x; paid-only providers (HF/OpenAI/fal) excluded from
  automatic routing (no-spending rule).
- Brain cycle auto re-checks keys respecting per-key intervals
  (Alpha Vantage 24h, Serper 7d, Tavily 24h …) so checks never
  burn the quota they protect.
- Catalog entries added: Brevo, Neon.

## Rotation list
None dead at audit time. OpenRouter degraded is upstream free-pool
rate limiting, not a dead key — brain routes around it to Gemini.
HF degraded = paid inference credits, by design not required.
