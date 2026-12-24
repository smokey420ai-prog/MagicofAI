# v40 — Royale Human Lobby + Party Boards + Brain Save/Upgrade + Starlabel AI Labels + Billing Fixes + A11y + Speed

Dec 24, 2026. James directions: keep working (2:20 AM), billing fixes approved (2:18), AI labels approved (2:19), upgrade + full scan + fix everything then make live, scan again + upgrade + fix then make live (2:31), save everything in the AI brain (2:34), upgrade/update the brain (2:37), brain + test everything then live (2:39), make it run faster (2:49). Built on live v39 commit 737a6946, migration 0022. Exact 1,000,153 base planets unchanged. Everything costs credits other than James (0/unlimited/all unlocked); failed/blocked actions uncharged; pricing/packs/payouts/no-refunds unchanged; free/cloud/CPU/keyless; no spending/keys/test charges/HQ sync/posting.

## Royale human lobby (migration 0023)
- Tables royale_matches/players/events/reward_claims; bots derived from seed, never rows, always labelled AI bot.
- Queue solo/duo/squad/rumble free, oldest open match, party_code teaming (squad cap 4/duo 2), blocked pairs never seated, idempotent requeue/rejoin.
- Lobby 45s lazy transition or host/ready-majority start; countdown start_at=now+10s synchronized drop, shared seed/map/roster, bot backfill to 24.
- Drop charges 1cr once via atomic spend idempotent per user+match (royale_drop), owner 0; insufficient 402 releases seat uncharged; leave before drop free; locked 403 queue/ready/start/drop.
- Results server-reconciled: unique placements first-claim, kills ≤23, placement-1 ≥60s, stars max(2,26-placement)+kills*3 claim-once, stats server truth. Events append-only seq participants-only.
- Party voice via Starphone group mesh cap 4, host 2cr connect-only, joiners free. Honest label: human lobby, synchronized drop and results; movement runs on your device. Other humans locally simulated in-arena; not server-authoritative, never claimed.
- UI RoyaleLobbyPanel dynamic chunk, roster 👤/🤖, countdown + clock-skew note, aria-live, 44px, visible-only polling 1.5s backoff, heartbeat; MagicRoyaleClient shared-seed handoff, double-charge removed, placement/kills reported.

## Synchronized party boards
- party_events append-only (party_code,seq) + party_objective_tokens (hash only) in migration 0023.
- Board feed GET since_seq, objective complete requires per-member token + 2s min elapsed + 5s cooldown, monotonic clamped progress, reward claim-once, legacy action path compatible. PlanetCoopPanel live aria-live board, visible-only polling, honest fallback.
- Honest limit: objectives client-attested with token/timing friction, not server-simulated.

## Brain save + upgrade (required pre-live, tested)
- core/brain_knowledge.py: 18 memory-bank entries (8 public/Gody-safe, 10 owner-only) recording v39 live/commit/migration, exact counts, pricing/credits/no-refunds/owner-free, Theater, Starphone, Royale, Starlabel, billing fixes, v40/v41 state, honest limits, James-only steps. No secrets/private data; secret-shape guard.
- Deterministic retrieval answer(query,audience); non-owner public-only, injection/owner-probe denial zero facts; Gody wired gated to state questions; Sovereign briefing brain_state + seed_memory_banks idempotent into knowledge_bank on briefing open; command intent wired.
- Core truth registry: 72 subsystems numbers 1–72 complete, #56 CPU Compute; 60 real-function, 12 real-but-bounded, 0 planned/dormant; 60 active/8 provider-gated/4 approval-gated, evidence per row. Stale tool-graph counts fixed 250,153=200,614+49,539 (incl. motherboard layer label).
- Routing capability map 7 surfaces, health-aware order non-Google → keyless Kilo/Pollinations/browser CPU → prior-queue keyed → Gemini last labelled → deterministic floor; circuit snapshot closed/open/half-open; never-auto-route unchanged.
- Workforce dispatch proof states (done without evidence = done_unproven); citizen coherence sample 4×8, 56 checks; learning privacy verified (owner scrubbed, users anonymous aggregate/consented k-anonymity, opt-out/export/delete).
- Evals 16/16 incl. 3 denials. Tests: brain 15 + neighbours 52 + owner-assistant/theater-org 25 + smoke brain 2.

## Starlabel AI labels (approved)
- lib/aiLabelExport.ts + AiLabelSharePanel: destination steps Instagram/Facebook Add AI label, TikTok More options/Post settings AI-generated content, YouTube Studio Attributes AI use Yes; caption copy free; realistic/cartoon handling.
- PNG tEXt disclosure (AI Disclosure/Description/Software/DigitalSourceType=trainedAlgorithmicMedia), CRC-valid, other chunks preserved, original-download path, provenance-strip warning, no platform-preservation claim.
- Wired dynamic into HdPlanetPanel + EmblemCostumeForge (paid export PNG embeds disclosure same charge), MediaProvidersPanel, AvatarCompanionCreatorClient (steps+caption). Queued: Theater/video/audio/promo surfaces.

