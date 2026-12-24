# v35 — Keyless Free AI Everywhere + 4K HD Detail (Dec 24, 2026)

James direction (12:43–12:49 AM EST): "Use other AI besides Google
account use free AI all over the internet… full AI… free AI
systems" + "try to make it where there's no keys that I need to
put in for them new AIs" + "You can use AI tools and different AI
apps without keys to fully make my app and all features and skills
and website reliable and look the way I want it to and function
the way I want it to" + "Make it 4K HD detail."

**Zero new keys for James.** Every NEW system below is keyless:
official/public keyless endpoints within terms, browser CPU,
Magic's own deterministic seeded systems. No signup/card/top-up,
no token harvesting, rate bypass, account sharing, or scraping
private/demo endpoints. Existing installed lanes remain labelled
existing-key; the prior verified-key paste queue is unchanged and
NOT expanded — the app is fully functional without it. Sequence:
local verified on top of v34 tree; deploy only on James's
"Approve GitHub push and deploy v35" (and after v34 live proof).
Base universe unchanged: exactly 1,000,153 planets + James-published.

## What was wired

### Keyless AI fabric (backend)
- `apps/api/core/keyless_ai.py` (new): single source of truth —
  capability matrix (keyless-new vs existing-key vs rejected),
  routing tiers, NEVER_AUTO_ROUTE set, Google/Gemma/NVIDIA
  upstream filter, in-process circuit breaker (3 failures →
  120s rest, half-open probe), capability-coverage map for every
  surface family. `new_keys_for_james: 0` asserted in tests.
- `providers.py`: **Kilo Gateway anonymous :free** and
  **Pollinations Classic text** now ON BY DEFAULT — no key, no env
  flag James must set (`*_ENABLED=false` is the only off switch).
  Kilo anonymous sends NO Authorization header (gateway 401s any
  carried key); only `:free` non-Google/non-NVIDIA models pass the
  guard. Pollinations only keyless Classic models (`openai`,
  `openai-fast`); past-limit 402 falls through, paid x402 never used.
- `gateway.py`: ordering is lane-tier first — Cloudflare (existing)
  → OpenRouter free (existing) → **Kilo keyless** →
  **Pollinations keyless** → prior-queue keyed (only if already
  pasted) → **Gemini last, labelled fallback only** (quality can
  no longer make Google win). Trial/finite-credit/ad-funded/
  research-logging/license-barred/unverifiable lanes never
  auto-route even if a key exists: Cerebras, AIHubMix, Agnes,
  Kado, FreeInference, GrexLabs, LLM7, Scaleway, Inception, Qwen
  DashScope, Fireworks, Baseten, Friendli, Vercel AI Gateway
  credit, SEA-LION, Cohere, NVIDIA, HF inference, paid-only.
  Circuit-open lanes are skipped; results recorded per lane.
  Failure/stub never charged (existing success-only rule kept).
- `assistant_brain.py`: Fast mode order Cloudflare → OpenRouter →
  Kilo → Pollinations → Gemini (was Gemini first).
- `brain_research.py` / `search_engine.py`: Tavily → verified
  chain (Exa/Linkup/TinyFish/Brave/You.com if pasted) → Jina
  (non-commercial, demoted last) → Serper (Google results,
  demoted last); keyless floor **Wikipedia + Hacker News** with
  citations, degraded labelled, no source = no charge.
  **DuckDuckGo Instant Answers removed from auto-routing**
  (archived API rules: commercial use needs DuckDuckGo approval)
  → `license_hold`, catalog only. Brave before Serper in
  news/image/video modes; keyless stock lanes unchanged.
- `routers/tools.py`: receipt ids `keyless-planet-ai` and
  `hd-poster-export` (1 credit on success, owner 0, idempotent,
  locked blocked, insufficient opens current-world store).

### Keyless AI everywhere (web)
- `lib/keylessAi.ts` (new): Magic original on-device CPU AI —
  extractive summary, keywords, mood, readability, hashing
  embeddings + cosine semantic rank, language guess, moderation
  pre-check flags, browser speech capability/read-aloud. Zero
  dependencies, nothing uploaded, works offline, labelled
  deterministic/extractive — never a frontier-LLM claim.
- `components/KeylessAiPanel.tsx` (new) mounted in
  `PlanetDetailPlusPanel` → **every planet detail page**: summary/
  keywords/mood run 1 credit shown first success-only (owner
  free); read-aloud free accessibility via on-device speech.
