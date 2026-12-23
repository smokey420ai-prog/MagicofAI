# Dec 23, 2026 — Public docs closure

James approved deploying the staged docs closure live (Dec 23, 2026).

- Audit found live `/docs`, `/redoc`, and `/openapi.json` public with no
  sign-in, listing 719 routes / 813 operations, including 211 owner-only
  routes (brain, workforce, approvals, KeyForge, finance, etc.). No secret
  values were exposed; routes themselves still enforce owner checks.
- Fix: docs/schema exist only in explicit local dev
  (`is_explicit_local_dev()`); in production all three return 404.
  No API route behavior changes.
- Test: `apps/api/tests/test_public_docs_exposure.py` — docs closed outside
  explicit local dev with `/health` and `/subscriptions/plans` still 200;
  docs available in explicit local dev.
- Pricing/credits/payouts/no-refunds/owner-free unchanged. No spending.
