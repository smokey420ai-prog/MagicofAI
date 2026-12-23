# DEC23 PWA update/cache fix — "why ain't the new update live"

## Diagnosis (verified Dec 23, 2026 ~1:18 PM EST)
- Server was live: web Production deployment `dpl_HRYt3WwHFFApkHtEA249eQ8AhfMQ`
  READY at main `44e4788`; fresh fetch of home/pricing showed 23,068 tools,
  595 inside, 49 skills, Multiverse $100, 10 packs. API redeploy for Stripe
  env was API-only and not the cause.
- Phone-side cause: `public/sw.js` served public pages
  stale-while-revalidate with cache version stuck at v3 across releases, so
  the first open after every deploy showed the PREVIOUS release's
  home/pricing/features/faq/sign-in shell; the new version only appeared on
  a later open. Manifest was cache-first. Registration never checked for
  updates and never told the user a new version was ready. Sign-in page
  showed no new-update markers, so the auth wall hid the update too.

## Fix
- `sw.js`: cache version v4-2026-12-23 (old caches deleted on activate);
  public navigations network-first (3.5s timeout, cache only as
  offline/slow fallback); manifest network-first; shell precache with
  cache:"reload"; SKIP_WAITING message support. Privacy rules unchanged:
  /api/* never cached, authenticated pages network-only.
- `ServiceWorkerRegister.tsx`: register updateViaCache:"none", update
  check on mount/refocus/hourly, "✨ New version of Magic of AI is ready —
  Tap to refresh" banner on controller change.
- `next.config.mjs`: /sw.js Cache-Control no-cache/no-store/must-revalidate
  + Service-Worker-Allowed; manifest no-cache.
- `app/sign-in/page.tsx`: what's-new strip (23,068 tools, 49 skills,
  My Realm, Multiverse $100, creator 90/10) so the update is visible
  before sign-in.

No pricing/credit/commission changes. Owner-only internals unchanged.