- `lib/providerHealth.ts` + panel: Kilo/Pollinations-text/
  browser-CPU keyless lanes added; Gemini relabelled last
  fallback; **Cerebras/AIHubMix/Soniox → rejected, env names
  removed so they leave James's paste checklist** (trial-after-
  card / top-up unlock / metered — research Dec 24, 2026);
  remaining key-pending lanes reframed "prior queue only, app
  works without it"; summary counts rejected; "zero new keys".
- `lib/manual.ts`: new chapters "Keyless free AI everywhere — no
  keys to put in" and "4K HD detail — what the labels really
  mean"; manual v3. Credits chapter unchanged (everything costs
  credits other than James, plain free exceptions).

### 4K HD detail
- `lib/hdDetail.ts` (new): render tiers 480 (854×480) / 720 HD /
  1080 Full HD / **2160 4K UHD (3840×2160)**; `pickRenderTier`
  adaptive by cores/memory/data-saver/battery/screen (phones
  never default to 2160); `verifyDimensions` (4K claim only at
  measured ≥3840×2160); `resolutionLabel` kinds native-4k /
  rendered-2160 / enhanced / hd / resolution-independent;
  `renderHdPoster` seeded layered canvas renderer (nebula,
  star sparkle, continent + texture speckle + city lights,
  terminator, atmosphere rim, ring, moons; ship hull panels/
  windows/engine glow; portrait medallion; theater marquee
  bulbs/curtain folds; parallax ridge, vignette) with micro-
  detail density scaling by tier; `hdDetailLines` content detail.
- `PlanetVisualHero.tsx`: resolution-independent label, tier
  picker (adaptive default), **Export HD/4K poster** button —
  renders at real pixels on-device CPU, charges 1 credit only
  after successful render (owner 0), downloads PNG, reports
  measured dimensions + honest label; collapsible "4K HD fine
  detail here" lines. SVG hero remains preview-free.
- Theater unchanged truth: native 4K badge only verified full
  2160p source/stream (Sintel; legal catalog 13, true 4K 1,
  Originals 8 playable, Free Networks 14 launch-only/inside as
  before); frame proof ≠ film badge; enhanced/HD labelled.
- Version/SW: `v35-2026-12-24-keyless-free-ai-everywhere` in
  `lib/version.ts` + `public/sw.js` together; label carries
  zero-new-keys + 4K honesty summary; count 1,000,153 unchanged.

## Research matrix (Dec 24, 2026, condensed; full rows in keyless_ai.py)

