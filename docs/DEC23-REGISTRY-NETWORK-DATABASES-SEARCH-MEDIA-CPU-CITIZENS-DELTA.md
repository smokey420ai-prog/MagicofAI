# Dec 23, 2026 evening wave — Registry · Network · Databases · Creation · Oracle Lantern · Media Providers · CPU · Living Citizens

James directions (EST): 6:59 PM keep building all 200,153, bigger database/more
servers/systems, all inside app+website with really good details · 7:01 PM
Multiverse Network system · 7:02 PM users add home-galaxy planets, James adds
main planets/features/skills · 7:03 PM multiple databases so it runs perfectly ·
7:07 PM search engine planet · 7:10 PM image/video providers and tools ·
7:13 PM instead of GPU make it CPU power · 7:15 PM citizens randomize.

## Planet registry (all 200,153 inside)
- Canonical registry `apps/api/core/planet_registry.py`: exactly 200,153 =
  50,153 app/tool (49,725 verified directory + 428 in-app) + 50,000 movie +
  50,000 game + 50,000 TV. IDs `app-tool-{n}` / `movie-{n}` / `game-{n}` /
  `tv-{n}`; every planet has stable `/planets/{id}` detail page.
- Lightweight shard parse + arithmetic search index: cold mixed browse
  ~0.62s local (was ~15.7s via full directory classification), first search
  index ~0.95s, warm detail/search single-digit–tens of ms. Public previews
  expose no directory launch URLs; opening stays behind signed-in 1-credit
  launcher. Browsing/previews free; entering counts allowance once; actions
  credits on success; owner free.
- UX: `/planets` universal mixed browser (search/class/skill/sort/pagination,
  Surprise Jump, favorites/history continue), `/planets/[id]` core-first deep
  page (cast, package panel: deep guide/citizens/quests/mini-game/features/
  skill moons, network card with mixed neighbors/kin/referrals, share link,
  favorite + server sync).
- Audit endpoint: counts exact by class, sampled unique IDs/fingerprints,
  coverage missing=0, directory rows 49,725, in-app slots 428.

## Multiverse Network (`/network`, `core/multiverse_network.py`)
Eight layers: Planet, Character/Citizen, User Social, Creator/Marketplace,
Agent, Tool/Skill/App (Oracle Lantern), Event/News, Ship/Travel.
Deterministic graph: 200,153 planets, 265,009,500+ citizens minimum, 66
skills, 1,801,377 addressable edges (9/planet). Neighbors (mixed + same-genre
kin + skill kin + citizen referrals), cross-class journey planner with lane/
time/credit preview, recommendations, daily events/ticker. Presence
ghost-labelled; block = mutual invisibility only; owner Sovereign/workforce
strictly separate; credits shown first, owner free.

## Multiple databases (honest physical-vs-logical, free/cloud)
`GET /v1/planets/databases` + Network hub section. 11 stores: Identity &
Billing, Planet Registry + sharded catalog, Citizen Brain, Quest/Game, Home
Galaxy, Social/Presence, Marketplace/Creator, Media/Object (R2/B2 pending
James keys — not claimed connected), Network/Events, Ops/Audit/Provider,
Client cache. Physical: Neon Postgres free tier (logical schemas by workload)
+ sharded JSON catalog datasets + in-process index + CDN/SW cache. New tables
(migration 0019): user_planet_state, user_sync_state (versioned, 409 conflict,
tenant-isolated), planet_registry_meta, creation_proposals,
main_multiverse_additions. Money/ownership strong + idempotent; social/feed
eventual; sync optimistic-versioned. No paid DB/server purchases; paid scale
path documented behind owner-spend gate. "Perfectly" = engineered/tested
targets + labelled degraded modes, no absolute guarantee on free tiers.

## Creation rights
- All users: home-galaxy planets 15 capacity / host max 3 / each invited
  co-builder max 2, invite-only, full customization, credits shown/success-only
  (existing `/my-galaxy`), server sync via user_sync_state.
- James only: main planets/features/skills via Sovereign Creation Studio
  (owner assistant page) — draft package → preview → explicit publish confirm
  → registry/Network/Starwire; rollback; audit. Drafts never inflate public
  count; published planet additions extend total beyond 200,153 only by James.
- Everyone else: proposal queue (1 credit on success, owner free), credited if
  adopted, built/published by James's agents. Capability matrix: main creation
  only owner_assistant; user/user_assistant/user_agent/companion/character/
  Gody/anon have no such capability. Studio routes require owner + 15-min
  `planet_main` Sovereign scope; owner-direct without scope = 403 step-up.
- Credit-paid in-planet actions need no owner approval; owner-spend actions
  stop for explicit approval with exact cost + free alternative.

## Oracle Lantern — Search Engine Planet (`/search-planet`, app-tool-50140)
Original coined name, inside the 200,153 (in-app flagship slot; Starwire Prime
remains biggest/news capital). Core first: web + news + images + videos real
modes, cited AI answer + findings, follow-up context, domain filter, source
cards (favicon/domain/snippet, open-source portal, save to collection),
unified internal results across 200,153 planets labelled, related searches,
voice search + spoken answers, private on-device history with delete/export,
saved collections. Provider fabric: Tavily/Jina/Serper keyed lanes when in
Vercel; TinyFish/Exa/Linkup/Brave/You.com/Diffbot key-pending James paste
(Brave prepay $0, auto-reload off); keyless Wikipedia/DuckDuckGo/Hacker News +
stock lanes; degraded labelled; lane status shown (names only). Districts
(Library of Web, News Observatory, Image Nebula, Video Vista, Scholar Towers,
Local Markets, Science Labs, Lantern Dock), featured cast + package panel,
Misinformation Trickster fact-check quest framing, Source Detective mini-game.
Safety: safe-search defaults, no paywall/login bypass, short snippets +
citations, history never sold. Search 1 credit on real sources, owner free.

