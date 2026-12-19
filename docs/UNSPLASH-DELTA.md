# Unsplash stock photos — delta (Dec 19, 2026)

Owner chose Unsplash over Pexels and supplied a free Access Key
(installed as `UNSPLASH_ACCESS_KEY` in Vercel `magic-of-ai-api` env +
repo `.env`; never printed, never committed).

## Implemented
- `apps/api/core/unsplash.py` — search client
  (`api.unsplash.com/search/photos`, `Client-ID` auth, high content
  filter), 1-hour in-process search cache (Demo mode is
  50 requests/hour), attribution preserved on every result
  (photographer name, profile link, photo page link), and
  `trigger_download()` for Unsplash download tracking on actual use
  (SSRF-guarded to `api.unsplash.com`).
- `core/wallpapers.py` — `stock_search()` (honest 503 unconfigured,
  502 on Unsplash failure/rate limit) and `use_stock_photo()`:
  triggers download tracking, downloads real bytes from
  `images.unsplash.com` only, stores a wallpaper row with
  `provider=unsplash` and attribution in the license text. Does not
  count against the AI generation cap (no generation happens).
  `wallpaper_out` provider note now matches the actual provider.
- `routers/wallpapers.py` — `GET /v1/backgrounds/stock`
  (query/orientation, `backgrounds` feature) and
  `POST /v1/backgrounds/stock/use` (save + optionally apply as app
  background).
- `core/config.py` — `UNSPLASH_ACCESS_KEY` setting; `.env.example`
  documented.
- KeyForge — catalog entry (image category, free Demo terms) +
  live tester (`search/photos?query=galaxy&per_page=1`).

## Honest limits
- Demo mode: 50 requests/hour until Unsplash production approval.
  Search cache stretches this; rate-limit errors surface honestly.
- Stock photos are real photography, labelled `source=unsplash`
  with photographer attribution — never presented as AI-generated.
- No spending, no card, no Groq/SambaNova.
