# v43 — Tier Copy + Catalog Label (Dec 26, 2026)

James approved Dec 25, 2026 ~10:38 AM EST: "Approve v43 build, push and deploy."
No Nova picks were named — none built.

## Changes
- Commercial-license bullet on Creator/Pro/Studio/Universe tier cards now includes
  Multiverse (3 places in `apps/web/lib/tiers.ts`, staged by Dec 25 workforce cycle).
- Catalog-count label clarity: home stat and directory header now state the
  cataloged-tools count (49,725 directory + 428 in-app) is a **subset, not the
  total**, inside 250,153 app/tool planets = 200,614 run/open inside +
  49,539 launch-only. Exact base stays 1,000,153.
- Version/SW bump v43 (`v43-2026-12-26-tier-copy-catalog-label`), manual v11 note.
- Neighbour test repair: credits-everywhere store check follows Royale's v41
  lazy inner panel (`RoyalePanelsInner.tsx` holds CreditPackStore returnTo
  /magic-royale) instead of expecting it in the page shell.

## Exact file set (8) vs live v42.1 d4ff7db
1. apps/web/lib/tiers.ts
2. apps/web/app/page.tsx
3. apps/web/components/FreeDirectoryClient.tsx
4. apps/web/lib/version.ts
5. apps/web/public/sw.js
6. apps/web/lib/manual.ts
7. apps/api/tests/test_dec23_credits_everywhere_v23.py
8. docs/DEC26-V43-TIER-COPY-CATALOG-LABEL-DELTA.md (this file)

## Verification (local, pre-push)
- tsc --noEmit clean; production build pass, /planets/[id] First Load 168 kB,
  shared 88.6 kB.
- full-scan --strict: 39 pass / 0 fail / 9 queued (live/device proof items).
  (First run flagged the literal catalog count in the new manual note; reworded,
  rescan green.)
- Backend neighbours isolated: universe_tier 10, pricing_skills_credits 11,
  credits_everywhere_v23 11 (after test repair), owner_financial_visibility 3,
  v40_billing_fixes 15 — all pass.
- Pricing six tiers, packs, no-refunds, James 0 unchanged (copy/label only).
- Secret/IP scans inside full-scan: pass.

## Honest limits
- Starstream (Apinator) + Rewind narration remain key-pending until James pastes
  free env into Vercel API Production; polling/browser-voice fallback unchanged.
- Signed-in phone eyeball from /update remains the real check.
- No spending, test charge, keys, HQ sync, or posting in this wave.
