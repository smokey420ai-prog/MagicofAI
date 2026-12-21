# Dec 20, 2026 — 13 verified providers wired into the API

Verified live Dec 20, 2026 evening through secure-entry connectors:
Resend, Exa, SiliconFlow, Z.ai, Gonka, Agnes, TinyFish, Diffbot,
Linkup, You.com, Speechmatics, Requesty, Soniox. Connector proof is
not app-runtime proof: James still pastes each key into Vercel
`magic-of-ai-api` Production env (never chat), then redeploy.

## Env names (canonical; paste these)

| Provider | Env | Routing |
|---|---|---|
| Resend | `RESEND_API_KEY` (+ optional `RESEND_FROM`) | Password-reset fallback behind Brevo SMTP, incl. on SMTP failure |
| Exa | `EXA_API_KEY` | Search fallback (lite) |
| SiliconFlow | `SILICONFLOW_API_KEY` | Gateway text, free-model allowlist only |
| Z.ai | `ZAI_API_KEY` | Gateway text, free Flash allowlist only |
| Gonka | `GONKA_BROKER_API_KEY` | Gateway text, free-model allowlist only |
| Agnes | `AGNES_API_KEY` | Gateway text fallback, `agnes-3.0-flash` only (terms unstated) |
| TinyFish | `TINYFISH_API_KEY` | Search + fetch fallback (free, first) |
| Diffbot | `DIFFBOT_TOKEN` (alias `DIFFBOT_API_KEY`) | URL extract/fetch fallback |
| Linkup | `LINKUP_API_KEY` | Search fallback, depth pinned `fast` |
| You.com | `YDC_API_KEY` (alias `YOUCOM_API_KEY`) | Search fallback, finite credit last |
| Speechmatics | `SPEECHMATICS_API_KEY` (+ optional `SPEECHMATICS_REGION=us1\|eu1`) | STT fallback after AssemblyAI/Deepgram |
| Requesty | `REQUESTY_API_KEY` | Gateway text, zero-priced allowlist only |
| Soniox | `SONIOX_API_KEY` (+ `SONIOX_METERED_ENABLED`) | STT fallback ONLY behind metered opt-in |

## Spend guards (no spending, no paid routing)

- LLM adapters (SiliconFlow/Z.ai/Agnes/Gonka/Requesty) refuse any
  model outside their catalog-verified free allowlist
  (`FreeModelsOnlyAdapter` in `core/providers.py`).
- Linkup depth is pinned to `fast`; deeper paid depths never auto-route.
- Soniox is metered (~$0.10/audio-hour, no recurring free tier): key
  presence alone never routes it. Routing requires explicit
  `SONIOX_METERED_ENABLED=true` (confirmed credit / spending approval).
- Search chain preserves finite credits: TinyFish (free) → Exa
  ($10/mo resets) → Linkup ($20/mo) → You.com ($100/60d), behind
  Tavily/Jina/Serper in R&D, idea, and search-knowledge cores.
  Diffbot extracts known URLs (not query search) via `fetch_url_chain`.
- STT chain: AssemblyAI → Deepgram → Speechmatics → Soniox (opt-in)
  → OpenAI Whisper. AssemblyAI failure now falls through instead of
  blocking later fallbacks.

## KeyForge / health / registry

All 13 have catalog + registry + brain key-health entries with real
live testers (cheap list/models/search-1 probes; Speechmatics/Soniox
probes spend no STT credit). Z.ai and Soniox were missing from brain
key-health; Soniox was missing everywhere. Presence-only status
removed for the verified set. Alias pairs count as configured with
either name; optional vars never block "configured".

## Tests

`apps/api/tests/test_verified_providers_dec20.py` (mocked HTTP):
adapters/parse, chain order, Soniox guard, STT flows, LLM allowlist,
Resend-on-SMTP-failure, voice status. No live calls, no charges.
