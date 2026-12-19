# AssemblyAI transcription — delta (Dec 19, 2026)

Owner chose AssemblyAI over DeepL and supplied a free API key
(installed as `ASSEMBLYAI_API_KEY` in Vercel `magic-of-ai-api` env +
repo `.env`; never printed, never committed).

## Implemented
- `apps/api/core/assemblyai.py` — transcription client
  (`api.assemblyai.com/v2`): raw-byte upload (`/upload`), submit
  (`/transcript` with `audio_url`), poll (`/transcript/{id}`) within
  a time budget inside the Vercel 60s cap. AssemblyAI jobs are
  asynchronous: a job still `queued`/`processing` when the budget
  ends returns an honest *pending* state with its transcript id —
  completion is never faked. Results labelled `source=assemblyai`
  with confidence, audio duration, and language when returned.
- `core/voice.py` — STT order is now local faster-whisper →
  AssemblyAI (free credits) → OpenAI Whisper → honest stub.
  `voice_status()` reports `stt_assemblyai_configured` and picks
  `assemblyai` as `stt_provider` when it is the best available path.
  AssemblyAI errors/empty results fall through to Whisper if
  configured, else surface honestly.
- `apps/api/routers/voice.py` — `POST /voice/transcribe-url`
  (public audio URL, `voice_studio_basic` tier gate, honest 503
  unconfigured / 502 on AssemblyAI failure) and
  `GET /voice/transcribe/{transcript_id}` to poll a pending job.
- `core/brain_voice.py` — Voice Core reports the AssemblyAI STT path
  honestly when faster-whisper is not installed.
- `core/config.py` — `ASSEMBLYAI_API_KEY` setting; `.env.example`
  documented.
- KeyForge — catalog entry (audio category, free-credit terms) +
  live tester (`GET /v2/transcript?limit=1`, spends no credits).

## Verification
- Live AssemblyAI API with the installed key: transcript list 200
  (KeyForge tester passed); a real transcription of AssemblyAI's
  public sample (`assembly.ai/sports_injuries.mp3`, 201s audio)
  completed in ~10s with real text, confidence 0.96.
- Local targeted tests: configured true, voice status picks
  assemblyai, catalog contains assemblyai, tester passed, pending /
  error result shaping, transcript-id guard, routes registered
  (`/voice/transcribe`, `/voice/transcribe-url`,
  `/voice/transcribe/{transcript_id}`), unauthenticated 401, local
  health 200. (Full smoke suite not run — targeted only.)

## Honest limits
- Free signup credits are finite and draw per audio hour; when they
  run out, AssemblyAI calls fail honestly and STT falls through to
  the next provider. No card, never billed by this build.
- Long audio may not finish inside one serverless request: the
  pending state + transcript id + poll route handle that honestly.
- Transcriptions are real AssemblyAI output labelled
  `source=assemblyai` — never fabricated.
- No spending, no Groq/SambaNova.
- Pushed to `smokey420ai-prog/MagicofAI` main: commit **7eedb34**
  (8 files, approved, secret-scanned clean).
- Fresh git deployment **dpl_7e6hYzkQnSfBm7uBz9F7QqerGbso** READY at
  7eedb34; `/health` ok prod.
- Live app-path check with a fresh test user: register 201 →
  `GET /voice/status` 200 (stt_provider=assemblyai,
  stt_assemblyai_configured=true) → `GET /voice/transcribe/{id}`
  200, source=assemblyai, status=completed, real text →
  unauthenticated transcribe-url 401.
