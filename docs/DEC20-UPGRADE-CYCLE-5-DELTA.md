# Upgrade Cycle 5 — more free tools, approved items, Launch Kit, KeyForge zero-orphan, character options (Dec 20, 2026)

Owner: one more upgrade cycle; find ALL free tools and wire them in;
do everything approved; upgrade all features/skills; add new
features/skills; connect KeyForge + all keys everywhere; expand
Character Forge / Companion Maker / Avatar Maker.
Free/cloud only; Groq/SambaNova/NVIDIA/Pexels/Freesound/DeepL stay
out. Pricing unchanged ($5/$10/$20/$50, 7-day trial, Studio
everything, owner free). No refunds. Gody realistic, never 3D; voice
option 1 license-gated, unshipped. Rides the 4:05 AM batch deploy;
no Vercel slots burned; NOT live until that deploy + verify.
This workspace has no `.git`, so no commit/push was possible from
here — changes are in the working tree for the established sync.

## Free tools: catalog 20 → 56 (`core/free_tools.py`)

### Keyless, live now (+23, total 34)
Maps/calendar: Nominatim geocode (ODbL credit, 1 req/sec whole app,
moderate use only; Geoapify key = scale path), Nager.Date holidays
(commercial terms unstated, labelled; v3 EOL Jan 31, 2027).
Health/nutrition: Open Food Facts (ODbL), openFDA drug labels
(reference only, not medical advice).
Research/knowledge: PubMed (NCBI), OpenAlex (CC0; keyless shares a
daily IP budget, optional free `OPENALEX_API_KEY` = own budget),
Hacker News (Algolia), Internet Archive, GBIF species.
Code: Stack Exchange (CC BY-SA), npm search, PyPI lookup (package
licenses are per-package).
Utilities/design/media: QR code goQR.me (commercial OK, static
only), The Color API palette, Iconify icon search (per-set licenses),
Openverse CC media (commercial-license filter on, attribution kept,
anonymous 20/min + 200/day), TVmaze (CC BY-SA), MusicBrainz (1/sec).
Data/crypto: sunrise-sunset, USGS earthquakes (public data),
mempool.space Bitcoin fees/price (reference, not trading advice).
Moderation/NLP: PurgoMalum profanity filter (word-list first pass),
local_text_nlp (own code, no network: sentiment/readability/
keywords/extractive summary, labelled heuristic estimates).

Live-verified Dec 20, 2026 from this machine (1 bounded call each):
20 of 24 returned real results (Nominatim, Nager, Open Food Facts,
PubMed, Hacker News, Stack Exchange, npm, PyPI, QR PNG, Color,
Iconify, sunrise-sunset, USGS, openFDA, TVmaze, PurgoMalum, local
NLP, mempool, Internet Archive, GBIF). Honest failures: OpenAlex
429 (shared keyless daily IP budget used up — optional key added),
Openverse 429 (anonymous throttling on shared IP), MusicBrainz 503
(server busy, retry), Stooq 404 + JS bot wall → moved to
catalog-only/rejected, never routed. Nothing faked.

