# More free AI keys — Dec 19, 2026

Owner: "And let's get more free AI keys for the app and website." No paid
services. Researched current free tiers (Dec 2026); wired the best six.
Code is ready — each key drops into Vercel env and lights up with no code
change. No accounts created for James; he signs up himself, one by one,
key via secure entry / pasted into Vercel by him — never in chat.

## Wired (KeyForge entry + adapter/fallback + live tester + health)

| Provider | Env var | Free tier (verified Dec 2026) | Wired as |
|---|---|---|---|
| SiliconFlow | `SILICONFLOW_API_KEY` | Permanently free small models (Qwen3-8B, GLM-4-9B), no card | Gateway free text route (quality 0.62, behind Gemini/OpenRouter/Cloudflare/Cohere, ahead of Pollinations); only free models defaulted — can never spend |
| Exa | `EXA_API_KEY` | $10 credit/mo resets monthly, no card (~2,500 lite searches) | Research fallback after Tavily/Jina/Serper |
| Firecrawl | `FIRECRAWL_API_KEY` | 1,000 credits/mo, no card (~500 searches) | Research fallback after Exa |
| Deepgram | `DEEPGRAM_API_KEY` | $200 signup credit, no card, no expiry (finite) | STT fallback after AssemblyAI; TTS fallback after ElevenLabs |
| Cartesia | `CARTESIA_API_KEY` (+`CARTESIA_VOICE_ID`) | 20,000 credits/mo, no card; **no commercial-use license on free plan** | TTS fallback after Deepgram, labelled |
| Resend | `RESEND_API_KEY` (+`RESEND_FROM`) | 3,000 emails/mo, 100/day | Password-reset fallback behind Brevo SMTP |

Brain keys 22 → 28; KeyForge registry 54 → 59 entries; all with live
testers (`core/keyforge.py`), health/cooldown (`core/key_health.py`),
presence-only reporting. Empty key = honestly not configured; existing
routes unchanged.

## James signup list (ranked, one by one)

For each: open link → create free account (email/Google, no card) →
API Keys → Create key → copy → paste into Vercel
https://vercel.com/ai-open-world/magic-of-ai-api/settings/environment-variables
as the env var named → tell bobby "done" → redeploy + health check.

1. **Deepgram** ($200 credit, biggest value) — https://console.deepgram.com/signup → API Keys → Create → `DEEPGRAM_API_KEY`
2. **Exa** ($10/mo search) — https://dashboard.exa.ai → API Keys → `EXA_API_KEY`
3. **SiliconFlow** (free models forever) — https://cloud.siliconflow.com → API Keys → `SILICONFLOW_API_KEY`
4. **Firecrawl** (1,000 credits/mo) — https://www.firecrawl.dev → Dashboard → API Keys → `FIRECRAWL_API_KEY`
5. **Cartesia** (20k voice credits/mo) — https://play.cartesia.ai → API Keys → `CARTESIA_API_KEY`
6. **Resend** (3,000 emails/mo) — https://resend.com/api-keys → Create → `RESEND_API_KEY`

## Checked and NOT wired (free tier gone / card / paid)

- Mistral: free API tier removed Nov 2026 (402 without billing)
- Cerebras: permanent free replaced Jul 2026 with expiring credits + card
- GitHub Models: free tier retired Jul 30, 2026, closed to new users
- Together: one $0 model only, minimum purchase otherwise
- DeepInfra: card/prepay required before first use
- Fireworks: ~$1 signup credit only
- Brave Search: $5/mo credit but card required
- Replicate/fal/Stability/Leonardo/Ideogram/Runway/Luma/Suno/Udio/xAI/
  Perplexity: paid or trial-credit only — skipped (no paid services)
- Qdrant/Upstash/Supabase/Turso/PostHog/Sentry: free tiers exist but
  current stack (Neon/Voyage) covers it — catalog candidates only
- Skipped by owner, not re-added: NVIDIA, Pexels, Freesound, DeepL,
  Groq (dropped), SambaNova (out)
