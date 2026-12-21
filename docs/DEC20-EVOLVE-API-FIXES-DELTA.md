# DEC20 Evolve — API P0 Fixes Delta (Dec 20, 2026)

Scope: API P0 fixes only. No push/deploy in this pass (parent pushes).
No spending, no keys in chat, pricing/payouts/no-refunds unchanged.

## 1. Blueprint brain detail is owner-only
- `apps/api/routers/blueprint.py`: every endpoint (ledger, cores,
  skills, nexus, models, GOD plan/QC/continuity/business-quote, and
  all 3-cycle panels incl. owner-metrics) now requires
  `require_owner` server-side, both as a router-level dependency and
  per-handler. Previously the GETs were public and the POSTs were
  any-authenticated-user.

## 2. Paid / commercial provider guards + lane allowlists
- `apps/api/core/providers.py`:
  - `CustomOpenAIAdapter`: `paid_only=True`, `user_routable=False`.
    Unknown-cost endpoint never auto-routes in the gateway.
  - `NvidiaNimAdapter`: `paid_only=True`, `user_routable=False`.
    Prototyping-only terms bar production/user use; excluded from
    gateway routing entirely (owner had skipped NVIDIA).
  - New `BaseProvider.user_routable` commercial guard:
    `ElevenLabsAdapter` (free plan is non-commercial) and
    `CohereAdapter` (trial key is not a commercial licence) are
    `user_routable=False` — owner/demo routing only.
  - Every free-lane adapter (`_make_lane_adapter`) is now a
    `FreeModelsOnlyAdapter` with `FREE_MODELS` = exactly its catalog
    models from `core/free_lanes.py`. Non-catalog (possibly paid /
    trial-burning / card-charging) models are refused with a
    free-only error, for gateway alternates and direct callers alike.
    Trial/card lanes therefore stay fallback-only on allowlisted
    models and can never route an off-catalog model.
- `apps/api/core/gateway.py`: Cohere removed from
  `FREE_TEXT_PROVIDERS`; `_build_candidates` skips `paid_only`
  adapters (existing) and skips `user_routable=False` adapters for
  every non-owner plan tier.
- `apps/api/core/free_models.py`: Cohere removed from
  `REASONING_MODELS` / `CODE_MODELS` picks (catalog entry remains,
  labelled trial).
- Bypass paths closed (same guard, direct callers):
  - `apps/api/core/assistant_brain.py`: Fast mode (a regular-user
    route) no longer lists Cohere (trial) or Cerebras (card lane).
  - `apps/api/core/voice.py`: `synthesize()` direct ElevenLabs TTS
    is owner-only; regular users get free fallbacks or an honest
    stub with a non-commercial-licence explanation.
  - `apps/api/routers/studios.py`: voice/audiobook studio jobs use
    real ElevenLabs TTS only for the owner's own jobs; regular-user
    jobs take the honest stub path.

## 3. Builder team manual status preserved
- `apps/api/core/builder_team.py`: `run_task` no longer overwrites an
  executor's `executed=False` with `executed=True` / `completed`.
  Approval-kind work with no automated executor ends as
  `status="manual"`, `result.executed=False`, `completed_at` unset.
  Approvals dispatch already derives `executed` from
  `status == "completed"`, so it now reports `False` honestly too.

## 4. BRAIN_KINDS cores 55/56
- `packages/db/db_models/brain.py` (source of `m.BRAIN_KINDS`):
  added `universal_creation` and `gpu_cloud_catalog`, so
  `POST /v1/brain/tasks` accepts kinds 55/56. Also added
  `needs_setup` / `unverified` to `BRAIN_TASK_STATUSES` (see §5).

## 5. Brain needs_setup/unverified is never succeeded
- `apps/api/core/brain.py` `run_brain_task`: only `verified-green`
  work succeeds (project) or goes `awaiting_approval` (app scope).
  `needs_setup` / `unverified` / pending / unknown / no-stage runs
  finish with `status` mirroring the verification label
  (`needs_setup` or `unverified`), `verification` preserved,
  `error_detail` recorded, and the Nexus attempt completed as
  `failed` with the verification as evidence. The brain task stays
  re-runnable after setup/verification instead of being closed as a
  success, and the approve endpoint cannot approve it into
  `succeeded` (status gate).
- `apps/api/tests/test_smoke.py`: `_BRAIN_TERMINAL` includes
  `needs_setup`/`unverified`; brain e2e approve flow now asserts
  unverified research is not approvable and verified-green app work
  still approves to `succeeded`.

## 6. .env.example names
- Added empty name-only entries to `.env.example` and
  `apps/api/.env.example`: `CEREBRAS_API_KEY`, `QWEN_API_KEY`
  (DashScope alias slot), `NOVITA_API_KEY` (slot only, never routed),
  `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
  `R2_BUCKET`, `B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_BUCKET`.
  Values belong in Vercel env, never chat.

## Tests
- New `apps/api/tests/test_evolve_api_fixes.py` (8 tests): blueprint
  owner gate on every route, paid/commercial guards incl. gateway
  candidate sets for starter vs owner, lane allowlists for every
  lane, voice ElevenLabs non-user routing, builder manual status,
  BRAIN_KINDS 55/56, brain needs_setup/unverified/pending not
  succeeded (+ verified-green still succeeds), .env.example names
  with empty values.
- Results recorded in the handoff report for this pass.

## Honest limits / follow-ups
- ElevenLabs/Cohere remain owner/demo-only until a commercial
  licence/plan is approved and bought by James; regular-user voice
  falls back to free TTS routes or an honest stub.
- Custom provider slot is status/health-visible but never
  auto-routed until its pricing/licence is recorded and the owner
  explicitly re-enables routing.
- Brain tasks ending `needs_setup`/`unverified` need owner setup or
  verification, then a re-run; they no longer read as successes in
  the owner panel.
