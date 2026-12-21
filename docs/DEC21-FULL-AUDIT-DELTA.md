# Full app/website audit — Dec 21, 2026

Audited: pricing $5/$10/$20/$50/$70 (Universe = everything), trial =
Universe 15,000 credits then lock, seven credit packs, owner free
unlimited, dragon loading, realistic Gody, owner separation, themes,
app/website nav parity. No deploy/push.

## Gaps found + fixed

1. **Trial credits double-grant (real bug):** the old-10,000 top-up ran
   unconditionally on the second `ensure_grants` call, so every new
   trial user got 15,000 + 5,000 = 20,000. Top-up now only fills the
   gap when prior trial grants total < 15,000. (Users already
   over-granted keep the balance — no clawback.)
2. **Locked accounts could spend leftover credits / buy packs:**
   `credits.precheck` now 403s when locked (balance kept);
   credit-pack checkout refuses while locked (subscribe first — no
   no-refund trap); credits page shows the lock and disables buying.
3. **Locked UI:** `TierId` had no `"locked"`; `tierCanAccess` returned
   true for locked on non-Creator features; demo-cookie fallback
   mapped expired trial ("free") to Starter. All fixed. New
   `LockedGate` in the user layout: banner + redirect to
   `/subscription` (account/billing/support stay reachable); TierGate
   shows a subscribe-to-unlock card; SubscriptionManager shows the
   locked state. `EntitlementsOut` schema was stripping
   `locked`/`unlock`/`ladder` — now exposed.
4. **Nav parity / owner mobile:** BottomNav More sheet now mirrors the
   desktop sidebar exactly (verified set-equal), including the full
   34-item Owner Control Center (ownerOnly-gated, invisible to
   non-owners) and `/agents`. Owner layout uses the same BottomNav as
   the user app instead of a 5-item MobileNav, so every owner page is
   reachable on mobile/app.
5. **Owner separation:** Blueprint was in user nav but its API is
   `require_owner` (non-owners got a broken page + internals surface);
   nav items are ownerOnly and the page redirects non-owners. MCP
   catalog API leaked server URLs/auth modes/env-slot names to all
   signed-in users (UI hid them) — stripped for non-owners;
   `magic_blueprint_ledger` MCP tool was callable by non-owners —
   now owner-only and hidden from tools/list.
6. **Stale pricing/trial copy:** "full Creator access" / "Studio =
   everything" / four-tier / 3-day trial copy fixed across auth form,
   subscription manager, ProBadge, studios, crypto-agents, home
   JSON-LD (Universe offer added), share copy, brain payment hints,
   welcome notification, promo pack list (now seven packs), READMEs,
   `.env.example` (missing 4 of 7 pack price slots + UNIVERSE_PRICE_CENTS).
7. **Stale tests:** smoke assertions for trial=Creator/free-tier/
   daily-idea-free updated to trial=Universe/locked; universe test
   register login-fallback for shared test DB.

## Verified already correct

- Pricing ladder, credits 500/1,500/4,000/10,000/15,000, trial caps =
  Universe caps, Universe = every non-owner flag, owner-only flags
  never sold, owner checkout/credit purchase refused, owner cost 0.
- Dragon loading (splash + route loading, whole dragon visible,
  reduced-motion), realistic Gody on all surfaces (Assistant3D wrapper
  unused), Galaxy presets + 8 phone theme packs + AI backgrounds in
  Settings, PWA manifest/shortcuts.

## Tests

- New `apps/api/tests/test_dec21_full_audit.py` (7 tests) +
  universe/credit-economy/MCP suites: 22 passed.
- Smoke: register-trial, makers tier enforcement, daily-idea: 3 passed.
- Web: `tsc --noEmit` clean; `next build` succeeds.
- Pre-existing/concurrent failures NOT touched: test_wiring +
  test_blueprint expect 56 brain cores, code now has 65 (workforce
  brain expansion) — that workstream owns updating those assertions.

## Residual (needs James / deploy, not code)

- `STRIPE_PRICE_UNIVERSE` + the four newer credit-pack Price IDs must
  exist in live Stripe and be set in Vercel env (honest 503/400 until
  then, never a fake charge). See DEC21-UNIVERSE-TIER-DELTA.md.
- Role cookie (`acol_role`) is UI gating only and forgeable; backend
  `require_owner` + token is the real enforcement. Signing the cookie
  is an auth change needing explicit approval.
