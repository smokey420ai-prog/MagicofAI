# Dec 23, 2026 — Full rebuild / upgrade / fix / test / evolution cycle

James directed a full rebuild, upgrade, fix-everything, full test cycle,
evolution cycle, then another full upgrade pass. All keys/tools kept and
rewired; nothing removed. Pricing/credits/payouts/no-refunds/owner-free
unchanged. No spending. Paid/catalog-only tools stay slot/catalog-only,
never routed or faked; face tools consent-only; crypto paper-only.

## Audit (verified, not assumed)
- Live before cycle: web 200, API `/health` ok/prod, `/docs` 404
  (docs closure live), pricing 200.
- Proxy contract: 371 frontend backend paths, 0 failures.
- Counts consistent: 387 tools, 154 makers, 65 brain cores,
  20 workforce agents, 20 backgrounds, 16 theme packs.
- Frontend audit found real issues (below); no dead nav links.

## Fixes + upgrades applied
- Loading splash: dragon flight still reads, hold cut 2.4s→1.6s,
  hard cap 3.6s→2.4s (reduced-motion 400ms), splash aria-hidden,
  LoadingScreen no longer a duplicate `<main>` landmark.
- Skip link repaired on every public/auth page (`id="main-content"`
  on features, pricing, faq, contact, sign-in, register,
  forgot/reset password, choose-plan, offline, legal ×3, not-found).
- Install button: standalone/PWA detection (installed state correct
  inside the installed app), try/finally so a rejected prompt never
  leaves it stuck disabled, aria-expanded + live help region.
  Install button remains on home, sign-in and register.
- Shader galaxy background: respects prefers-reduced-motion and
  data-saver (static nebula fallback), cursor trail only on
  fine-pointer devices — smoother on phones.
- Counts surfaced consistently: 387 AI tools added to features,
  FAQ and PWA manifest; landing stats grid fixed to 5 tiles.
- Brain/workforce evolution upgrade: new owner-only
  `owner_evolution.integrity_audit()` — dynamic counts derived from
  live catalogs (387 tools / 74 routed wired into tools+brain+Gody+
  workforce+makers+studios, 154 makers, 65 cores, 20 workforce),
  pricing-tier and owner-separation invariants, evidence per check,
  no secret values. Wired into the owner connectivity audit and as
  the `system_integrity_audit` gate in the brain eval suite, so
  future auto-upgrades cannot silently unwire the platform.

## Tests (full cycle, rebuilt test env after VM replacement)
- New: `apps/api/tests/test_dec23_full_evolution.py` (2 tests).
- Batches passed: tool-wiring/owner-evolution/docs-closure,
  free-AI sweep + agent/assistant makers + universe tier + workforce
  + blueprint + research wiring + approvals bulk (43),
  brain runtime/parallel + credits + key registry + New Year makers
  + docs closure + Dec 23 evolution (25).
- Web: `tsc --noEmit` clean; production `next build` passes.
- Proxy contract re-run: 371 paths, 0 failures. Secret scan clean.

## Still James's steps (unchanged, honestly not faked)
- Paste 16 verified keys + R2/B2 into Vercel Production, then
  redeploy — key-pending providers join automatically.
- Tap "Approve everything low-risk" in-app (owner sign-in).
- Sellvia login-link tap; Shopify store owner email.

## Second upgrade pass — repo audit P1/P2 fixes (same cycle)
- **Charged mock studio jobs fixed:** simulated studio jobs are never
  charged (spend/precheck removed; charging returns only with a real
  user generation path) and `StudioJobOut.stub` now labels simulated
  results honestly.
- **Global canon graph:** create/update/delete entities + relations
  are owner-only (reads stay tier-gated); **evals** (golden prompts,
  runs, results) are owner-only — regular users can no longer
  overwrite/delete canon or pollute the regression suite.
- **Workforce leak closed:** Gody chat no longer names/mislabels the
  owner-only workforce to regular users; tools/app-builder copy fixed.
- **Voice transcription fixed:** route forwards the httpOnly session
  token as Bearer via `serverBackendBase()` (raw-cookie forwarding
  never authenticated in prod).
- Stale copy: brain counts 65 subsystems/cores in owner UI, MRR
  equation includes all five tiers, Universe (not Studio) = everything.
- Tests: Dec 23 evolution suite now 4 tests incl. studio-no-charge +
  canon/evals owner-gate; upgrade-cycle + depth-live 14 passed; tsc clean.

## Third pass — API audit P1 fixes
- **Brain-runtime bypass closed:** tool/search/fetch/parallel paths
  now enforce the same per-tool minimum tier + credits (precheck,
  charge only on real success, owner 0) as the tools page. Starter
  can no longer invoke Pro/Studio tools or burn keyed search quota free.
- **Character/companion art:** character art now requires
  `character_forge` and charges `character` credits on success;
  companion art charges `companion_art` on success (owner free).
- Tests: Dec 23 suite 6 tests; brain-runtime + tier-tools +
  credit-economy batch 18 passed.
- Honest remaining (queued, not faked): subscription-row tier
  resolution on abandoned checkout and credit atomicity are
  billing-core changes needing James's explicit approval; surface
  wiring labels vs direct invocation (Gody/workforce/makers call
  tools through brain runtime/tools page today).
