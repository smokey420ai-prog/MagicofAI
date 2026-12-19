# NewsAPI headlines — delta (Dec 19, 2026)

Owner supplied a free NewsAPI developer-plan key (verified live:
`v2/everything` returned real articles; `v2/top-headlines`
country=us initially returned status ok with an empty article
list — developer-plan behavior), installed as `NEWS_API_KEY` in
Vercel project `magic-of-ai-api` and the local repo `.env`. The
key value is never printed or committed.

## What was wired

- `apps/api/core/newsapi.py` — read-only client: `search_news()`
  (`v2/everything`) and `top_headlines()` (`v2/top-headlines`),
  key sent as the `X-Api-Key` header (never in the URL or error
  messages). Articles labelled `source=newsapi` with outlet,
  author, title, description, URL, image URL, and publishedAt.
  Results cached in-process 1 hour. Empty headline lists are
  reported as empty with an explanatory note — headlines are
  never invented. 401/429/426 are reported honestly.
- `apps/api/routers/news.py` — `GET /v1/news/search` and
  `GET /v1/news/headlines` (signed-in users, no tier gate;
  honest 503 unconfigured / 502 on NewsAPI failure). Registered
  in `main.py`.
- `core/config.py` `NEWS_API_KEY` setting + `.env.example`.
- KeyForge catalog entry (research category, developer-plan
  terms) + live tester (one-article `everything` search, since
  top-headlines can be empty on this plan); Key Detector tracks
  the env var.

## Verification (Dec 19, 2026)

- Local targeted tests with the installed key: configured, live
  `everything` search returned 3 real labelled articles (first
  outlet CNA, published 2026-12-18), 1-hour cache hit confirmed,
  live `top-headlines` country=us returned 1 article, honest
  input errors without API calls, KeyForge catalog/tester passed
  (200, 1 article), routes registered, compile clean. (Full
  smoke suite not run — targeted only; only a few NewsAPI calls
  spent.)
- Pushed to `smokey420ai-prog/MagicofAI` main: **7b8bfd4**
  (8 files, approved, secret-scanned clean). Canonical repo
  mirrored to `magic-of-ai-deploy/api-repo`.
- Fresh git deployment **dpl_HLwgtUm2g141dU36VDSMiCnAYgLe** at
  7b8bfd4; `/health` ok prod; unauthenticated news search 401.
- Live app-path with a fresh test user: register 201 →
  `GET /v1/news/search` 200, source=newsapi, 3 articles with
  outlet/title/url/publishedAt + provider note →
  `GET /v1/news/headlines?country=us` 200, 1 article.

## Honest limits

- Developer plan: ~100 requests/day, no card, never billed by
  this build. The 1-hour cache stretches the quota; exhaustion
  surfaces as an honest rate-limit error, articles never
  fabricated.
- Articles are delayed (~24h on the developer plan) — never
  presented as real-time breaking news.
- The developer plan is officially for development use only; a
  paid NewsAPI plan is required for production/commercial use.
  No upgrade was bought — that decision is the owner's.
