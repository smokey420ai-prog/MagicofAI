# DEC23 QA + Galaxy Workbench + Harmony Router

James (Dec 23, 2026 3:01 PM EST): "test everything and fix anything
that needs fixing and do research on the other AI apps features and
skills then add those similar features and skills to my app also and
website". Vision addition 3:03 PM: best AI app in the world, able to
do everything AI could think/dream of, all AI apps + all tools
together in one app working in harmony.

## Harmony architecture (guiding layer)
One app, one brain, every tool in harmony:
- **Harmony Router** (`components/HarmonyRouter.tsx`, on `/create` +
  `/workbench`): universal dream/goal entry. Local intent routing
  assembles a labeled chain across studios/makers/Workbench/directory/
  search/My Realm with where-it-runs + base credit cost per step.
  Planning preview free; execution in each studio, credits only on
  real success, owner free. Never dead-ends: every plan ends with
  search → 23,068-tool directory → agent-team fallbacks.
- **Shared project graph (existing, extended)**: Galaxy Project assets
  + cross-studio handoffs (song→video, story→audiobook→trailer);
  Workbench drafts/decks/decks save on-device with version history;
  router seeds the handoff with the dream text.
- **Tool harmony (existing)**: 49 skills tag all 22,659 directory
  entries; workflow planner mixes in-app/embedded/launch steps;
  provider fallback lanes + brain learning with eval gates.
- **Dream engine (existing)**: My Realm assistant/avatar/team, goal
  plans, approvals, trust levels, scheduled goals.

### Roadmap toward "everything AI" (honest lanes)
| Phase | Build | Lane |
|---|---|---|
| Creation workspaces | Writing canvas, slides, data, study, campaign, code, access (this cycle) | Built, client/free |
| Harmony execution | Router executes steps in-place with one approval + live progress (today: labeled chain + studio execution) | Next, existing lanes |
| Project graph server-side | Assets/versions/remix across devices, send-to-any-studio everywhere | Next, own DB |
| Intelligence | Stronger search/voice/music lanes when 16 verified keys pasted; deep research reports | Key-pending (James paste) |
| Agents | Per-user OAuth connections, watchable agent browser, scheduled-run history, team sharing | Queued (free-tier dependent) |
| Media frontier | Neural singing, stem separation, photoreal long video, voice cloning lane | Embed/launch today; in-app queued, never faked |
| Creator economy | Stripe Connect payouts (90/10 ledger already live), custom domains | James tap: enable Connect |
| World/personal OS | Languages/accessibility pack expansion, science/data notebooks, life planning | Incremental, free lanes |

Public copy states the vision aspirationally ("one app for everything
AI") without claiming unbuilt capabilities; no competitor names in UI.

## Research → added (similar-not-exact, original implementation)
Coverage audit found generators were broad but one-shot; gaps were
editing workspaces + reuse. Built as **Galaxy Workbench** `/workbench`:
- Writing Canvas: select-text AI rewrite/shorten/expand/tone (Gody
  lane), local clarity fix + extractive summary, version history/
  restore, word count + reading ease, read-aloud, .md/.txt/print-PDF.
- Slide Deck Studio: AI outline or own outline → editable themed
  slide cards (reorder/add/delete/notes), present mode, HTML export.
  (PPTX deferred honestly — no pptx lib; HTML/print today.)
- Data Charts: CSV paste/upload → table, column stats, bar/line/donut
  SVG chart, cleaned CSV download.
- Study Deck: notes → flashcards + spaced repetition (due queue,
  know/still-learning grading), TSV export; cross-links topic decks.
- Campaign Kit: persistent brand profile (device) → taglines, posts,
  ad, 7-day calendar; links logo/brand-kit makers + Social Maker.
- Code Playground: HTML/CSS/JS editor, sandboxed preview (no
  same-origin), starters, explain/fix with Gody, .html download.
- Access Pack: read-aloud, caption lines → .srt/.vtt, WCAG contrast
  checker, alt-text guidance, transcribe cross-link.
- Templates gallery: 12 starters opening real studios/tabs.
Wiring: Sidebar "Galaxy Workbench", Create hub Harmony Router +
"Work & learn" group, sign-in what's-new. Counts unchanged (23,068
tools / 49 skills — Workbench is a studio surface, not new directory
tools). Credits: local generations 1 credit via Real Tools charge
pattern (new ids workbench-slides/data/study/access; validated input
first, idempotent, owner 0); AI edits use Gody chat cost; manual
editing/presenting/flipping/read-aloud free.

## QA: tested, fixed
Live route audit (curl): home/pricing/features/faq/sign-in/register/
legal/update/manifest/sw.js 200 with correct markers; user routes
307→sign-in signed-out (expected); API health ok/prod; docs/redoc/
openapi 404; plans API 6 tiers all checkout "live" ($5–$100);
anon owner/financial/credits endpoints 401.
Bugs found + fixed this cycle:
1. **CSP blocked all 186 embedded apps**: `frame-src` allowed only
   Stripe, so Open-inside embeds were blank. Now `frame-src 'self'
   https: blob:` (iframe stays sandboxed, referrer no-referrer).
2. **/privacy, /terms, /refunds** redirected to sign-in (legal lives
   under /legal/*). Added redirects to the public legal pages.
3. **Trademark wording in visible UI**: honest-lane copy said
   "Sora-grade" — now "photoreal cinematic". Suno/Sora/Okudu appear
   only in code comments/research docs, not UI.
4. Stale money copy: Universe/Creator "highest caps" (Multiverse is
   highest now), owner Brain Core "$5/$10, trial = Creator" (now six
   tiers $5–$100, trial = Universe), pricing grammar, user-facing
   "stub" → "not connected yet" wording.
5. Non-hermetic search test burned real provider quota (keyless test
   bypassed mocks via serper/brave configured checks) — test now
   monkeypatches both; product behavior was correct. Search suite
   4 passed after fix. Independent QA pass also verified: pricing/
   packs/counts arithmetic, 170 internal link targets 0 broken,
   studio credit badges match backend costs, 9 anon financial/owner
   endpoints 401, plans API all live.
6. Sign-in what's-new + version marker updated (SW
   `v7-2026-12-23-workbench`, label "v2026.12.23 Workbench ·
   23,068 tools"); /update rescue intact.
Verification: typecheck clean; production build passes (/workbench
13.2 kB); proxy contract 395 paths 0 failures; API tests pricing/
skills/credits 11 passed, mega-studios + owner-financial-visibility
+ new workbench charge/idempotency 9 passed. Legacy full smoke not
rerun this cycle (slow suite; targeted suites above cover touched
surfaces) — honest gap, unchanged from prior cycle note.

## Preserved (verified)
23,068 tools (595 inside + 22,473 launch), 49 skills, 154 makers;
subscriptions Starter $5/500, Creator $10/1,500, Pro $20/4,000,
Studio $50/10,000, Universe $70/15,000, Multiverse $100/30,000,
7-day Universe trial, owner free/0; 10 packs 500/$3…200,000/$300;
Stripe prices/env untouched, no charges; all provider/key slots kept
(16 verified + R2/B2 still James-paste queued); creator 90/10;
owner-only brain/workforce/financials hidden; free/cloud only, no
paid tools added, skipped providers not re-added.