## Billing fixes (approved)
- Abandoned checkout: access_subscription picks newest granting row (active/trialing/canceled-in-period/past_due grace) ignoring incomplete when granting exists; none granting preserves lock reasons; incomplete never grants; trial stays trial; cancel/change-plan target paying row.
- Credit atomicity: per-user charge lock (Postgres SELECT FOR UPDATE; sqlite per-user lock), recheck idempotency+balance under lock; overlap balance 5 two 5cr spends ends 0 never negative, loser same 402. Marketplace/theater/deferred-maker/reverse/grants routed through lock. Owner 0, locked 403, replay charged_now=False, pricing/packs/costs unchanged (+royale_drop 1 parity web/API).

## A11y + speed (measured)
- scripts/a11y-button-scan.mjs: 1,053 scanned/15 violations → 1,064 scanned/0 violations (96 allowlisted dynamic-name false positives documented).
- IO-gate planet-detail panels (400px root margin, mount-on-approach not mount), GalaxyCanvas dynamic chunk, Royale lobby/labels dynamic, polling visible-only+backoff (Royale 1.5s, party ~2.5s, presence existing), counts/catalog CDN cache headers already present verified, auth/credits/owner never cached.
- Build First Load: /planets/[id] 168kB (=v39 budget, more features), /starquest 114 (v39 115), /starphone 132 (=), shared 88.5 (=), /magic-royale 200 (new lobby chunk separate). No detail removed.
- Live v39 baseline timings Dec 24 ~2:50 AM EST: home 1.62→0.93s, /planets 0.92→0.79, planet detail 1.01→1.07, pricing 1.08→1.01, API health cold 7.73→warm 0.81s. Cold starts/free-tier ceilings remain; re-measure after deploy.

## Verification (pre-deploy)
- Backend combined billing15+royale12+brain15+v39 reliability10 = 52 passed; neighbours lapse/credits/theater/owner/pricing/allowance/marketplace passed in slices. test_smoke 247 not finished in slice sweep — not claimed.
- Full-scan --strict: 39 pass / 0 fail / 9 queued (live/signed-in/device proof items). Credit parity pass incl. royale_drop. Secrets/IP scan in full-scan pass.
- tsc clean; production build exit 0 payload above; PNG metadata node test pass; a11y 0 violations.

## Exact file set vs v39: 53 paths
Frontend 21: scripts/a11y-button-scan.mjs; apps/web/app/(user)/discover/page.tsx; components ChatUI, CryptoAgentsClient, MagicTheaterClient, OpenUniverseClient, StarquestGalaxyClient, WorkbenchClient, AiLabelSharePanel (new), AvatarCompanionCreatorClient, RoyaleLobbyPanel (new), MagicRoyaleClient, PlanetCoopPanel, MixedUniverseClient, PlanetDetailClient, HdPlanetPanel, EmblemCostumeForge, MediaProvidersPanel; app/(user)/magic-royale/page.tsx; lib/royaleLobby.ts (new), lib/aiLabelExport.ts (new).
Backend 16: routers billing, subscriptions, auth, marketplace, theater, starphone, royale (new), owner_assistant is brain-counted below; core credits, plans; db_models royale (new), starphone, models, __init__; migration 0023 (new); main.py; tests test_dec24_v40_billing_fixes, test_dec24_v40_royale_lobby.
Brain 11: core brain_knowledge (new), brain, brain_cores/tool_graph, brain_cores/universal_creation, brain_cores/learning_eval, keyless_ai, agent_org, motherboard, assistant_brain; routers/owner_assistant; tests/test_dec24_brain_save_upgrade.
Coordinator 5: lib/manual.ts (Manual v8), lib/version.ts (v40 + SW_VERSION), public/sw.js (v40), lib/creditPolicy.ts (royale_drop parity), this delta.
Total 21+16+11+5 = 53. (owner_assistant counted in brain; backend list excludes it.)

## Honest limits / queued v41+
Two-account Royale/call/party-voice proof, QR phone scan, signed-in labels/lobby eyeball, TURN, synchronized movement (device-run labelled), party objectives client-attested+token, Theater/video/audio/promo label surfaces, sync/anti-cheat loot+progress server validation, depth slice, Theater 2160p spike measured-only, first real charge, Stripe Connect + HQ Sync + Ipsion sign-in = James steps. Never claimed perfect.
