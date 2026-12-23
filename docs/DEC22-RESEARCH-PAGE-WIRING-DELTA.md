# Research side wired + low-risk approvals (Dec 22, 2026)

Owner direction: do all things on the research side inside the app,
wire everything up, test everything, and approve everything on that
page — within hard bounds (low-risk only).

## What was unwired

The owner Research & Upgrades page (`/owner/upgrades`, RdPanel) only
loaded proposals + applied versions. Status, pre-approval window,
queued topics, research runs, the approval queue, and the change log
existed as owner-only API routes but were not shown or actionable on
the page. Proposal rows in `/rd/approvals` were hardcoded
`risk="medium"` with no tier/hard-bound/bulk truth, and there was no
way to approve all low-risk research items from the page.

## What shipped

- `core/upgrade_proposals.proposal_risk()` — intrinsic tier:
  - **low / bulk-eligible**: proposed, test gate passed, no
    safety-bound violations, no explicit-approval path
    (auth/billing/financial/publishing), no hard-bound content
    tripwire (deletion/spending/publishing/credentials), no file
    deletion, evolution scores not blocking.
  - **high / hard-bound**: any of the above hard items — explicit
    per-item owner approval only, never bulk.
  - **medium**: gate not passed, scores block, or already decided.
- `proposal_out` + `ProposalOut` carry `risk_tier`, `hard_bound`,
  `bulk_eligible`, `risk_reasons`; `/rd/approvals` proposal rows use
  the same truth.
- `POST /rd/approvals/approve-low-risk` (owner-only): approves every
  low-risk proposed proposal (approval only — apply stays the
  separate explicit step), then runs the shared low-risk sweep for
  other provably low-risk pending approval items. Hard-bound/medium/
  gate-failed items stay pending with reasons. Idempotent.
- RdPanel now wires: research status + pre-approval window + queue
  counts, "Approve everything low-risk on this page" (confirm step),
  queued topics, recent research runs, change log, and per-proposal
  risk badges/reasons — alongside the existing run-research,
  queue-topic, approve/reject/apply/rollback, and versions.

## Verified

- Live before change: API `/health` ok/prod; `/rd/*`,
  `/v1/brain/research-stream`, `/v1/brain/learning/research`,
  `/search/web` all 401 unauthenticated (routes exist, owner/user
  gated); web `/owner/upgrades` redirects to sign-in.
- Tests: `test_research_page_wiring.py` (risk tiers, endpoint wiring
  + non-owner 403, sweep approves only low, hard/gate stay proposed,
  idempotent) with `test_research_distill.py`,
  `test_approvals_bulk.py`, `test_approvals_upgrade.py` — 27 passed.
- Web `tsc --noEmit` clean.

## Rules kept

Free/cloud only, no spending, pricing $5/$10/$20/$50/$70
(Universe = everything), trial, no-refunds, owner-only research/
brain/agents/financials, owner free. Hard bounds (spending,
credentials, auth/billing/security/financial code, deletion, public
publishing, pricing, money) are never bulk-approved.
