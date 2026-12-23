# Dec 23, 2026 — mega-wire, rebuilds, evolution, fix scans

James (~11:51 AM EST): wire all tools + keys together; rebuild; upgrade;
update; fix; full rebuild again; update/upgrade/fix again; full evolution
cycle; more brain cores; bigger motherboard; better brain learning; every
aspect upgraded; full fix scan; upgrade once more; full fix scan again;
make live; show him.

## Honesty bounds (kept throughout)

- The 22,659 external directory tools are NOT API-wired into the app and
  never implied to run in-app. They are wired as a system (tool graph):
  directory <-> categories/skills <-> in-app equivalents (401 catalog,
  makers, studios, Real Tools) <-> search engine <-> brain cores <->
  Gody / user Agent+Assistant Maker / owner workforce (owner-only) <->
  research. External Launch = free/no credits; in-app execution =
  credits only on real success, owner free, tier-gated.
- Keys: only env-configured keys are live in a deployment. The 16
  verified free keys + R2/B2 remain key-pending until James pastes them
  into Vercel Production; everything is env-driven and activates on
  paste + redeploy with no code change. Provider fabric reports
  configured vs key_pending_free truthfully, presence only, never values.
  No spending/top-ups (Brave prepay $0). Paid tools stay out;
  Groq/SambaNova stay out. OpenRouter default `openrouter/free`,
  GLM fallback.
- Pricing $5/$10/$20/$50/$70, credits 500/1500/4000/10000/15000, 7 packs,
  trial = Universe 15,000, no refunds, owner free — unchanged. The two
  queued billing-core fixes were NOT slipped in (still need James's
  explicit approval). Owner-only brain/cores/motherboard/workforce/
  financials invisible server-side; public copy never mentions workforce.

## Stage 1 — wire everything

- New `core/tool_graph.py`: graph summary (23,060 = 401 + 22,659 exact),
  category->skills + in-app surfaces, `recommend_tools`,
  `plan_workflow` (multi-tool plans mixing search / in-app / external
  free / verify steps, each labeled with cost + approval bounds),
  `provider_fabric` (live lanes + 18 verified-free pending lanes incl.
  R2/B2, keyless fallbacks), `quality_guard` (adult/face-swap/paid
  leakage pattern aligned with directory integrity suite; NSFW
  *detection* safety tools and generic uncensored LLMs not flagged),
  `learning_signal` (privacy-safe aggregation, private fields stripped).
- Routes: `GET /tools/graph` (+`?q=` recommendations),
  `POST /tools/graph/plan` (planning free, no provider call/credits),
  `GET /tools/provider-fabric` (owner-only).
- Brain runtime capabilities `tool_graph` + `workflow` for user
  agents/assistants/makers: creator_tools gate, planning free, no quota
  bypass (no provider call); executing in-app steps charges upstream
  only on real success.
- Search engine answers now attach directory recommendations AND
  in-app surfaces via the tool graph.
- Web: directory page gains "Plan it with all 23,060 tools" workflow
  planner (goal -> labeled steps with Launch-free / Open-in-Magic links).

## Stages 2-4 — rebuild / upgrade / update / fix, twice

- Rebuild #1: API test batches + web typecheck. Fix pass #1 found and
  fixed: quality-guard over-flagging (58 generic-uncensored/NSFW-detector
  entries -> pattern aligned to integrity suite, 0 flagged), stale
  65-core copy in owner components, blueprint range test.
- Rebuild #2: full web production build passes (`/tools` 9.74 kB),
  proxy contract 374 frontend paths / 0 failures (new
  `tools/graph/plan` path covered by existing `tools/` allowlist).
- Upgrade/update/fix #2: count surfaces exact (23,060 split on
  home/features/FAQ/directory), directory search unchanged-fast,
  degraded/key-pending states labeled, no stale 65-core copy anywhere.

## Stage 5 — evolution cycle: 65 -> 72 cores, bigger motherboard

Seven NEW functional owner-only cores (#66-72), real code paths in
`core/tool_graph.py` / `core/search_engine.py` / `core/free_directory.py`,
registered in brain_cores registry + blueprint + brain roster:
66 Tool Graph, 67 Search Synthesis, 68 Workflow Composition,
69 Provider Health & Quota, 70 Learning & Eval, 71 Quality & Safety
Filter, 72 Recommendation. Each `run()` verified-green in tests
(quality core sweeps all 22,659 entries: 0 flagged).

Motherboard bigger: `ORCHESTRATION_LAYERS` (core registry, tool graph,
provider fabric, routing graph, health/eval gates, approval bounds,
learning loop, rollback/logging) exposed in owner motherboard status
with core_count 72, tool-graph summary and provider fabric. Plugged-in
count is now 72 (brain + 3 engines + 68 cores #5-72).

Brain learning improved: outcome signals (tool/provider success rates)
aggregate privacy-safely — James full, users anonymous aggregate or
consented pseudonymous only, opt-out contributes nothing, private
content fields stripped and never learned; distilled routing/
recommendation knowledge keeps source/license records, original code
only. Workforce wiring unchanged within approval bounds (low-risk
auto; spending/credentials/auth/billing/security/deletion/publishing/
money always explicit approval).

## Stages 6-7 — fix scan, upgrade, fix scan again

- Scan #1: proxy 374/0; counts exact; pricing/packs/trial/no-refund
  copy unchanged; docs closure tests pass; owner separation (provider
  fabric owner-only, motherboard 403 for users in smoke); directory
  integrity (unique/https/free-basis/no adult/no paid); search-engine
  tests; brain-runtime tier/credit tests; credit economy tests;
  workforce/wiring/blueprint tests updated 65->72 (smoke 61->68 cores).
- Final upgrade polish: owner brain/command-center copy 72 subsystems.
- Scan #2 (final batches): mega-wire + directory + search + runtime +
  wiring + workforce + credits + blueprint + docs + OpenRouter =
  62 passed; earlier batches 37 + 39 + 5 passed; web `tsc` clean;
  production build passes; secret scan clean on new files.

## Remaining (James / approvals)

- Paste 16 verified free keys + R2/B2 into Vercel Production to light
  up Exa/Brave/Linkup/You.com/TinyFish search, GLM-4.5-Flash, speech,
  model lanes and storage (checklist in proactivity folder). Until
  then they are honestly key-pending; keyless + already-configured
  lanes carry search/AI.
- Two billing-core fixes still await explicit approval.
- HQ shows 23,060 inside Muse; public link updates only on James's
  Sync tap. HQ not touched in this run.
