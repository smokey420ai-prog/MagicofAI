# Brain parallel orchestration — Dec 20, 2026

James: all providers/tools through the AI brain at the same time, all AI models.

- New `apps/api/core/brain_parallel.py`: brain-coordinated fan-out.
  Modes: `collect` (all results), `race` (first success, losers
  cancelled), `fallback` (priority batches in parallel).
- Every configured provider/model is eligible in one fan-out
  (`model_jobs` over the full ~274-model catalog). Honest cap:
  free tiers limit RPM/concurrency, so per-provider semaphores
  (e.g. Gonka/Diffbot/Speechmatics/Soniox 1, most 2, keyless 4)
  + global cap 16 queue excess instead of stampeding keys into
  bans. Timeouts per job (45s default).
- Sync adapters run in daemon threads, so existing search/STT/
  email/LLM adapters join parallel without rewrites; spend guards
  stay in adapters (free allowlists only, Soniox metered off).
- Brain overview now reports `parallel` status/caps.
- Providers whose keys are not yet pasted into Vercel join
  automatically once pasted — no code change.
- Tests: `tests/test_brain_parallel.py` 6 passed — real
  parallelism (6×0.3s < 1s), provider cap, race, fallback,
  timeout, 274-model job build. Mocked, no spending.
- Live: API adapters ride the Dec 21 ~5:29 AM EST deploy batch.
