# CoinGecko Demo key — delta (Dec 19, 2026)

Owner supplied a free CoinGecko Demo API key (verified live against
`simple/price` for bitcoin/ethereum before wiring). Installed as
`COINGECKO_API_KEY` in Vercel project `magic-of-ai-api` and the repo
`.env` (value never printed or committed).

## What changed

- New `apps/api/core/coingecko.py` — shared client: sends
  `x-cg-demo-api-key` header when `COINGECKO_API_KEY` is configured,
  keyless public path preserved when it is not. `simple/price`
  responses cached in-process 60s per id-set to stretch the Demo
  quota (~30 calls/min, 10k/month).
- `core/trading.py` — `fetch_market` now goes through the shared
  client; source label honestly reads "coingecko api (free demo key)"
  or "coingecko public api (free, no key)".
- `core/brain_crypto.py` — TOSHI CoinGecko fetch through the shared
  client (DexScreener fallback unchanged); `fetch_prices` source
  label updated the same way.
- `core/keyforge.py` — catalog entry `auth_type: api_key` with Demo
  terms; tester uses the key (`simple/price` bitcoin) when present,
  keyless ping otherwise; `_TESTERS` maps to `COINGECKO_API_KEY`.
- `core/brain_cores/key_detector.py` — CoinGecko entry now tracks
  `COINGECKO_API_KEY` (severity stays low: keyless fallback exists).
- `core/config.py` + `.env.example` — `COINGECKO_API_KEY` documented.

## Honest limits

- Read-only market data, delayed, labelled with source + timestamp.
- Paper trading only — no live-order endpoint exists or was added.
- Demo quota is finite; cache helps, 429s surface as honest errors
  with no fabricated prices. No card, never billed by this build.

## Verification

- Local targeted tests with the installed key: configured true,
  source label "coingecko api (free demo key)", live simple/price
  returned BTC + ETH USD prices, 60s cache hit confirmed, KeyForge
  catalog auth_type api_key, tester passed with key and keyless,
  keyless label/headers correct, compile clean, secret scan clean.
  (Full smoke suite not run — targeted only.)
- Pushed to smokey420ai-prog/MagicofAI main: b27bbbd (8 files,
  approved). Fresh git deployment dpl_8SJh4EsnBAePN5mu3wMCcMBL4Vjp
  READY at b27bbbd; /health ok prod.
- Live app-path check with a fresh test user: register 201 ->
  GET /v1/trading/market?symbols=BTC,ETH 200, source "coingecko api
  (free demo key)", both prices present, delayed label ->
  unauthenticated 401.
