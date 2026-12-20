# Brain updates/upgrades + evaluations + more free AI models/keys — Dec 19, 2026 night

Owner direction: "Do the brain updates and upgrades and the evaluations on
the app and website and all more free AI models and free AI keys" +
"add new AI models for free". Free/cloud only, no paid services, no
spending, no-refunds policy intact, Studio = everything, brain internals
owner-only.

## Brain updates/upgrades applied
- Brain cycle (2h core + 24h app logic, daily Vercel Cron tick on free
  plan) now also runs the deterministic **eval suite** and a live
  **OpenRouter free-model drift check** every cycle, recorded in cycle
  findings. A model that stops being free is detected, never spent on.
  Pre-approval bounds unchanged (auto-apply passing only; spending /
  credentials / auth / billing / security / data deletion / public
  publishing always need explicit owner approval).
- Research distilled: newest free models/providers below; SiliconFlow
  honesty correction (international = $1 starter credit only, free
  models are China-platform real-name only — do not plan free capacity,
  set spend limit $0/low); Pollinations keyless lane now ~100 text
  replies/day/IP (production image load = Cloudflare FLUX + AI Horde);
  HF free plan has no Inference credit (paid-only routing exclusion
  already enforced).

## Evaluations
- Live production eval (fresh trial user, Dec 19, 2026 night):
  **before 16/18 → after 18/18** (the 2 initial fails were wrong eval
  endpoints — `/credits/balance`, `/makers` — corrected to `/v1/credits`
  balance 10,000 and `/v1/makers/catalog` 200; no app bug).
  Covered: API health prod, web home, pricing 4 tiers, PWA manifest,
  plans $5/$10/$20/$50, register trial, 10,000 credits, wrong-password
  401, owner/KeyForge gates 403, share config, companions catalog,
  crypto market, Gody chat real reply, makers catalog, Universe,
  notifications, refund refused.
- In-brain eval suite `core/eval_suite.py`: **8/8** (free catalog ≥40
  models 0 paid, quality scored, gateway merge, reasoning free-only,
  paid-only never routed, pricing tiers, key registry complete,
  no credit-refund path). Runs in every brain cycle as regression gate.
- Tests: `test_free_models_eval.py` + key registry + key health
  **10 passed**. (Backend-security suite is order-dependent flaky
  locally; the gateway owner-only test passes standalone.)

## More free AI models — 64 in catalog (`core/free_models.py`)
Quality-ranked routing estimates, merged into gateway QUALITY;
reasoning/code picks per provider; owner-only `GET /gateway/free-models`.
No user-facing model picker exists (routing is the surface).
- Gemini: 3.8 Flash, **3.6 Flash**, 3.5 Flash-Lite, **3.1 Flash-Lite**,
  **3 Flash Preview**, 2.5 Flash-Lite (prior use), embedding-001,
  3.8 Flash TTS, 2.5 Flash Image.
- OpenRouter free (verified live public list Dec 19, 2026, 18 free):
  GLM-5.3, GLM latest, Nemotron 3 Ultra 550B, Nemotron 3.5 Lightning,
  Nemotron 3.5 Super VL, Nemotron Nano Omni reasoning, Intellect-4,
  Flint v1.1/latest (code), Gemma-4 31B/26B, Toolcall/toolcall-fast,
  LFM-3-1.7B, openrouter/free router, **Lyria-4 / Lyria-3 Pro / Clip
  (free music generation)**.
- Cloudflare Workers AI: GPT-OSS 120B/20B, Llama-3.3-70B, **Llama-4
  Scout**, **Qwen3.8-27B**, Qwen2.5-Coder-32B, DeepSeek-R1 distill,
  **Gemma-4-26B**, **GLM-4.7-Flash**, Mistral Small 3.1, Granite-4
  micro, FLUX.1 Schnell, **FLUX.2 Klein 9B**, Whisper Large v3 Turbo,
  **Deepgram Nova-3 STT + Aura-2 TTS on Cloudflare**, BGE-M3,
  EmbeddingGemma, M2M100 translation.
- Cohere trial: Command-A, Command-R7B. SiliconFlow free-model names
  kept with honesty label above. Pollinations keyless: openai,
  openai-fast (verified "OK" live), Sana image. Voyage-3-Lite
  embeddings. ElevenLabs v4/v4 Turbo.
- **Kilo Gateway** `kilo-auto/free` + Nemotron Ultra lane — keyless,
  verified live Dec 19, 2026 (answered via Nemotron 3.5 Super VL).
  Opt-in `KILO_FREE_ENABLED=true` (fallback only, prompts may train).
- **Z.ai GLM-4.7-Flash / 4.5-Flash / 4.6V-Flash** — $0 permanently,
  adapter wired, key pending James signup.

## More free AI keys wired (KeyForge + registry + helpers)
Brain keys/KeyForge grew by 9 entries: Kilo, Z.ai, Speechify
(500K TTS chars/mo, commercial OK), Rime ($50/mo renewing),
OCR.space (25K/mo), Bright Data SERP (5K/mo), Pixabay stock,
Geoapify (3K/day), Sightengine moderation (2K/mo). Env names in
`.env.example` + config; helpers in `core/free_providers.py`
(Speechify TTS, OCR, Pixabay). Presence+health only, values in Vercel.
Non-commercial-only free tiers (Open-Meteo, GNews, Finnhub, TMDB…)
deliberately NOT wired into paid features.

## Needs James (ranked, after tomorrow's six)
Tomorrow's six first: Deepgram → SiliconFlow ($1, spend limit) → Exa →
Firecrawl → Cartesia → Resend. Then: 1) Z.ai (z.ai, `ZAI_API_KEY`),
2) Speechify, 3) Rime, 4) OCR.space, 5) Bright Data, 6) Pixabay,
7) Geoapify, 8) Sightengine. Kilo needs no signup — set
`KILO_FREE_ENABLED=true` in Vercel env to light the keyless lane.
Keys via secure entry/Vercel himself, never chat. No accounts created
for James. Deploy: Vercel free daily limit was exhausted Dec 19 night;
this batch commits to GitHub and deploys with the scheduled Dec 20
morning redeploy if the limit still blocks.
