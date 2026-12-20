# Upgrade Cycle 3 — Dec 20, 2026 (push only, rides batch deploy)

James: keep upgrading everything — app/website, core scanner + core
maker, self-evolving features, all 11 workforce agents, coding agents,
loading screen, and ALL Studios. Free/cloud only, no refunds, Studio =
everything, owner-only internals, no credentials/auth/billing/security/
financial auto-changes, no data deletion, nothing public posted.
Pricing unchanged $5/$10/$20/$50, credits 500/1500/4000/10000,
trial 7 days / 10,000 (verified live). **Nothing in Cycle 3 is live
yet** — it rides the batch deploy with Cycles 1–2. No Vercel slot burned.

## 🔍 Core Scanner (`core/core_scanner.py`, owner-only)
- Unified scan running all 5 detector cores (code-gap, dependency,
  security/health, performance, key) + registry audit of every core
  (META id/method, run/build_code present, unique numbers).
- Severity rollup + 0–100 health score; real findings only.
- Routing: high/critical or sensitive (auth/security/billing/secret…)
  → Approval Buttons (deduped; security detector's own queue not
  double-queued); medium → Builder/Tester fix-proposal tasks (deduped);
  low → report only. Scan recorded to the experience bank.
- Endpoints: `POST /v1/owner/core-scanner/run`,
  `GET /v1/owner/core-scanner/registry` (401 unauthenticated, verified).
- Workforce: Ops seed task + `core_scan` task kind; 🔍 button on
  `/owner/workforce`.

## 🛠️ Core Maker (`core/core_maker.py`, owner-only)
- Scaffolds a new self-contained brain core (META/run/build_code,
  honest scaffold output, next free core number) + matching test file.
- Validates (AST + proposal safety validation), refuses duplicate ids,
  flags sensitive domains, stages as an UpgradeProposal mirrored to
  Approval Buttons. Nothing written live/registered until James
  approves and apply runs the gated path with rollback.
- Endpoint: `POST /v1/owner/core-maker/stage`; `core_maker` task kind.

## 🧬 Self-evolving (`core/self_evolving.py`, owner-only)
- Eval-driven loop: deterministic eval suite → score/regression vs
  last cycle recorded in experience bank; Core Scanner; lessons from
  owner approval decisions (7 days, deduped); regression/failing
  checks → Builder fix-proposal task; memory-bank consolidation +
  growth report. Rollback via existing `rollback_version`.
- Endpoint: `POST /v1/owner/self-evolving/run`; Learning seed task +
  `evolution_cycle` task kind; 🧬 button on `/owner/workforce`.

## 🤖 All 11 workforce agents upgraded
- Per-agent profiles (`AGENT_PROFILES`): skills, tools, personality,
  voice style, memory scope, system prompt — for Builder, Tester/QA,
  Researcher, Designer, Release, Learning, Ops/Health, Promo,
  Finance-watch, Support-drafts, Nova.
- Profiles stored in agent capabilities, exposed in workforce
  overview, exported in agents.yaml, injected into talk-to-agent
  prompts (voice preset still keyed by speaker).
- Roster run verified locally in tests: 11/11 agents run a cycle,
  each completing or queueing honestly under the risk policy.

## 💻 Coding agents (`core/coding_agents.py`, owner-only)
- Quality-ranked FREE code-model routing table (paid providers
  explicitly excluded, spend-safe); `GET /v1/owner/coding-agents/routing`.
- Static patch review: validation, sensitive paths, hard-bound
  tripwires, unsafe eval/exec, secret/debug logging, missing tests →
  clean / needs_work / blocked verdict. `POST .../coding-agents/review`,
  `code_review` task kind.
- Debug classifier (dependency/syntax/database/auth/provider/test)
  → Self-Repair plan; auth errors approval-required.
- Patch staging reuses UpgradeProposals (review gate first, approval,
  test gate on apply, rollback). Blocked patches never stage.

## 🎨 ALL Studios audit + fixes
- **Tier bug fixed:** Wallpaper Maker locked Pro/Studio out of
  Creator features (`tier === "creator"` check). New shared
  `lib/tier.ts` rank helper; `atLeastTier(tier, "creator")` includes
  trial/creator/pro/studio/owner. Backend feature sets verified as
  supersets (Starter ⊆ Creator ⊆ Pro ⊆ Studio ⊆ Owner), Studio
  includes TV/movie/video/audiobook/CGI/crypto/3D companions.
