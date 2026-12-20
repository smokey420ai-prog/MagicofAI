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

## LinkedIn free-AI tools — hardwired (James: "hardwire the tools
## into the AI brain and in the AI app and website")

Already in, verified: Gemini, Kilo (keyless lane, flag flipped),
OpenRouter :free, Cloudflare Workers AI, Fireworks starter-credit
lane, Vercel AI Gateway lane ($5/mo free-tier credit, key-pending,
only free-tier models defaulted, never top up).

Hardwired this pass (adapter/routing/evals/UI, honestly labelled):
- **OpenCode Zen**: real lane adapter (`opencode.ai/zen/v1`), only
  $0 free models defaulted (deepseek-v4.1-flash-free, hy4-flash-free,
  big-pickle, mimo-v2.6-flash-free, nemotron-3.5-lightning-free).
  Key-pending: free models also answer inside the OpenCode client
  with no account; API use needs James's free Zen key in Vercel env.
- **Cerebras**: real lane adapter, free-tier models only,
  key-pending — signup requires a payment card, James's decision.
- **Talkd YAML pattern**: `GET /v1/owner/workforce/agents.yaml`
  export + `POST .../agents.yaml/import` validation (definitions
  only, nothing executes), Workforce page download button.
- **Marimo**: `GET /v1/learning/lessons/{id}/marimo.py` reactive
  notebook export + Learning page button (saves lesson, downloads).
- **Unsloth/Axolotl**: `POST /v1/tools/finetune-recipe` generates a
  real LoRA config YAML + run command; Tools page UI. Training
  needs a cloud GPU (free Colab/Kaggle) — labelled, never faked.
- **Open WebUI**: `GET /v1/tools/openwebui-config` connection-config
  export + Tools page button (self-host UI; Galaxy UI stays product).
- **MindsDB pattern**: `POST /v1/owner/tools/analytics-query`
  question → query plan + live counts over Magic of AI's own DB,
  read-only, money_moved:false.
- **Giskard-style evals**: adversarial fail-closed checks in the
  brain eval suite (refund/credential/secret-path blocked, unknown
  kinds approval-gated, local-legacy/Groq never routed,
  OpenCode/Cerebras adapters present key-pending). Evals now 21/21.
- **HackingBuddy defensive**: own-app-only eval checks (owner
  surface present + gated; live 401 anon / 403 user verified).
- **FastRAG pattern**: already in RAG (hybrid BM25 + vector
  rank-fusion); eval-guarded.
- **Groq**: owner-dropped, not added, eval-guarded never routed.
- **Local-hardware legacy** (Ollama catalog, LM Studio, vLLM,
  llama.cpp, GPT4All, FreeToken, BitNet): catalog-only slots,
  cloud-only rule, never routed, eval-guarded.
- Proxy contract now 331 frontend paths, 0 failures; YAML/.py
  downloads pass through the proxy with correct content types.
- Also fixed: dozens of Settings fields in `core/config.py` were
  unindented (module-level, so env keys never loaded into settings);
  all are now real Settings fields.

## 2D character + companion making (any realism)
- Styles: 2d-realistic, 2d-cartoon, 2d-anime, 2d-chibi, 2d-comic,
  2d-painterly, 2d-pixel (`core/styles.py`, character style_preset
  accepts them; sheet works in style).
- Companions gain mode 2d: style picker + appearance/personality/
  voice/effect customization, `POST /v1/companions/{id}/art`
  generates art via FLUX -> Pollinations -> AI Horde free chain,
  saved as AiCreation in Universe; chat + talk-to-talk with memory.
- Characters: `POST /characters/{id}/art` same chain/styles.
- UI: `/companions-2d` page + Sidebar nav + AI Makers card.
  Creator/Pro/Studio (everything)/trial/owner gating server-side.

## Music Studio — real generation live
- `POST /v1/music/generate`: prompt/genre (8)/mood (8)/lyrics ->
  real WAV track composed in-app (chords+melody+bass+drums,
  procedural composition engine `core/music_gen.py`, free/cloud,
  no keys/spending), saved to Universe, play/download via
  creations audio endpoints. Honest labels: not a neural model,
  no singing; lyrics stored as text (spoken TTS labelled spoken).
- Jamendo stock search kept, CC attribution, commercial licensing
  pending label. OpenRouter Lyria not free — never routed.
- UI: Music Studio page replaced demo pipeline with real
  MusicStudioClient (generate/play/download/stock). Talk-to-talk
  via global button. Studio = everything.

## Epic pass — NO DEMOS, real everything, speed
Before (live, Dec 20 ~2:30 AM EST): web home TTFB 0.69s/total 0.81s,
pricing 0.61/0.81s, API health 0.45s, plans 0.56/0.57s.
Demo/mock surfaces removed or replaced with real features:
- Image/Voice/Audiobook/Cartoon/Video/CGI studios: demo pipeline
  replaced with RealStudioClient -> POST /v1/studios/image (FLUX ->
  Pollinations -> AI Horde), /v1/studios/story (free gateway),
  /v1/speech/speak (real TTS). Saved to Universe.
- Stories: demo generator replaced with real story generation.
- Studios hub, Projects, Social, Wallet, Social Maker, App
  Builder: demo/not-connected pages replaced with real hubs linking
  live features (Universe, credits/subscription, promo team).
- Messages: demo conversations replaced with real DM backend
  (conversations/messages tables, block enforcement) + real UI.
- Rewards: invented-points stub replaced with real credits +
  Universe count + creator level.
- Owner overview/revenue/analytics/earnings: mock-figure fallbacks
  replaced with honest unavailable state (no invented numbers).
- Owner flags/agents/moderation/settings: mock-seeded clients
  replaced with real owner endpoint lists.
- DemoBanner redefined as honest live-data-unavailable notice.
- Demo sign-in stays gated off in production (unchanged).
Speed: edge Cache-Control (s-maxage=60, SWR 300) on public
pricing/health/style/music-genre GETs; proxy contract 342 paths.
After-speed + live verification in parent report.
