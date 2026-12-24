# v41 — Depth Slice + Server Loot/Progress + Starlabel Theater/Promo + Runtime/Speed

Dec 24, 2026. Second scan/upgrade/fix/live wave per James 2:31 AM, brain test-then-live 2:39, show-me 2:46, run faster 2:49, runtime update 2:52. Built on live v40 ff06c583 (e0554ca5 + routers/royale.py deploy fix), migration 0023, 217 tables. Exact 1,000,153 unchanged; everything credits other than James 0; failed uncharged; pricing/packs/payouts/no-refunds unchanged; no spending/keys/test charges/HQ sync/posting.

## Rescan of live v40 + local (before v41 edits)
Live: SW v40, counts exact 1,000,153/250,153/200,614/49,539/cartoon 80k/horror 26k, planets movie-1/game-50008/tv-50001/app-tool-250153 200 ~0.9–1.0s, pricing 200, Starphone/manual/Theater/Royale 307 gates, invalid planets 404, API docs/redoc/openapi 404, royale/credits 401 signed-out, health 200 warm 0.93s (cold 7.7s baseline). Migration 0023 head, tables 217, web dpl_6Dccec2JyLCsTnhoqNSCYQFqUZes + API dpl_FXaRbmDhRCympReMo6UXwSejH8uv READY ff06c583. Deploy incident: v40 snapshot omitted apps/api/routers/royale.py → API ImportError 500 ~3 min while web v40 live; one-file fix ff06c583 restored health. Lesson: verify every new file exists on remote after snapshot push (v41 push checks each new path).
Local full-scan 39 pass/0 fail/9 queued (live/signed-in/device proof items), a11y 0 violations, credit parity pass.

## Depth slice
Chapter 13 epilogue/sequel hook seeded separate rng (ch1–12 unshuffled), spoiler-gated, preview free, quest 1cr shown first owner 0, preview-only quest honestly. Citizen dialogue Festival/Weather/Quest-help topics seeded consistent, free preview, mini-quest 1cr success. Daily 5th bonus mini-game from 20 non-regular engines date-seeded distinct (verified 8 planets×28 days), same 1cr/planet/game/day. Festival clothing variants 8 + portrait accent. Moon-visit quest preview card (star-calendar moonless), travel/quest 1cr shown first, inside planet not separate route, preview-only no new travel action.

## Server loot/progress anti-cheat (migration 0024)
loot_claims unique(user,planet,item_key) canonical `<planet>|loot|<0-5>` only, rarity enum, 200 new/day cap 429 replays bypass, claim-once replay original, free 0cr owner same rules, locked 403 writes. story_progress unique(user,planet) monotonic lexicographic max-merge chapter≤13 checkpoint≤99, regressed ignored. Client aligned to backend contract (item_key/rarity lowercase; chapter/checkpoint), on-device first + honest server-validated vs on-device badges, proxy prefixes v1/loot + v1/story. Honest: server enforces claim-once/shape/cap/monotonic, cannot prove gameplay completion; daily cap count-then-insert sanity not atomic; flagship slugs not canonical ids.

## Starlabel surfaces
Theater publish/user-premiere + Launch Kit promo dynamic AiLabelSharePanel steps+caption only, charges unchanged, no bypass export. Queued: studio video/audio in-file disclosure embedding; platform toggle+caption mechanism there.

## Runtime audit/upgrade (safe only, measured)
Python: requires>=3.12, Vercel runtime python3.12 observed in logs → root .python-version 3.12 pin to tested. Deps exact-pinned already (fastapi 0.141.1, uvicorn 0.54.0, sqlalchemy 2.1.1, alembic 1.20.0, pydantic 2.13.5, httpx 0.28.1, cryptography 51.0.1, langgraph 1.2.25, pillow 13.0.0, psycopg 3.3.6); no offline-provable bumps faked, no unused heavy deps proven. Cold start: langgraph top-level 1.087s of 5.687s importtime (~19%) → lazy in run_agent_job, import main no longer loads langgraph/langchain (asserted). DB pool pool_timeout 30→10 + connect_timeout 10 fail-fast in 60s cap; Neon pooled DATABASE_URL note config-name only. Counts dynamic_counts 30s TTL cache + invalidation on publish/rollback.
Node/Next: local Node v24.22.1, Next 14.2.33, React 18.3.1, TS 5.6.3, Tailwind 3.4.14; engines broad >=18.17 <25 added, no pin/runtime switch. Queued majors with evidence: Next 15/16+React 19, Tailwind 4, .nvmrc pin (confirm Vercel Node first), images.formats (zero next/image usage), custom prefetch (Link default exists). optimizePackageImports tried+reverted (shared 88.5→88.6 no win, evidence comment in next.config).
Speed payload: Royale 200→90kB (−110 lazy panels chunk), Theater 192→173 (−19), planet 168 (=budget), starquest 114, starphone 132, shared 88.5→88.6 (+0.1, ~82B gzip chunk-map growth, offset by −129kB route wins; attempts to reclaim pushed planet 170, reverted). Detail stays, loads smarter; cold starts/free ceilings remain.

## Theater 2160 spike — queued with evidence
No verified 2160p Original stream produced: frame-proof 3840×2160 exists on-device, but full-film 2160 render+storage+bandwidth on free CPU/serverless/storage (R2/B2 not connected) cannot be proven without spending or faking badge. Sintel remains sole true 4K; badge logic unchanged. Queue until storage connected + measured stream proof.

## Verification
Backend v41 8 passed; neighbours v40 billing/royale/v39 37, credits/theater/owner/brain/registry 45, smoke agent 5. Frontend tsc clean, build exit 0 payload above, a11y 1065/0, full-scan 39/0/9, daily-bonus/epilogue deterministic checks. Coordinator contract alignment + manual v9/version/SW v41 + full-scan re-run green + tsc clean.

## Exact file set vs v40 ff06c583: 34 paths
Backend 12: packages/db/db_models/loot_progress.py (new), models.py, __init__.py; migration 0024 (new); routers/loot_progress.py (new), routers/planets.py; core/agents.py, core/deps.py, core/registry_additions.py; main.py; tests/test_dec24_v41_loot_progress_runtime.py (new); .python-version (new).
Frontend 18: lib/storyEverywhereV37.ts, lib/playableGamesV38.ts, lib/serverSyncV41.ts (new); components StoryEverywherePanel, AvatarMovementStage, PlayableMiniGamesPanel, SpeciesPanel, CelestialPanel, MagicTheaterClient, LaunchKitClient, StoryLootPanel, StoryProgressPanel, RoyalePanelsClient (new), RoyalePanelsInner (new); app/(user)/magic-royale/page.tsx; app/api/backend/[...path]/route.ts; next.config.mjs; package.json.
Coordinator 4: lib/manual.ts, lib/version.ts, public/sw.js, this delta.
Total 12+18+4=34.

## Honest limits / queued v42
Two-account call/Royale/party-voice proof, QR scan, signed-in eyeballs, TURN, server-authoritative movement, gameplay-completion proof, studio video/audio label embedding, Theater 2160 Original (storage), Next/React/Tailwind majors, first real charge, Stripe Connect/HQ Sync/Ipsion sign-in/Key paste = James steps. Never claimed perfect.
