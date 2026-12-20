# Dec 20, 2026 — Wire-everything final pass

James: wire everything together end-to-end — every agent/assistant
connected to brain/motherboard, memory banks, KeyForge/health,
talk-to-talk, Approval Buttons, notifications, Universe; every
page/button/endpoint wired; update/upgrade/evolve within bounds;
evals after; fix breaks. Free/cloud only, no paid, no refunds,
Studio = everything, owner-only internals, paper crypto,
approval-gated publishing/money, low-risk policy `core/risk_policy.py`.

## Wiring map (verified this pass)

- **Gody** (`core/assistant_brain.py`): brain front door + memory-bank /
  canon-graph / project recall, maker execution from chat,
  talk-to-talk via global `TalkToTalk` (user + owner layouts) →
  `voice/talk`, `v1/speech/*`.
- **Promo team** Promo/Spark/Orbit/Echo/Lens (`core/promo_team.py`):
  drafts → queue → Approval Buttons (`promo/queue/{id}/approve|reject`),
  nothing posts without owner approval; ads packages ready-to-upload.
- **Companions** (`routers/companions.py`): catalog/CRUD/chat with
  personality+voice+effect+memory; Creator/Pro/Studio/trial/owner.
- **Crypto agents** (`core/crypto_agents.py`): CoinGecko + NewsAPI +
  paper trading only, kill switch, Decimal math; Studio/trial.
- **Workforce 11** (`core/builder_team.py`): Builder, Tester/QA,
  Researcher, Designer, Release, Learning, Ops/Health, Promo,
  Finance-watch (read-only, money_moved:false), Support-drafts,
  Nova Idea Agent. Run-now + brain-cycle cron (2h due-check, daily
  free Vercel tick). Low-risk auto-do per `risk_policy.py`;
  higher-risk → ApprovalItems + owner notifications.
- **Nova** (`core/idea_agent.py`): research chain Tavily→Jina→Serper→
  Exa, ranked ideas → ApprovalItem per idea, low-risk staged Code
  Factory prototype, preference learning from approve/reject.
  NEW: honest seed-idea fallback when no model is connected, so the
  first run always brings ideas (labelled, still approval-gated).
- **Brain 54 cores** (`core/brain.py`, `core/brain_cores/`): #1 brain,
  #2–4 engines, #5–54 cores (`/v1/brain/cores` = 50, overview = all
  54, motherboard `plugged_in: 54`). Motherboard = gateway/routing,
  RAG+canon, memory, NEXUS, KeyForge status, cost ledger, rules,
  cycle. Owner-only server-side (`require_owner`) + proxy allowlist.
- **KeyForge/health** (`core/keyforge.py`, `key_registry.py`,
  `key_health.py`): registry complete (eval-verified), presence/health
  only, never values; Ops + bug sweep consume health.
- **Approval Buttons** (`core/approvals.py`): execute-on-approve
  dispatch (upgrade, promo publish, code release, workforce task,
  idea→Builder, bug_fix, payout recorded-only + passkey path),
  reject discards + learns, 409 on already-decided, owner
  notification on create + decide.
- **Notifications / Universe**: member + system notifications wired
  (welcome, approvals, social, marketplace); Universe Library
  list/duplicate/export (`v1/universe*`).
- **Frontend**: 110 pages, 327 frontend backend paths, proxy contract
  0 failures, every path maps to a real backend route (604 routes),
  no dead hrefs, no direct API-origin browser calls.

## Fixes this pass

- `core/config.py::env_or_setting` crashed on non-string settings
  (`'int' object has no attribute 'strip'`), failing the
  `key_registry_complete` eval (15/16) and the KeyForge registry
  report. Coerces int/bool safely → evals **16/16**.
- Nova seed-idea fallback (above).
- New permanent contract tests `tests/test_wiring.py` (7 tests):
  named-system routes, owner gating for anon+user, workforce 11 incl.
  Nova, promo team 5, brain 50 cores #5–54 + motherboard 54,
  trial-user surfaces, pricing tiers/credits.
- Vercel API env: `KILO_FREE_ENABLED=true` and
  `GREXLABS_FREE_ENABLED=true` set (plain, production; keyless free
  lanes James directed flipping Dec 20). Live on next deploy.

## Verification

- Proxy contract: 327 paths, 0 failures. Route audit: 604 backend
  routes, 0 frontend paths without a backend route (2 regex
  artifacts only). 110 pages, no dead links.
- Evals: 16/16 (234 free models, 0 paid; 153 makers; Studio =
  everything; no credit-refund path; pricing [500,1000,2000,5000]).
- Pricing live-verified: $5/$10/$20/$50, credits 500/1,500/4,000/
  10,000 monthly, trial 10,000 / 7 days.
- First workforce run (local test DB, owner auth unavailable live):
  all 11 agents ran; 8 completed (Tester+Ops bug sweeps, Designer,
  Release, Learning, Promo draft, Finance-watch, Support);
  Builder/Researcher honestly errored "No AI text model connected"
  locally (live has Gemini/free lanes); Nova queued 3 seed ideas as
  ApprovalItems + owner notifications: Galaxy Daily Quest, Gody
  Voice Director, Companion Duets. Bug sweep findings: the
  key-registry eval bug (fixed above) + unconfigured keys locally
  (expected in test DB; live keys installed Dec 19).
- Web `tsc --noEmit` clean.

## Deploy

Correct Vercel format (prior failure): `create_deployment` with the
deployment definition under `requestBody` —
`{teamId, requestBody:{name, project, target:"production",
gitSource:{type:"github", org:"smokey420ai-prog", repo:"MagicofAI",
ref:"main"}}}`. Status/results in the parent report; Vercel free
100-deployments/day limit may gate timing (hit Dec 20 ~1:22 AM EST).

## Needs James

- Six free provider signups (Deepgram first; keys into Vercel by
  James, never chat) — reminder already set Dec 20 late morning.
- Owner-session live proof: sign in as owner, open Workforce +
  Approvals, run-now, approve/reject a Nova idea, talk to an agent.
- Jamendo commercial licensing; social account linking for Promo
  posting; revoke chat-shared Gmail app passwords; re-rotate
  Brevo/AI Horde/Gemini eventually; delete old provider keys.
- First real subscription charge remains the only end-to-end proof
  of live charging (checkout verified unpaid only). No charge made.
