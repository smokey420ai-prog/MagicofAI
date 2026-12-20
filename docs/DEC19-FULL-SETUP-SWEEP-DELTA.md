# Dec 19, 2026 — Full setup / fix sweep (app + website + all keys)

James: "set up everything on my app and website and fix anything that needs done and fix all keys."

## Live audit (fresh trial user, no charges)
PASS: API /health ok prod; web 200 (/, pricing, credits, legal/refunds, register, sign-in, makers);
plans 500/1000/2000/5000 cents, 7-day trial, credits 500/1500/4000/10000, trial 10000;
share config 200; register 201 trial exactly 7 days, balance 10000; wrong password 401;
logout revokes session; password reset sent:true (Brevo).
Providers live through real features: Gemini text (gemini-3.5-flash-lite, stub:false),
Gody chat real, image maker Pollinations 201, Unsplash 12 photos, Jamendo tracks+licenses,
OpenWeather real, CoinGecko BTC, Alpha Vantage AAPL quote, NewsAPI articles,
ElevenLabs TTS real MP3, AssemblyAI transcription completed (0.966), marketplace 8 products,
notifications, universe, owner/promo 403 for non-owner.
Stripe new key "Magic of AI 2": subscription + credit-pack checkout sessions 200 live-mode, left unpaid.
Notes: OpenRouter free tier 429 rate-limited on first route; gateway fell back to Gemini (works as designed).
Alpha Vantage symbol search hit free-tier daily limit (502 honest error) — fixed below.

## Fixes made
- SEO: metadataBase (live domain) + canonical + favicon.svg in layout; sitemap/robots fallback
  domain corrected to https://magic-of-ai-ai-open-world.vercel.app; sitemap adds /legal/refunds;
  robots disallows owner/authed routes.
- Error pages: added app/not-found.tsx + app/error.tsx (galaxy styled).
- PWA: InstallAppButton now on landing page (was only sign-in/register).
- Stale owner copy fixed: Stripe/Brevo/AI gateway now shown LIVE (settings, payments, finance pages);
  no-refund wording corrected.
- Gemini model unified to gemini-3.5-flash-lite (assistant_brain, vision, brain_long_context, brain_speed).
- Alpha Vantage symbol search: built-in common-ticker fallback when free tier rate-limited,
  labeled source=builtin_fallback_rate_limited.
- .env.example completed with 45 missing variable names (names only, no values).
- Makers suite: 153 makers in code.

## Verification
tsc clean; production build clean; python compile + fallback unit check pass.
Pushed to GitHub main, deployed API+web, live re-verified (see report).

## Still needing James / known limits
- Alpha Vantage / NewsAPI / Voyage / Serper free-tier limits remain (honest errors/fallbacks).
- OpenRouter free models rate-limit under load; Gemini fallback covers.
- Hugging Face inference needs paid credits (labelled paid_only); not required.
- Jamendo commercial licensing step still pending before monetized music promotion.
- Social accounts not linked for Promo auto-post (drafts + share buttons ready).
- Revoke chat-shared Gmail app passwords; rotate Brevo/AI Horde/Gemini again eventually (chat-pasted Dec 19).
