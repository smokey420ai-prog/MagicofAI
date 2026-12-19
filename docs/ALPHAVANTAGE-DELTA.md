# Alpha Vantage stock data — delta (Dec 19, 2026)

Owner supplied a free Alpha Vantage API key (verified live:
`GLOBAL_QUOTE` IBM returned a real quote), installed as
`ALPHA_VANTAGE_API_KEY` in Vercel project `magic-of-ai-api` and the
local repo `.env`. The key value is never printed or committed.

## What was wired

- `apps/api/core/alphavantage.py` — read-only client:
  `global_quote()` (GLOBAL_QUOTE) and `symbol_search()`
  (SYMBOL_SEARCH). Quotes cached in-process 1 hour per symbol,
  searches 24 hours per query, because the free tier is only
  ~25 requests/day. Alpha Vantage's 200-with-`Note`/`Information`
  rate-limit shape is detected and raised as an honest rate-limit
  error; failed/empty results are never cached or shown as quotes.
  Error messages never include the request URL (the key travels as
  a query parameter).
- `core/trading.py` — `fetch_market` now routes known crypto
  symbols to CoinGecko and other symbols (stocks/ETFs) to Alpha
  Vantage when configured, capped at 5 stock symbols per request to
  protect the daily quota. Stock quotes are stored as
  `MarketDataSnapshot(source="alphavantage", data_type="delayed")`
  and labelled `source=alphavantage` with latest trading day,
  change, and volume. Unconfigured/failed/skipped symbols stay in
  `unknown_symbols` with per-symbol honest errors.
- `apps/api/routers/trading.py` — `GET /v1/trading/stocks/search`
  (signed-in; honest 503 unconfigured / 502 rate limit or failure).
- `core/config.py` `ALPHA_VANTAGE_API_KEY` setting + `.env.example`.
- KeyForge catalog entry (finance, free terms) + live tester
  (GLOBAL_QUOTE IBM, 1 request); Key Detector tracks the env var.

## Honest limits

- Free tier ~25 requests/day, no card, never billed by this build.
  The 1-hour quote cache and 5-symbol cap stretch it; exhaustion
  surfaces as an honest rate-limit error, prices never fabricated.
- Quotes are delayed / end-of-day style free-tier data, labelled
  `data_type=delayed` with the latest trading day — never real-time.
- Paper trading only. No live-order endpoint exists or was added;
  research only, not investment advice.
