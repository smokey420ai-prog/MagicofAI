# Dec 21, 2026 — Owner Evolution Cycle

James: update/upgrade/evolve, approve everything on owner panel,
build approved, connect/wire/evaluate everything.

- `core/owner_evolution.py`: connectivity audit (provider env
  presence counts only, never values; tools; brain runtime;
  approvals pending/eligible), approve provably low-risk pending,
  run self-evolving cycle. Hard bounds stay pending.
- Endpoints: `POST /owner/evolution/run`, `GET /owner/evolution/audit`
  (owner-only). Owner approvals page gains one Run Owner Evolution
  button showing approved/pending/eval/provider counts.
- Approved low-risk Nova seed built: `core/nova_director.py`
  (GOD AI Project Timeline, Continuity Guardian, Episode Runtime
  Director) via `POST /v1/runtime/nova/timeline|continuity|runtime`
  for signed-in users, deterministic, no spend/content storage.
- Tests: `test_owner_evolution.py` 4 passed; with approvals bulk,
  brain runtime, brain learning 16 passed; web `tsc --noEmit` clean.
- Live: web/API healthy before push. API endpoints live with next
  API deploy (Dec 21 ~5:29 AM EST batch); 16 verified keys still
  need James's Vercel paste to be live in-app.
