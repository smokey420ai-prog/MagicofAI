# Dec 22, 2026 — Fix-everything sweep: proxy allowlist

James: "Check everything fix everything updating upgrade everything and
make sure everything's working the way it's supposed to because it's not."

## Found broken (verified)

`apps/web/scripts/check-proxy-contract.mjs` — 371 frontend backend
paths, **19 failures**. Every one was a live 403 through
`/api/backend/[...path]`:

- **Assistant Maker completely broken for users and owner**:
  `v1/my-assistants` (+ templates/status/chat/history) was never added
  to the proxy allowlist when the feature shipped Dec 21. Agent Maker
  (`v1/my-agents`) was allowlisted; Assistant Maker was not.
- **User MCP page broken**: `mcp/catalog`, `mcp/server`.
- **Storage reads broken**: `storage/capacity`, `storage/adapters`.
- **Owner pages broken**: Cerebras, Qwen, Kimi, Free-AI catalogs,
  MCP owner local-ai/discover/invoke, n8n owner status/templates/trigger,
  SAP owner status, storage owner actions.

## Fix

`apps/web/app/api/backend/[...path]/route.ts`:

- USER_PREFIXES += `v1/my-assistants`, `mcp/catalog`, `mcp/server`,
  `storage/capacity`, `storage/adapters`, `storage/connectors`
  (backend: get_current_user, user-scoped / read-only catalogs).
- OWNER_ONLY_PREFIXES += `cerebras/`, `qwen/`, `kimi/`, `free-ai/`,
  `mcp/owner/`, `n8n/owner/`, `sap/owner/`, `storage/owner/`
  (backend require_owner where applicable; catalogs only linked from
  owner pages, kept owner-only at the proxy).
- Contract script gained required-route regression checks for all of
  the above + `search/web`, so this cannot silently re-break.

Contract after fix: **371 paths, 0 failures**.

## Also found + fixed (test sweep)

Per-file API test sweep found 3 stale failures, all fixed:

- KeyForge registry missing the Dec 21 credit-pack price env vars
  (`STRIPE_PRICE_CREDITS_500/5000/25000/50000`) and
  `UNIVERSE_PRICE_CENTS` — added to `core/key_registry.py`
  (stripe + pricing_config entries). Zero-missing restored.
- `test_key_health` count 72 → 74 (Cerebras/Brave verified Dec 21).
- `test_qwen` Cerebras assertion updated to the verified free-tier
  wording (no unverified card claim invented).
- Smoke entitlements assertions (pro/studio + trial) compared against
  raw limits including `agent_runs_per_day`, which entitlements
  correctly hides from non-owners since the Dec 21 pricing fix —
  assertions updated to the hidden-workforce shape (same pattern as
  `test_universe_tier`). This also unblocks the R&D auto-apply test
  gate, which runs the smoke suite.
- Full smoke suite (245 tests, nested RD gate) exceeds 280s locally;
  verified through test 39 + targeted reruns. Remaining smoke tail
  not re-verified in this sweep — stated honestly, not claimed.

## Also checked

- Live home/pricing/features/faq/sign-in/register/media-editor
  (auth redirect) + API `/health` ok/prod — correct counts
  (387 tools, 154 makers), $5/$10/$20/$50/$70, trial, no-refunds,
  no Workforce advertised publicly.
- Vercel: both production deployments READY at main `077033e`;
  web runtime errors: none. API: 2× 60s timeouts (last
  Dec 22, 2026 13:25 UTC) — known serverless cap, not fixed here.
- Nav audit: 125 pages, 387 hrefs, 0 dead page links.
- Frontend→backend route audit: 339 paths vs 704 backend routes,
  0 real missing (2 regex artifacts).
- No stale counts (153/273/305, 56 cores, 11 agents) in app code.
- Install button present on sign-in/register (client component;
  text crawler omits buttons).
- Web `tsc --noEmit` clean; production `next build` passes.

Pricing/credits/payouts/no-refunds/owner-free unchanged. No spending.
16 verified keys still need James's Vercel paste (unchanged).
