# Brain Runtime — whole app off the brain (Dec 20, 2026)

James: all users + whole app/website use the providers; brain
learns off the providers; whole app runs off the AI brain; brain
runs off providers + AI tools + non-AI tools. Plus: brain learns
off AI models' skills/features AND non-AI models/tools'
skills/features.

## Architecture
- `apps/api/core/brain_runtime.py` — one user-facing entry
  (`execute`, `execute_parallel`, `public_status`, `skill_sources`).
  Capabilities: chat/text/research/code/plan/eval/image/voice via
  the gateway (all configured providers/models, tier+credit guards,
  charge only on real success), parallel `search` (keyless
  search/knowledge tools fan out via `brain_parallel`), `tool`
  (free AI/data tools), `nonai` (deterministic creator tools).
- `apps/api/routers/brain_runtime.py` — `/v1/runtime/status|
  capabilities|execute|parallel`, signed-in users. Deliberately NOT
  `/v1/brain` (owner-only internals stay hidden server-side + web
  proxy allowlist updated for `v1/runtime/` only).
- `apps/web/lib/brainRuntime.ts` — website/app client.
- Parallel: per-provider free-tier caps + global cap 16
  (`brain_parallel`); batch cap 32; gateway jobs never
  parallel-charged (exact credit accounting).
- Learning: every run records an experience-bank lesson (capability,
  provider/tool, outcome, latency) under the owner account —
  metadata only, never user content. `skill_sources()` enumerates
  AI-model skills (providers/catalog models) and non-AI tool skills;
  `brain_learning.LEARN_SOURCES`/`PROVIDER_SKILLS` now include
  `nonai_creator_tools`, `nonai_data_tools`, `nonai_rules`,
  `nonai_planning`, `nonai_calculators` alongside all AI providers,
  so learn-all distills both. Original work only; no proprietary
  code/weights/credentials. Groq/SambaNova remain excluded.
- Guards unchanged: pricing $5/$10/$20/$50, trial, credits
  500/1,500/4,000/10,000, no refunds, owner unlimited, spend guards
  in adapters (free allowlists; Soniox metered off), no spending.

## Verified
- `tests/test_brain_runtime.py` + `test_brain_parallel.py`: 13 passed
  (capabilities, internals hidden, non-AI through brain, parallel
  timing, learning metadata-only, AI+non-AI skill sources).
- OpenAPI lists `/v1/runtime/*`; live API `/health` ok/prod, web 200
  (pre-deploy build).

## Honest live status
Code in repo working tree; API runtime endpoints go live with the
Dec 21, 2026 ~5:29 AM EST deploy batch, and provider lanes join as
James pastes the 14 verified keys into Vercel (checklist). Existing
surfaces (Gody/makers/studios) already route via gateway/brain;
new surfaces should call `/v1/runtime/*` — migration is additive,
nothing was ripped out.
