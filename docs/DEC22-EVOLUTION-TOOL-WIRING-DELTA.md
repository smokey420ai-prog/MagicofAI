# Evolution sweep: all tools wired + tested (Dec 22, 2026)

Owner direction: do everything in the app, approve everything that
needs approval (low-risk within hard bounds), work the approval list,
wire all tools into everything (videos, companions, makers, Gody,
workforce, brain), test all tools, upgrade workforce + assistant,
put it all live.

## What shipped
- `core/tool_wiring.py`: single surface derivation + offline audit.
  Every routed tool (74 adapters: 65 keyless live + 9 key-pending)
  is wired to tools/brain/Gody/workforce/makers/studios, plus
  category surfaces (companions 43, video 24, research 37, crypto 8).
- Catalog audit: 387 entries, every entry has distilled skill +
  free equivalent; paid/owner-skipped/catalog-only/unverified are
  slot/catalog only, never routed, never faked.
- `free_tools.catalog()` connected_to now carries derived surfaces.
- Owner-only `GET /owner/tool-wiring/audit`; brain runtime status
  carries surface coverage; eval gate `tool_wiring_387`.
- Workforce: all 20 agents scoped to free_tools + tool_wiring audit
  + 387 catalog (within approval bounds).
- Tools page shows wired surfaces per tool.
- Test isolation fixes: auth rate-limit reset between tests, shared
  owner test password aligned, seed-queue test tolerant of earlier
  bulk approval — combined suites now pass (63 tests) instead of
  429/409 failures.

## Approvals
Low-risk bulk sweep already wired (owner + research pages); hard
bounds (spending, credentials, auth/billing/security/financial,
deletion, publishing, pricing, money) stay per-item. Live approval
execution needs James's owner sign-in tap — not faked here.

## Rules kept
Free/cloud only, no spending, pricing $5/$10/$20/$50/$70 Universe =
everything, trial 7 days, no refunds, owner free, owner-only
internals invisible. 16 verified keys still need James's Vercel paste.
