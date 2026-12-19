# OpenWeather delta (Dec 19, 2026)

Owner supplied a free OpenWeather API key; installed as
`OPENWEATHER_API_KEY` in Vercel project `magic-of-ai-api` and the
local repo `.env` (never printed, never returned to callers).

## Implemented
- `apps/api/core/openweather.py` — current weather + 5-day/3-hour
  forecast client (`api.openweathermap.org/data/2.5`), by city name
  or lat/lon, units imperial/metric/standard, 30-minute in-process
  cache, results labelled `source=openweather` with attribution.
  Honest errors: 401 = key pending activation or invalid, 404 =
  place not found, 429 = free-tier rate limit. Weather never faked.
- `apps/api/routers/weather.py` — `GET /v1/weather/current` and
  `GET /v1/weather/forecast` (signed-in users, no tier gate; cached
  and cheap). Registered in `main.py`.
- `core/config.py` `OPENWEATHER_API_KEY` setting + `.env.example`
  documented; KeyForge catalog entry (data category, free terms) +
  live tester (current weather for London; 401 reported as pending
  activation).

## Verification
- Local targeted tests: configured true, current-weather shaping,
  empty-location honest error, KeyForge catalog entry present,
  routes in OpenAPI, compile clean. (Full smoke suite not run —
  targeted only.)
- Key activation: **PENDING at ship time.** Live tests during wiring
  returned HTTP 401 "Invalid API key", which for a brand-new
  OpenWeather key usually means activation delay (minutes to
  ~2 hours). The client and tester report this honestly; once the
  key activates, the same routes return real weather with no code
  change. Retest before claiming live weather verified.

## Honest limits
- Free tier: 60 calls/minute, 1,000,000 calls/month, no card.
  30-minute cache stretches it; rate-limit errors surface honestly.
- Forecast is the free 5-day/3-hour product, not One Call.
- No spending, no card, no Groq/SambaNova.
