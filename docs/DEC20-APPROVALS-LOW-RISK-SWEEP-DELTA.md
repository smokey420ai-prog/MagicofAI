# Dec 20, 2026 — Approvals: low-risk bulk sweep (Task A)

Owner direction Dec 20, 2026 23:48 EST: approve everything pending
within the hard bounds. Hard bounds unchanged: no spending/paid
services, no credentials, no auth/billing/security/financial changes,
no data deletion, no public publishing; pricing $5/$10/$20/$50,
no-refunds, free/cloud only, owner-only internals.

## Mechanism found (already in code)

- `approval_items` table + owner board: `GET /owner/approvals`,
  `PATCH /owner/approvals/{id}` (approve executes via
  `core.approvals.decide_approval`, reject discards, already-decided
  items 409 and never re-execute, every decision audit-logged +
  owner notified).
- `GET /rd/approvals` + `POST /rd/approvals/{id}/decide`: queue view;
  upgrade proposals are intentionally two-step here (decide, then
  apply from Research & Upgrades) — the web UI says so.
- Seed queue `APPROVAL_SEED_QUEUE` (18 items) enqueued once each by
  the bug sweep (`ensure_seed_approvals`, deduped by title in any
  status, so rejections are never re-queued).
- `execute_approved_unexecuted`: executes approved-but-unexecuted
  items; never approves pending ones.
- Risk policy `core.risk_policy` + upgrade-proposal bounds
  (denylist, explicit-approval paths, hard-bound tripwires,
  pre-approval window Dec 7, 2026 – Mar 7, 2027).

Local Postgres was unreachable from this VM (known wipe), and prod
Neon credentials are a hard bound, so live pending rows could not be
listed directly. The sweep therefore runs inside the app itself:
the bug sweep (workforce cron tick) now calls it after seeding, and
the owner can trigger/preview it at
`POST /owner/approvals/approve-low-risk` (`?dry_run=true` previews).

## What the sweep approves (provably low-risk only)

`core.approvals.approve_low_risk_pending` +
`classify_bulk_eligibility`, fail-closed. Eligible shapes only:

- `kind=idea`, `risk=low`, no hard-bound topic/flags — approval only
  queues a Builder build task (code still stages through Code
  Factory + upgrade-proposal bounds; nothing deploys/publishes).
- `kind=bug_fix` in a low fix class (copy/catalog/additive/
  non_breaking), risk low — approval only queues a fix task.
- `kind=upgrade_proposal` clearing `requires_explicit_approval`
  entirely (window active + test gate passed + no explicit-approval
  path + no hard-bound tripwire) — the same bar `maybe_auto_apply`
  already used.

Of the 18 seed items, exactly one is bulk-eligible:
**"Nova: GOD AI Project Timeline + Continuity Guardian + Runtime
Director"** (low-risk idea). It approves on the next bug-sweep /
workforce cron tick after deploy, or immediately via the endpoint.

## What stays pending (blocked from bulk, per-item owner decision)

- Cycle 4 / Cycle 5 free-tool signups — risk says "low" but they need
  James to create accounts and paste keys into Vercel (credentials).
- All medium/high seeds: account-wide preferences API (schema),
  Gody expression pack (license), delete voice-clone endpoint
  (auth + deletion), creator storefronts/seller payouts (financial),
  auto-moderation threshold, Jamendo licensing + social linking,
  web-push VAPID keys (credentials), public creator profiles
  (publishing/privacy), offline queue policy, Nominatim/RAWG/
  MyMemory terms decisions, Blueprint A/B/C policy + social
  publishing + marketplace launch.
- Any `promo_publish`/`external_publish` (public publishing — promo
  rows carry `risk=low`, so kind is checked before risk), `payout`/
  `withdrawal`/`money_movement`, `refund*` (no-refund policy),
  `paperwork` signing, `code_change` staging, `workforce_task`
  (queued as risk=high), `security_finding`, `healing`, and any
  unknown/generic kind with no provably low-risk executor.
- Anything with hard-bound payload flags, `amount_cents > 0`, a
  blocked risk-policy classification, or hard-bound words
  (credentials/keys/signups/auth/billing/security/financial/payout/
  refund/stripe/pricing/spending/delete/publish/public/license/tax/
  privacy/migration/…) in its title/detail/pitch.

Each still-pending item is returned with its reasons; nothing is
rejected or deleted by the sweep.

## Fixes made

1. **No bulk mechanism existed** — approving "everything low-risk"
   meant clicking each Approval Button. Added the sweep above,
   wired into `run_bug_sweep` (so it runs on the existing workforce
   cron tick, no new cron config) plus the owner-only endpoint.
2. **Generic approvals faked execution** — unknown kinds returned
   `executed: True` with no executor. Now `executed: False`,
   `action: "generic_recorded"`, approval recorded only. Voice-talk
   test now approves a real idea so `executed: True` is genuine.
3. **Hard-bound text scan missed plurals** — "signups"/"keys" slipped
   past the first version (caught by the new test); patterns now
   cover plurals and verb forms.

## Tests

`apps/api/tests/test_approvals_bulk.py` (new): seed-queue
classification (only Nova eligible, other 17 pending), endpoint
approves a low idea and leaves promo/payout/signup/medium/generic/
refund pending, idempotent re-sweep, honest generic execution,
owner-only endpoint. `test_workforce.py` updated for the honest
generic semantics.
