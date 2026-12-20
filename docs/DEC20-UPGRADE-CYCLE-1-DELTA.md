# Upgrade Cycle 1 — Dec 20, 2026 (push only, rides 4:05 AM batch)

James: audit everything (look, speed, real features/no demos, AI/brain,
makers, companions 2D/3D, music, workforce, approvals, Nova, bug
sweep); apply low-risk upgrades tests-passed; queue higher-risk as
Approval Buttons. Plus: **Gody realistic, not 3D** — "make Gody more
realistic looking instead of 3D looking — take off 3D look for Gody,
add realistic version of himself." Free/cloud only, no refunds,
Studio = everything, owner-only workforce/brain. NO deploy burned —
push to main only, rides the 4:05 AM EST batch with epic f15519a +
API 3c0d9ad (copy fix 3b223aa already live).

## ⭐ Gody is now REALISTIC everywhere (3D look removed)

- New text-free crops of the canonical realistic wizard art
  (`logo-wizard.webp`): `brand/gody-realistic-hero.webp`,
  `gody-realistic-portrait.webp`, `gody-realistic-talking.webp`
  (staged as `.b64`, decoded at build like all binaries).
- New `components/GodyRealistic.tsx`: cinematic portrait with honest
  CSS motion — idle float, pointer parallax, thinking rune-ring,
  speaking glow + voice bars, sparkle burst on reply,
  `prefers-reduced-motion` respected. No fake lip-sync claimed.
- Surfaces switched: home (also drops Three.js from home = faster),
  assistant/chat (`AssistantSection` + `ChatUI` avatar), talk-to-talk
  button + dialog header, Gody companion preset (portrait + "realistic"
  badge; **other companions stay 3D**), landing/features/FAQ/layout
  copy ("realistic wizard assistant").
- `Assistant3D.tsx` is now a shim rendering `GodyRealistic` — no
  surface can show the procedural 3D Gody again. Dragon loading
  screen kept untouched.
- Backend catalog: Gody `look: "realistic"` + portrait path; eval
  `gody_realistic_not_3d` guards it. Gody voice option 1 still NOT
  shipped (license gate unchanged).

## Audit findings + low-risk fixes applied

- **NO-DEMOS violation found & retired:** `/api/studios/jobs` +
  `lib/api` simulated studio generation in-memory ("demo mix", mock
  results). Route now honest **410** pointing to real makers/music/TV;
  client helpers throw honestly; `StudioJobRunner` is a real-surfaces
  notice (was unused by pages). Real generation was already in
  makers/music/TV — nothing real was lost.
- **Stale copy:** TierGate "demo checkout — no real charge" → secure
  Stripe checkout + all-sales-final; CharacterSheet "fal.ai key /
  gateway stub" → real providers (Gemini/AI Horde/Pollinations);
  StoriesClient simulated-renders comment corrected.
- **Settings:** notification/privacy toggles were disabled
  "coming soon" — now real switches saved on-device immediately
  (honestly labelled; account-wide sync queued for approval below).
- **Music Studio:** 5 one-tap preset chips (Galaxy lo-fi, Epic dragon,
  Party pop, Midnight jazz, Cyber chase) set prompt/genre/mood.
- **PWA:** manifest shortcuts (Ask Gody, AI Makers, Music, Companions)
  + realistic-Gody description.
- **Brain/evals:** +2 checks — `monthly_credits_exact`
  (500/1,500/4,000/10,000, trial 10,000) and `gody_realistic_not_3d`.
- **Nova:** +3 seed ideas (Realistic Gody Expression Pack, Creator
  Streaks + Galaxy Badges, Universe Collections) — approval-gated.
- Look/speed/features spot-audit: security headers live (CSP etc.),
  home 200 in ~0.54s, 153 makers copy consistent, workforce 11 +
  approvals execute-on-approve verified by existing suites.

## Higher-risk → Approval Buttons (queued, never auto-applied)

`core/approvals.py::APPROVAL_SEED_QUEUE` + `ensure_seed_approvals`
(deduped by title in any status — rejection never re-queues), wired
into the workforce bug sweep so the next sweep enqueues each once.
Approve queues a real Builder task (kind `idea`); reject discards.
Items: (1) account-wide preferences API/migration, (2) realistic Gody
expression pack (license check first), (3) delete voice-clone
endpoint, (4) owner settings save endpoint, (5) Jamendo commercial
licensing + social linking. Live entries appear after the batch
deploy + next bug sweep (owner auth unavailable to this cycle, so no
live items were created directly — mechanism + seeds are in code).

## 🗝️ ALL keys in KeyForge (James addendum)

Audit of every env var in `.env.example` files + code references
(181 vars): registry already covered all credentials incl. new free
lanes (OpenCode, Cerebras, GrexLabs, Vaaya, OrcaRouter, AIHubMix +
26 more lanes/slots), Stripe (secret/publishable/webhook/all prices),
Neon `DATABASE_URL`, Brevo SMTP, `CRON_SECRET`, withdrawal passkey
HASH presence. The 26 missing were non-credential config vars — now
registered too (app_config, web_urls, owner_identity, pricing_config,
session_config, stripe_mock): **131 entries covering 181 env vars,
zero missing, zero exceptions** in the test. Presence/health only,
never values; health wired via brain key-health (70 keys, stale
count test fixed); KeyForge UI shows all + new search/configured
filter. Live owner gate verified: anon **401**, fresh trial user
**403 Owner only** on registry + health.

## Verification

- New `tests/test_upgrade_cycle.py`: **5 passed** (Gody realistic
  surfaces, no simulated jobs, exact credits, Nova seeds, approval
  seed dedupe).
- `test_wiring.py` **11 passed**, `test_workforce.py` **10 passed**
  (run individually; combined run hits a pre-existing shared-DB
  owner-password collision between suites — not this cycle's change).
- Web `tsc --noEmit` clean; production `next build` clean.
- Live current (pre-batch): API `/health` ok/prod; plans
  $5/$10/$20/$50, credits 500/1,500/4,000/10,000, trial 10,000/7d;
  home 200. Realistic-Gody copy **not live yet** — pending batch.

## Deploy

Push only. Rides the 4:05 AM EST Dec 20 batch. After deploy verify:
home/assistant/talk show realistic Gody (no 3D), companions Gody
portrait vs others 3D, `/brand/gody-realistic-portrait.webp` 200,
studios/jobs 410, settings toggles persist, approval seeds appear
after a bug sweep.
