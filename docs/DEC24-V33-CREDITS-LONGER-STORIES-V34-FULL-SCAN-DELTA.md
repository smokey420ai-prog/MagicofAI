# v33 Credits + Longer Stories + HD Detail · v34 Full Scan Again — LOCAL, ready for James deploy approval

Dec 24, 2026. James direction (12:37 AM EST): "don't forget everything
costs credits other than for me and update this descriptions as well…
upgrade everything… finer details… high definition detail on
everything… full scan of everything… every planet, character and
citizen… all quests and all story lines, make sure every planet has
a different story line… then do a full scan again and fix anything…
increase stories, make stories longer, increase little stories for
side quests, increase anything you need increase and improve."

Sequenced after v32 deploy/live proof (live SW flipped to
`v32-2026-12-24-finer-detail-full-scan` during this wave; overlapping
v32 paths were not edited until v32 was live — Royale/Starwire edits
were made, reverted, and reapplied after live proof so a v32 snapshot
could never ship the client credit gate without its server receipt).
Combined release, marker `v34-2026-12-24-credits-longer-stories-full-scan`.
Live remains v32, exactly 1,000,153 base + James additions. Nothing
pushed/deployed; no spending, test charges, keys, HQ sync, count
inflation. Approval: James says "Approve GitHub push and deploy v34".

## 1. Everything costs credits other than James — audit + fixes

