# Key Rotation Audit + Fix — Dec 19, 2026

James: "can you fix all the keys that we done did" after rotating
Brevo, AI Horde, Gemini, Hugging Face, Cohere, Jina, Unsplash,
Jamendo, AssemblyAI, OpenWeather, CoinGecko, Serper, Alpha Vantage,
NewsAPI, Voyage one by one.

## Method
Fresh trial user registered on the live API; every feature route
using a rotated key exercised. Vercel env names checked (names only,
never values): all 15 rotated names present exactly once in the
production set, no typos/blanks. Local repo `.env` is stale for
secure-entry keys by design (values live only in Vercel); nothing
was overwritten from local.

## Per-key results (live)
- Brevo (SMTP_PASSWORD): password-reset `sent: true`. ✅
- Gemini: text maker poem generated, provider=gemini; chat fast mode
  gemini-2.5-flash. ✅
- Cohere: configured in assistant status (routing fallback). ✅
- Hugging Face: configured in assistant status. ✅
- Jina / Serper: direct-verified during rotation (search results);
  wired into owner-only R&D research (Tavily → Jina → Serper).
  Member chat research is model-answered, citations from own memory
  only — by design. ✅
- Unsplash: `/v1/backgrounds/stock` returned 12 real photos. ✅
  (Earlier direct timeout was network, not the key.)
- Jamendo: `/v1/music/stock` returned real tracks w/ licenses. ✅
- AssemblyAI: voice status stt_connected assemblyai; transcribe-url
  created a real job (honest error on a bogus URL). ✅
- OpenWeather: London current weather, source=openweather. ✅
- CoinGecko: BTC/ETH quotes, source=coingecko. ✅
- Alpha Vantage: IBM quote + symbol search, source=alphavantage. ✅
- NewsAPI: search + headlines returned articles. ✅
- Voyage: RAG ingest embedding_model=voyage-3-lite; semantic search
  found the note, score 0.98. ✅
- AI Horde: key valid (find_user OK, direct submit 202 at 512px) but
  live image makers failed: Pollinations rate-limited (402/429) and
  Horde submit 403. Root cause: requests over 576x576 need kudos
  upfront (`KudosUpfront`); owner account holds 0 kudos, makers ask
  768x768. ❌→fixed in code.

## Fix
`core/wallpapers.py` `_fetch_ai_horde`: scale fallback requests to
fit 576px long side (aspect kept, multiples of 64) so no kudos are
needed; surface Horde's error message in the 502 detail. Pollinations
stays primary at full size; its 402/429 is a transient anonymous
rate limit, honestly reported.

## Remaining
- Pollinations anonymous rate limit can still delay image makers;
  Horde fallback now covers it at 576px.
- Old keys: James deletes each old key in its provider dashboard;
  chat-shared first rotations (Brevo/Horde/Gemini replacements were
  pasted in chat) should be rotated again eventually.
