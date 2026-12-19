# Jamendo stock music — delta (Dec 19, 2026)

Owner chose Jamendo over Freesound and supplied a free Client ID
(installed as `JAMENDO_CLIENT_ID` in Vercel `magic-of-ai-api` env +
repo `.env`; never printed, never committed).

## Implemented
- `apps/api/core/jamendo.py` — track search client
  (`api.jamendo.com/v3.0/tracks`), 1-hour in-process search cache
  (free-tier rate limits), attribution preserved on every result
  (track, artist, album, Jamendo share URL, exact CC license URL).
  Jamendo pagination URLs embed the client id and are dropped, never
  returned. License parser labels every track (CC BY / BY-SA /
  BY-NC / BY-NC-SA / BY-ND / BY-NC-ND) with `commercial_use_allowed`;
  commercial-friendly tracks sort first and `commercial_only`
  filters NC tracks out.
- `apps/api/routers/music.py` — `GET /v1/music/stock`
  (query/limit/commercial_only, `music_studio` feature: Starter+,
  trial/Creator included, owner free forever), honest 503 when
  unconfigured, 502 on Jamendo failure/rate limit. Registered in
  `apps/api/main.py`.
- `core/config.py` — `JAMENDO_CLIENT_ID` setting; `.env.example`
  documented.
- KeyForge — catalog entry (audio category, free terms) + live
  tester (`v3.0/tracks?search=galaxy&limit=1`).

## Verification
- Live Jamendo API with the installed Client ID: search returned
  tracks with CC license URLs.
- Local targeted tests: configured true, 5 attributed tracks
  (commercial CC BY-SA sorted ahead of BY-NC-ND), cache hit,
  `commercial_only` piano search returned only commercial-allowed
  tracks, license parser units, no client-id leak into results,
  KeyForge catalog + tester passed, route in OpenAPI, unauthenticated
  request 401, health 200. (Full smoke suite not run — targeted only.)

## Honest limits / license terms
- Most Jamendo tracks are CC BY-NC: **non-commercial only**. They are
  labelled as such on every result and must not be used in paid or
  commercial work; use `commercial_only=true` for commercial-safe
  tracks (still requires artist attribution; SA = share alike,
  ND = no derivatives).
- Free API is rate-limited; search cache helps, rate-limit errors
  surface honestly with no fake tracks.
- Stock music is real Creative Commons music, labelled
  `source=jamendo` — never presented as AI-generated.
- No spending, no card, no Groq/SambaNova.
- Pushed to `smokey420ai-prog/MagicofAI` main: commit **d1b875f**
  (7 files, approved, secret-scanned clean).
- Fresh git deployment **dpl_75sqPb7TonafQ6Qgs3jRPRQzyiNo** READY at
  d1b875f; `/health` ok prod.
- Live app-path check with a fresh test user: register 201 →
  `GET /v1/music/stock` 200, source=jamendo, 5 tracks with
  attribution/license (commercial CC BY-SA sorted ahead of
  BY-NC-ND) → `commercial_only=true` piano search 200, 7 tracks,
  all commercial-allowed → unauthenticated 401.