Credit-leak audit across action surfaces and descriptions.
**Real leak fixed:** Magic Royale match entry was free ("Drop in —
free"). Now 1 credit shown first, charged on drop-in success via the
shared server receipt (`chargeLocalTool("royale-match")`, new
`royale-match` id in `REAL_TOOL_IDS`), idempotent, locked blocked,
insufficient opens current-world Credit Pack Store via 402 watcher,
failed/blocked uncharged, owner James 0. Copy updated in Royale
client, Royale page metadata, Starwire note.

**Description leaks fixed** (actions that cost credits were described
as free, or paid-plan credits called "free"):
- Features: "talk with their cast free" → entering/talking/quests/
  actions cost credits shown first, owner free; previews free.
- Pricing: "free credits / month" → "included credits / month";
  trial credits labelled trial credits.
- Credits page: "includes free credits" → includes credits +
  everything-costs rule, owner always free.
- Memory/RAG: "Retrieval runs locally and free" → library browsing
  free; memory search 1 credit on success, owner free.
- Search: "local and free" → previews free; internet search 1 credit
  when real sources return, success-only, owner free.
- Makers: "a free daily idea" → daily idea; maker generations cost
  credits shown first, owner free (page + client placeholder).
- HarmonyRouter: Spellcode "Free run" → "1 credit run" (workbench
  already charges 1 via server receipt).

**Free exceptions, plainly stated and parity-locked** web
(`creditPolicy.ts`) ↔ server (`core/credits.py`): sign-in/register/
reset; pricing/FAQ/legal/manual viewing; own balance/account/library
viewing; checkout itself; support; report/block/safety; export/delete
own data; map/search/planet/story previews before entering; ambient
citizen life + living faces; presence/chat/emotes/likes/comments;
favorites/revisits/home-galaxy visits; basic movement/navigation/
accessibility; Free Networks launch click (their content free/
ad-supported there; watching inside Theater costs credits — launch
click kept free as a disclosed exception, never silently charged).
Manual credits chapter rewritten: "EVERYTHING costs credits other
than for James, the owner, who is always free and unlimited…" with
the full exception list, success-only, tier discounts min 1,
insufficient → current-world store.

## 2. Longer stories — every planet a different storyline

New `lib/storyDepthV33.ts` + `components/StoryDepthPanel.tsx`, mounted
on **every planet detail page** (via PlanetDetailPlusPanel, after the
mini-storyline card, core/store order preserved):
- **Main storyline: 8 chapters** (Prologue, Arrival and the Object,
  Rising Trouble, What the Citizens Knew, Midpoint Twist, The Choice,
  Climax, Resolution and Epilogue), each two composed sentences
  naming the planet, genre, places, keeper, object; class-flavored
  (cartoon episode arc, horror chapters, epic game zones, movie
  scenes, TV season, app task arc). Average main story ≈405 words
  (was 4 short beats).
- **Side quest little story: 5 beats** with title, parallel citizen
  chapter, choice and consequence.
- **Citizen mini-quest stories: 3 sampled citizens × 4 beats**
  (home/job trouble → confession → your help → chapter-two hook);
  every citizen seed carries their own.
- Emergent encounter, 3-beat rival/villain arc (diplomacy rewarded),
  Three Hidden Moons echo (never reveals location), story
  fingerprint + signature shown.
- Pools: 14–16 original entries each (places, keepers, objects,
  troubles, twists, choices, climaxes, resolutions, epilogues, side
  beats, citizen troubles/helps/hooks) — combinations astronomical.
- Credits note in-panel: story preview free; playing/talking costs
  credits shown first, success-only, owner free, store on shortfall,
  packs never raise allowance, no refunds.
- **Uniqueness audit (node, compiled lib): 4,000 sampled planets
  across all classes/cartoon/horror/new ranges = 4,000 unique story
  fingerprints, 4,000 unique signatures, consecutive differ
  3,999/3,999, shape asserted (8/5/3×4), 0.036 ms/planet.**

## 3. Finer + HD detail

Story panel carries seeded HD fine-detail lines per planet:
materials, lighting, micro-detail, texture, layered depth/LOD,
character/citizen face/outfit/signature detail. Builds on v28 visual
genome/hero, v30 walkable scenes, v31 finer layers. CPU SVG/CSS,
reduced-motion/data-saver honest, original generated detail +
handcrafted flagships — never claimed hand-authored per planet or
literally "perfect"; near citizens full faces, far crowds summarized.

## 4. Full scan #1 → fixes → full scan #2

Scan #1 (read-only, during v32 deploy): routes vs internal hrefs
(155 routes, missing only API/asset paths), stale counts (none),
TODO/placeholder (none user-facing), secret patterns (only detector
regexes), credit-description leaks (found above), Royale free-entry
leak (found above).
Fixes: §1–§3.
Scan #2 (after fixes): leak greps clean, stale-count greps clean,
backend isolated suites **25 passed** (new v33/v34 6 + v31/v32 7 +
theater/agent 12), web `tsc --noEmit` clean, **production build
passes, shared First Load JS 87.7 kB unchanged**, v33 strings
("longer story of this planet", manual EVERYTHING-costs, royale-match,
v34 marker) present in production chunks + sw.js.

Regression locks: `apps/api/tests/test_dec24_v33_v34_credits_stories.py`
(6 tests): no misleading free-action descriptions, everything-costs
copy present, free-exceptions parity web↔server, Royale gate wired
client+server, story generator shape/pool depth/panel mounted,
version+SW markers together at v34 with 1,000,153.

## Exact file set (22)

New: `apps/web/lib/storyDepthV33.ts`,
`apps/web/components/StoryDepthPanel.tsx`,
`apps/api/tests/test_dec24_v33_v34_credits_stories.py`, this delta.
Edited: `apps/web/components/PlanetDetailPlusPanel.tsx`,
`MagicRoyaleClient.tsx`, `StarwirePrimeClient.tsx`, `HarmonyRouter.tsx`,
`MakersClient.tsx`, `apps/web/lib/creditPolicy.ts`, `lib/manual.ts`,
`lib/version.ts`, `apps/web/public/sw.js`,
`apps/web/app/features/page.tsx`, `app/pricing/page.tsx`,
`app/(user)/credits/page.tsx`, `app/(user)/rag/page.tsx`,
`app/(user)/search/page.tsx`, `app/(user)/makers/page.tsx`,
`app/(user)/magic-royale/page.tsx`, `apps/api/core/credits.py`,
`apps/api/routers/tools.py`.

## Honest limits / next queue

Local only; signed-in phone eyeball is James's final check (longer
story panel on a planet, Royale drop-in charge/owner-free, manual
credits chapter). Generated seeded stories/detail + handcrafted
flagships; LOD honest; not literally perfect — scan/fix waves
continue. Queued: mount Studios/Starquest/My Realm scenes, in-scene
citizen talk/quest loop, more PD TV/open catalog, verified 2160p
Original render, ops dispatch+audit, sync/presence/block E2E,
brain/search/provider depth after James key paste, icon/UI/contrast/
payload sweeps, remaining client-only action receipt sweep.
James-only unchanged: deploy approval, Use AI other Google account,
Vercel keys+R2/B2 (Brave prepay $0), Stripe Connect, HQ sync,
Shopify owner, Gody voice licence, first real charge.
Rules preserved: count 1,000,153, store every planet, allowances/
lockout, no refunds, 90/10 + one-of-one, Sovereign-only finance/
users/revenue/withdrawals, main creation James-only, home 15/3/2,
block invisibility, CPU/free/cloud, legal media/true-4K only.