- **Studios hub rebuilt:** was 10 links, missing half the studios.
  Now grouped catalog of 24 surfaces (TV, movies, video, stories,
  comics, cartoons, audiobooks, image, CGI/3D, wallpaper, phone,
  makers, music, voice, characters, avatar, companions, 3D/2D
  companions, worlds, games, crypto paper, learning, app builder).
- **Real studios controls:** aspect presets (1:1/4:3/16:9/9:16 wired
  to real generation sizes), negative prompt, story genre + length
  (flash/short/chapter wired to backend), Download / Open Universe /
  Regenerate actions. Honest unavailable errors kept; everything
  saves to Universe.
- Live sample check (pre-batch): studio/maker API endpoints exist and
  are auth-gated (401 unauthenticated); studio pages redirect to
  sign-in (307) as expected; plans/health 200.

## 🐉 Loading screen (wizard on dragon) fixed + epic
- **Flash bug fixed:** repeat-visit splash rendered server-side then
  hid after hydration. Inline pre-paint script now adds `splash-seen`
  to `<html>`; CSS hides the splash before first paint.
- **Timing:** min ~900ms so the flight reads, fades on window load,
  hard cap 1.8s; reduced-motion 400ms static hold.
- **Route transitions:** added `(user)/loading.tsx` and
  `(owner)/loading.tsx` (only root existed, so in-app transitions
  often showed nothing).
- **Epic:** mid parallax star layer, shooting star, breathing
  nebula glow behind the dragon — transform/opacity only, all
  disabled under `prefers-reduced-motion`.
- **Fast:** asset preloaded (`rel=preload`, fetchPriority high),
  84 KB WebP 1100×734 (live asset verified 200), correct intrinsic
  size attrs, async decoding.

## ♿ Look / speed / SEO / errors (general audit)
- Skip-to-content link + `#main-content` landmarks (user/owner/home),
  44px touch targets on coarse pointers.
- `global-error.tsx` root-layout fallback (own html/body, inline styles).
- three.js lazy-loaded on 3D companions (dynamic import, loading
  status); lazy/async images in chat creations + background picker.
- Landing JSON-LD SoftwareApplication with exact $5/$10/$20/$50
  offers, no fake ratings/reviews.
- API: GZip for large JSON; honest 500 handler (no stack/internals
  leak, retryable message). HTTPExceptions untouched.

## 💡 Nova — 3 new ranked ideas (Approval Buttons)
Weather-Reactive Galaxy (low/medium/low) · Story-to-Audiobook one-tap
full cast (medium/high/low) · Companion Memory Timeline
(medium/medium/low). Seeded in `_SEED_IDEAS`, deduped by title.

## ✅ Approval queue (higher-risk, never auto-applied)
Added: Web push notifications (VAPID = credentials + schema),
Public creator profile pages (privacy policy first), Offline creation
queue + sync conflict policy. Prior Cycle 1–2 items remain.

## Verification
- New `tests/test_upgrade_cycle3.py`: **14 passed** (a11y/loading,
  JSON-LD, gzip/500/pricing, scanner, core maker, self-evolving,
  coding agents, 11-agent profiles + roster run, studios/tier).
- Regression separate runs: workforce 10, cycle2 7, wiring 11 passed.
- Web `tsc --noEmit` clean; proxy contract 345 paths, 0 failures.
- Production `next build` clean in scratch copy (87.8 kB shared).
- Live current (pre-batch): API `/health` ok/prod; plans
  500/1000/2000/5000¢, credits 500/1500/4000/10000, trial 7d/10000;
  home 200, dragon asset 200. Cycle 3 NOT live yet.

## Deploy
Push only, rides the batch deploy. After deploy verify: workforce
🔍/🧬 buttons return health/eval results, splash shows once per
session with no repeat flash, route transitions show the dragon,
studios hub lists all 24, wallpaper Creator sizes unlocked on
Pro/Studio, approval/Nova seeds appear after a sweep/Nova run.
