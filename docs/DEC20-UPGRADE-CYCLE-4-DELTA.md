# Upgrade Cycle 4 — free AI tools connected everywhere (Dec 20, 2026)

Owner: "update upgrade and evolve everything… add free AI tools as many
as you can find for free and connect them to everything… then wire
everything together." Free/cloud only; Groq/SambaNova/NVIDIA/Pexels/
Freesound/DeepL stay out. Rides the 4:05 AM batch deploy; no Vercel
slots burned; not live until that deploy.

## New: `apps/api/core/free_tools.py` (single source of truth)
Catalog + adapters; router, KeyForge, key registry and config read it.

### Keyless, live now (11)
MyMemory Translate (5k chars/day anon, commercial terms not stated —
labelled fallback), LanguageTool grammar, Wikipedia (CC BY-SA),
Wikidata (CC0), DuckDuckGo Instant Answers, Free Dictionary,
Open Library, Crossref, Semantic Scholar, arXiv, Frankfurter FX (ECB).
Fixed public endpoints only (no user URL → no SSRF), timeouts, caps,
honest errors, never faked.

Live-verified Dec 20, 2026 from this machine: Wikipedia, Dictionary,
Frankfurter, Open Library, LanguageTool, arXiv, Crossref, Wikidata
returned real results. MyMemory 429 (shared-IP daily quota already
used), Semantic Scholar 429 (shared keyless rate limit; free key
raises it), DuckDuckGo non-JSON answer → honest empty. All three
fail honestly in-app, never fake output.

### Key-pending free signups (6, adapters wired, honest stub)
Imagga tagging (100/mo, attribution), remove.bg (50 previews/mo),
Photoroom sandbox (watermarked), VoiceRSS TTS (350/day), Brave Search,
LlamaParse. James signs up free, keys into Vercel env (never chat);
approval item queued. LlamaParse upload flow not wired yet — honest
stub even with key, OCR.space/RAG upload remain primary.

### Catalog-only / rejected — never routed (3)
Open-Meteo (free API non-commercial only; paid app = commercial),
ModelScope (non-commercial + Alibaba real-name gate), Chutes.ai
(REJECTED: free tier ended Mar 2026, top-up required).

## Wired together
- `GET /tools/free-tools/catalog`, `POST /tools/free-tools/invoke`
  (creator_tools tier guard, no credits charged — free tools).
- Research chain (`rd_agents`): Wikipedia + DuckDuckGo keyless
  fallback last after Tavily/Jina/Serper/Exa/Firecrawl;
  `research_mode()` now falls back to `wikipedia`, not queue_doc.
- Brain Research Core: keyless Wikipedia/DuckDuckGo findings with
  citations when no keyed search; queue_doc only if they return
  nothing/fail (labelled).
- KeyForge + key registry: all keyed tools presence-only, never values.
- Config env slots for every key-pending/catalog tool.
- Frontend: `FreeToolsClient` on `/tools` — quick-run translate/
  grammar/Wikipedia/dictionary/books/arXiv/FX + full catalog with
  ✅ live / 🔑 key-pending / 🚫 never-routed labels and limits.
  Proxy already allows `tools/` for signed-in users.

## Nova ideas queued
Gody Fact-Check Mode, Multilingual Companion Chat,
Background-Remove Studio.

## Approval queue additions
Cycle 4 free-tool signups (low); MyMemory commercial-terms decision
(medium — keep labelled fallback vs owner-only).

## Tests
`test_upgrade_cycle4.py` 9 passed (catalog bounds, never-routed,
honest stub, mocked keyless adapters, research fallback, KeyForge/
registry, Nova/approvals, frontend wiring, router auth/catalog/422/
stub). Regressions: cycle 3 + wiring + key registry — 37 passed
total with cycle 4. TypeScript clean. Pricing/credits/trial/bounds
unchanged. Smoke test research-mode expectation widened to
queue_doc|wikipedia (keyless fallback is real behaviour now).
