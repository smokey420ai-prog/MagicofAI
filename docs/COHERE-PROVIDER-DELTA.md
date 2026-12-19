# Cohere provider delta (Dec 19, 2026)

Owner direction: wire Cohere as another AI provider with James's free
trial key (installed as COHERE_API_KEY in Vercel + local .env; value
never recorded here).

- `CohereAdapter` in `apps/api/core/providers.py`: OpenAI-compatible
  endpoint https://api.cohere.com/compatibility/v1, default model
  command-a-03-2025, text only, credential-gated.
- `COHERE_API_KEY` setting in `apps/api/core/config.py`.
- Gateway: quality 0.72 (behind Gemini/OpenRouter/Cloudflare, ahead of
  keyless Pollinations), added to FREE_TEXT_PROVIDERS, $0 trial pricing.
- KeyForge: catalog entry, model catalog seed, live tester
  (GET /v1/models).
- Honest limits: trial key is rate-limited (~20 req/min, 1,000
  calls/month), no card, never billed by this build. Production use
  beyond trial limits would need a paid Cohere plan — never bought here.
- Live verification Dec 19, 2026: GET /v1/models 200; compatibility
  chat completion command-a-03-2025 returned "OK" (6 tokens, $0);
  adapter generate_text + health_check passed locally.
