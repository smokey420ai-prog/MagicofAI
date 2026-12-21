# Approval Buttons Upgrade — Dec 21, 2026

Owner-only approval system upgrade: risk tiers, bulk low-risk,
filters/search, audit log, expiry, hard bounds never auto, plus the
approval-triggered build/update/upgrade pipeline with rollback.
No DB migration (tier computed; expiry in `payload.expires_at`).

## Risk tiers (computed, stored `risk` is only a hint)
- `low` = provably bulk-eligible pending item (idea/bug-fix/upgrade
  shapes that pass `classify_bulk_eligibility`).
- `medium` = needs per-item decision, no hard bound detected.
- `high` = hard bound present (kind/flags/amount/text): spending,
  credentials, auth/billing/security/financial, deletion, public
  publishing, pricing, money movement.
- `blocked` = risk policy refuses execution (e.g. refunds).

## Backend (`apps/api/core/approvals.py`, `routers/owner.py`)
- `GET /owner/approvals` — filters `status/kind/tier/q/requested_by/
  hard_bound/bulk_eligible/expiring_within_days`, sort
  `newest|oldest|expiring|risk`, `limit/offset`; every row enriched
  with `risk_tier, hard_bound, tier_reasons, bulk_eligible,
  bulk_reasons, expires_at, expired, days_left, pipeline`.
- `GET /owner/approvals/summary` — pending by tier/kind, hard-bound,
  bulk-eligible, expiring ≤3d, expired-pending.
- `GET /owner/approvals/audit` — created/approved/rejected/expired/
  pipeline/rollback events with titles (filter by item/action).
- `POST /owner/approvals/bulk` — selected-item bulk; approve is
  low-risk-only (hard-bound/medium/high/blocked/expired skipped with
  reasons, stay pending), reject discards pending items.
- `POST /owner/approvals/approve-low-risk` (existing sweep) now
  expires stale items first and reports them.
- `POST /owner/approvals/expire-stale?dry_run=` — expiry sweep.
- Expiry TTLs: promo/money/refund/paperwork/deploy 7d, high 14d,
  medium 30d, low 45d (`payload.expires_at` overrides; legacy rows
  use created_at + TTL). Deciding an expired item marks it
  `expired`, audits, returns 410, executes nothing.
- `create_approval` stamps expiry + computed tier, audit-logs
  `approval.created`. Decisions record `via` channel + tier in audit.

## Approval-triggered pipeline (within bounds)
Approving auto-queues bounded follow-ups and records
`payload.pipeline` + `approval.pipeline_triggered` audit:
- idea/bug-fix: build task (dispatch) + tester eval verification +
  release-checklist draft.
- upgrade proposal applied / code change staged: verify + checklist
  + a gated `deploy` ApprovalItem (explicit per-item approval,
  deduped; never auto-deployed).
- generic/medium: researcher scoping proposal + verify + checklist.
- promo: `gated_no_auto` (published only by the explicit approval;
  no further auto-posting). Payout/withdrawal/refund/paperwork:
  `gated_no_auto`, money never moves from the board.
- Rollback: `POST /owner/approvals/{id}/rollback` restores upgrade
  backups (latest version), cancels still-queued pipeline tasks, or
  locally unpublishes a promo; money/refund honestly refuse.
  Audited as `approval.rollback`. Pipeline is idempotent per item;
  pipeline failure never undoes the owner's decision.

## Frontend
- `components/ApprovalQueue.tsx`: tier summary chips, search +
  tier/kind filters + sort, bulk low-risk bar (select-all/selected/
  all, with confirm; only bulk-eligible cards are selectable),
  tier/hard-bound/bulk/expiry badges, hard-bound/blocked confirm
  warnings, pipeline steps + rollback button in decision history,
  audit-log section.
- `/owner/approvals` page now renders its `Client.tsx` (Owner
  Evolution button was previously dead code) above the queue.

## Tests
`apps/api/tests/test_approvals_upgrade.py` (8 tests): tiers/hard
bounds, filters/search/summary, selected bulk never approves hard
bounds, expiry never executes (410 + sweep), create stamps
expiry/tier/audit, pipeline trigger + rollback, hard-bound pipeline
gated, all new endpoints owner-only. Existing
`test_approvals_bulk.py`, `test_workforce.py`,
`test_owner_evolution.py`, `test_upgrade_cycle5.py` pass; web
`tsc --noEmit` clean. (Pre-existing unrelated failure:
`test_wiring.py` expects an 11-agent workforce; roster is now 20.)

Not deployed/pushed by this pass — coordinator handles deploy.
Pricing/payouts/no-refunds unchanged; no secrets touched.