## Image/video providers + tools (`/v1/media/*`, panel on Oracle Lantern)
Generation router: Cloudflare Workers AI FLUX.1 schnell (10,000 free
Neurons/day; Free plan 429 past allowance, never bills) → Pollinations
Classic keyless (1/45s/IP, ≤768px, small logo; commercial conditional on
model licence) → AI Horde anonymous fallback (nsfw=False/censor; slow;
prompts visible to volunteer workers; kudos give-back caution — fallback
labelled). Stock search keyless: Openverse (anon 20/min, 200/day,
license_type=commercial, attribution; terms reserve future commercial fees),
Wikimedia Commons (per-file CC/PD + attribution), NASA Library (keyless,
credit NASA, no endorsement/logos), Internet Archive (per-item licence —
verify). Unsplash only with UNSPLASH_ACCESS_KEY in Vercel. Rejected honestly:
Pixabay (stored key rejected; fresh only if James chooses), Hugging Face
Inference (free accounts get no inference credits, checked Dec 2026; Spaces =
directory launch/embed only), Stability/Leonardo/Ideogram/Freepik (paid/trial
for app commercial API). Skipped Pexels/NVIDIA/Freesound/DeepL not pushed.
Video: stock search + Starframe animated WebM renderer labelled animated +
open-model Spaces launch/embed; photoreal text-to-video never faked.
Sample proof local: stock image search returned 12 results (Openverse 429
anon labelled, Wikimedia/NASA/Archive served, CC BY 4.0/PD attributions);
stock video returned 8 NASA/Archive/Wikimedia results. Safety block
(NSFW/face-swap/impersonation) 422 uncharged. Image generate 5 credits /
stock search 1 credit on success, owner free.
James key steps: paste UNSPLASH_ACCESS_KEY into Vercel API Production to
activate Unsplash; Cloudflare token+account activate FLUX lane if not already
present; optional free Openverse OAuth + AI Horde registered key raise
limits/priority. Secure entry / own paste only, never chat. No top-ups.

## CPU-first compute (no GPU required)
Brain Core #56 renamed CPU Compute Core (legacy id kept). Routing prefers
browser CPU (Canvas/Web Workers/WASM/WebCodecs/MediaRecorder), serverless
cloud CPU, free provider APIs on their own infra, seeded generation +
indexes/cache/shards. External GPU-heavy models = launch/embed directory
planets only. CPU Studio panel (Oracle Lantern): device capability readout,
Fast 480p/24 · Balanced 720p/30 · Quality 1080p/30 presets, auto-Fast on
≤4 cores/data-saver, Canvas image edit + PNG, Ken Burns WebM render with
progress/cancel + render-time/size proof readout, reduced-motion respect.
FFmpeg.wasm/ONNX WASM queued only where size/licence permit — not claimed
bundled. Honest limit: CPU photoreal video slower/lower-res or external
launch; never claim GPU performance. Local CPU tools free on device.

## Randomized living citizens (every planet)
`lib/citizenBehavior.ts`: seeded RNG per citizen+planet+day+hour-bucket+visit
(coherent/reproducible/auditable; revisits differ). Utility-weighted actions
(work, wander, market, library, teach, hobby, family, socialize, help
neighbor, celebrate, travel merchant/performer, shelter, rest, stargaze)
by personality/mood/job/hobby, day phase, weather (clear/star-rain/nebula-
fog/solar-breeze/meteor-shower/quiet-snow), festival days, friendship,
chapter. Citizen cards show "Now: …" activity + location + mood + dialogue +
emote; crowd-flow strip shows phase/weather/district density. LOD: near
citizens full engine, mid crowd flow summary, dormant summarized — never
billions of simultaneous sims. Ambient life free; family-safe; no stalking.
Audit (5,000 citizens/planet): all 14 action kinds appear with phase-correct
distribution (morning work-led, evening social/market/family, night
rest/stargaze-led); revisit changed activity/location/dialogue for 96–100 of
100 sampled citizens; 5,000 behaviors computed in ~20ms local.

## Verification this wave
- New tests: registry/network/creation 9 passed; media/CPU 5 passed;
  search-engine updated 4 passed. Regressions: credits-everything +
  creator-commission 9 passed; owner-gateway/block/marketplace (after fixing
  pre-existing string-UUID block-check bug in social_safety that broke unique
  buys) passed.
- Web typecheck clean. SW/version v17 registry-network; /update rescue kept;
  public previews /planets + /network; registry BFF allowlist read-only;
  studio proxy owner-only; backend scope enforcement is the hard boundary.
- Honest limits: presence ghost-labelled (no fake multiplayer), R2/B2 +
  16 provider keys + Unsplash pending James Vercel paste, Stripe Connect
  pending, no physical servers purchased, free-tier ceilings apply.