### Key-pending free signups (+3, total 9; honest stub without key)
NASA APOD (`NASA_API_KEY`, free 1,000/hr; legacy endpoint retired
Dec 2026, adapter uses new science.nasa.gov endpoint — verify with
James's key), OpenAQ air quality (`OPENAQ_API_KEY`, CC BY), USDA
FoodData Central (`USDA_FOODDATA_API_KEY`, public domain).
Keys into Vercel env, never chat. Approval item queued.
(OCR.space + Pixabay already wired in `free_providers.py` — not
duplicated.)

### Catalog-only / rejected — never routed (+10, total 13)
ip-api.com (free = non-commercial), OSRM demo (testing only),
GIPHY (third-party GIF IP, non-commercial posture), Tenor (shut
down Jun 30, 2026), Perspective API (sunsets after 2026, access
requests closed Feb 2026), REST Countries (v5 keyed, free tier
evaluation/personal), LibreTranslate hosted (paid key; AGPL
self-host blocked by cloud-only), FRED (terms forbid AI-training
use + caching; third-party copyrighted series), RAWG (conflicting
commercial terms — confirmation approval queued), Stooq (bot-walled).

Wiring: same catalog/invoke endpoints (creator_tools guard, no
credits); research chain now falls back Wikipedia → DuckDuckGo →
OpenAlex → Hacker News; frontend quick-run adds place search, QR,
CC media, Hacker News, npm, text read; full catalog auto-lists with
✅/🔑/🚫 labels. Fixed endpoints only (no user URLs → no SSRF),
validated params, timeouts, size caps.

## Approved items (James: "do everything he approved")
Checked: repo seeds (all pending by design), local DBs
(`aicol.db` empty; `apps/api/dev.db` 4 pending, `apps/api/aicol.db`
5 pending — zero approved), live prod board read-only
(`GET /owner/approvals` → 401 without owner credentials; never asked
for/used James's password). So no approved-but-unexecuted items were
accessible from here; production approved state lives only in the
owner session/prod DB. Approval already executes at decision time;
Cycle 5 adds `approvals.execute_approved_unexecuted()` — a sweep,
wired into the bug sweep, that executes any approved item lacking an
execution record (audited, idempotent), never auto-approves pending,
money/refund bounds unchanged. On the next owner/bug-sweep run in
prod it will execute anything James approved that only flipped
status. Pending items left for James untouched.

## New feature/skill: Creator Launch Kit
`POST /tools/launch-kit` + `LaunchKitClient` on `/tools`: title →
share QR + color palette + upcoming-holiday promo timing + keyword/
sentiment read + commercial-license media suggestions, saved as an
AiCreation (`launch_kit`) in the Universe. Per-section honest errors
(a dead upstream never fakes a section). Tier:
`creator_launch_kit` Starter+ (Studio inherits everything, owner
free), no credits (free tools only).

## KeyForge + all keys connected (zero orphans)
Before: `IMAGGA_API_SECRET` and `SEMANTIC_SCHOLAR_API_KEY` were read
by code but owned by no registry entry; 29 registry env vars had no
config slot. After: every credential is registered, mapped to the
features it powers (`key_registry.key_feature_map()`; free tools
inherit catalog `connected_to`, catalog-only map to owner catalog
only), and `registry_report` includes per-entry `features` +
`orphan_audit`. Config slots added for all Cycle 5 + previously
missing credential vars; `.env.example` updated.
Audit after: 155 registry providers = 155 KeyForge providers, 206
env vars, 144 config credential fields, 34 code credential reads,
**orphan_count = 0** (enforced by test). Presence/health only, never
values; owner-only gate unchanged.

## Character Forge / Companion Maker / Avatar Maker expansion
No schema migration: new fields persist in existing
`Character.appearance`/`sheet` JSON.
- Styles: +10 presets (3D Render, 3D Anime, 3D Chibi, Realistic
  Portrait, Watercolor, Neon Cyberpunk, Dark Fantasy, Solarpunk,
  Retro 80s, Stained Glass) alongside realistic/cartoon/anime/2D.
  Gody stays cinematic-realistic, never 3D.
- Effects: +4 signature effects (Crystal starter; Gold, Prism,
  Thorn Creator) — 18 total, tier-gated server-side as before.
- Options catalog (`core/character_options.py`,
  `GET /characters/options`): 18 poses, 20 outfits, 12 expressions,
  14 personalities, 16 traits (pick ≤5), 12 voice presets, 12
  companion forms, dimensions, 4 memory styles, catchphrase,
  memory_facts (≤20). Validated on character + companion
  create/update (422 on unknown); art prompts include
  pose/outfit/expression/effect; companion chat prompt uses
  traits/catchphrase; memory_facts seed companion memory.
- Share: companion `is_public` on create/update; character
  `POST /{id}/share` toggles Universe/gallery visibility + returns
  free QR for the share link (in-app only; external posting still
  approval-gated).
- Bug fix: companion update no longer rewrites a 2D companion into
  `companion3d` (mode key preserved).
- Frontend: `CharacterOptionsPanel` on `/companions` lists all
  options with Gody/voice licensing notes. Voice presets are labels
  for the existing voice chain; cloning stays Creator + consent
  gated; Gody voice option 1 unshipped.

## Nova ideas queued (3)
Launch Kit Pro, Companion Memory Journal, Character Pose Sheet
Maker. Approval additions: Cycle 5 signups (NASA/OpenAQ/USDA),
Nominatim scale decision, RAWG commercial confirmation.

## Tests / verification
`test_upgrade_cycle5.py` 11 passed (catalog bounds/exclusions,
never-routed, honest stub, local NLP + validation, mocked adapters,
KeyForge zero-orphan, approved sweep executes-only-approved +
idempotent, Launch Kit tiers, character options/styles/effects,
Nova/approvals, frontend wiring, router Launch Kit + companion
options end-to-end). Regressions: cycles 3+4+5 + key registry +
wiring 48 passed; workforce/round2/cycles 1+2/key-health 31 passed
+ 1 pre-existing ordering failure (`test_approval_seed_queue_
enqueues_once` passes alone; fails when another test seeds first in
the shared test DB — not introduced by Cycle 5). TypeScript clean;
production build clean. Live read-only: API `/health` ok (prod),
web 200, plans endpoint Starter $5/7-day trial (pricing unchanged).
New tools/feature are NOT live until the batch deploy + verify.