Keyless-new, wired: Kilo anonymous :free (~100–200 req/hr/IP,
send no key, free models may log/train upstream → no private
data, Google/NVIDIA upstreams filtered) · Pollinations Classic
text/image (1/45s/IP, ~100 replies/day, ≤768px + logo, prompt in
URL/public cache, commercial conditional on model licence) ·
AI Horde anonymous (volunteer queue, lowest priority, workers
can see prompts, paid services must give back ≥ kudos — labelled
slow fallback only) · Wikipedia + Hacker News keyless floor ·
Openverse/Wikimedia/NASA/Internet Archive stock (licence +
attribution per item) · browser speech (TTS on-device; some
browsers' recognition is vendor-cloud, opt-in mic, labelled) ·
browser-CPU deterministic AI + seeded world/story/citizen
engines (Magic original, offline reliability floor).

Existing-key, remain labelled: Cloudflare Workers AI (10,000
free Neurons/day, 429 past allowance on Free plan, never bills;
keep Free plan, no prepaid/unified billing) · OpenRouter free
router (daily free quota, never top up; upstream terms vary,
serving model labelled; our alternates filter Google/NVIDIA) ·
Tavily (1,000 free credits/mo, PAYG off) · Unsplash · Gemini
(labelled last fallback; free-tier content may improve Google
products region-dependently) · prior queue (Exa/Linkup/TinyFish/
Brave $0-prepay/You.com/Diffbot/Z.ai/SiliconFlow/Requesty/Gonka/
Speechmatics/Resend + R2/B2) optional, unchanged, not expanded.

Rejected / never auto-route (matrix only, do not sign up/top up):
Cerebras (trial after card) · AIHubMix ($1 top-up unlock) ·
Soniox (metered) · Cohere trial (non-commercial) · HF Inference
(no free credits; Spaces launch/embed only) · GrexLabs
(keyless but unverifiable aggregator, opt-in off) · trial/ad/
research lanes · Groq/SambaNova/NVIDIA-direct/Pexels/Freesound/
DeepL (James skipped) · hosted music/photoreal-video free plans
(commercial/download bans → inside = Nebula Songforge CPU WAV
≤60s no singing claimed + Starframe animated WebM, launch-only
directory labelled) · hosted translation (public LibreTranslate
paid key; MyMemory commercial unclear; others card/skipped →
browser Translator where device offers it + language guess).

Capability coverage (keyless lane + fallback per surface) is in
`keyless_ai.CAPABILITY_COVERAGE`: planets/detail/story/quests/
citizens, Theater, studios/tools/makers/80 skills, Oracle
search, Gody/Sovereign/agents, home/ship/avatar/companion,
marketplace/support/moderation, voice summon/speech. Inside =
real keyless API/browser-CPU/deterministic only; external apps
stay launch-only labelled directory planets, original Magic
names, similar-not-exact. Count unchanged — no planet inflation.

## QA proof (local, Dec 24, 2026)
- New `tests/test_dec24_v35_keyless_ai.py`: **12 passed** —
  matrix classes + zero new keys, never-auto set, non-Google
  order, keyless configured with NO env + Kilo no-auth header +
  off-switch, model guards refuse paid/Google models, circuit
  breaker open/recover, gateway tier ordering, search floor +
  demotions, rejected lanes off checklist, planet panel +
  receipts, manual/version markers, 4K tiers/labels/hero/Theater.
- Neighbouring suites updated to v35 truth (supersession noted,
  stricter): more-free-llm, search-engine, v33/v34, verified-
  providers, openrouter-default — combined run **35 passed**,
  then 26 passed on rerun subset after HD additions.
- Node audit (compiled hdDetail+keylessAi): adaptive tier picks
  (saveData/low-battery→480, 4-core→720, 8-core small screen→
  1080, 8-core large→2160); dimension verification (1080≠4K);
  **render proofs 4 tiers × 4 kinds (planet/ship/portrait/
  theater) measured exact pixels**, 2160 label correct; keyless
  summary/keywords/mood/readability/language sample + semantic
  rank + moderation flag — all pass.
- `tsc --noEmit` clean. Production build passes; **shared
  first-load JS unchanged 87.7 kB** (new libs are route-level).
- Not run: live deploy checks (v35 not deployed), signed-in
  eyeball, real Kilo/Pollinations network calls from production
  (shared per-IP quotas; failure fallthrough is the designed
  path), checkout (no test charge, per rule).

## Honest limits
- Keyless hosted lanes are shared-quota, slower, smaller-model,
  best-effort with no SLA; Kilo/Pollinations prompts may be
  logged/public upstream — planet/story/tool content only, never
  private/owner/financial data. Existing Cloudflare/OpenRouter
  lanes carry primary quality; deterministic CPU/seeded systems
  are the always-on floor, labelled extractive/seeded.
- No clean keyless commercial lane exists for neural singing,
  photoreal video, or hosted translation — labelled limits +
  CPU originals + launch handoffs, never faked.
- 4K: in-page art is resolution-independent SVG (screen shows
  its own resolution); 3840×2160 exists as measured poster/frame/
  studio exports and verified Theater sources only. Phones
  adapt 480/720/1080; 2160 export is explicit and may take a
  few seconds on weak devices.
- Prior key queue, Stripe Connect, HQ sync, Use AI other-account,
  Shopify owner, Gody voice licence: unchanged, still James-side.

## Exact file set (23 paths)
New (6): `apps/api/core/keyless_ai.py`,
`apps/web/lib/keylessAi.ts`, `apps/web/lib/hdDetail.ts`,
`apps/web/components/KeylessAiPanel.tsx`,
`apps/api/tests/test_dec24_v35_keyless_ai.py`,
`docs/DEC24-V35-KEYLESS-FREE-AI-4K-HD-DELTA.md`.
Edited (17): `apps/api/core/providers.py`, `gateway.py`,
`assistant_brain.py`, `brain_research.py`, `search_engine.py`,
`apps/api/routers/tools.py`, `apps/web/lib/providerHealth.ts`,
`manual.ts`, `version.ts`, `apps/web/public/sw.js`,
`apps/web/components/ProviderHealthPanel.tsx`,
`PlanetDetailPlusPanel.tsx`, `PlanetVisualHero.tsx`,
`apps/api/tests/test_more_free_llm.py`,
`test_search_engine_dec23.py`,
`test_dec24_v33_v34_credits_stories.py`,
`test_verified_providers_dec20.py`.

## Approval ask
Local verified, NOT live. James: **"Approve GitHub push and
deploy v35"** — after v34 live proof. Zero new keys to put in,
zero spending, no test charges, HQ untouched.
