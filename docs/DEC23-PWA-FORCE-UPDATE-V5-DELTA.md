# DEC23 PWA force-update v5 — James still saw old shell after v4

## Diagnosis (verified Dec 23, 2026 ~1:24 PM EST)
- Server/deployment was NOT stale: web Production
  `dpl_4SbJYFsLFaSyznczqjqXfFXjBJax` READY at main `8b7b8bc`; all three
  aliases (magic-of-ai.vercel.app, magic-of-ai-git-main-ai-open-world.vercel.app,
  magic-of-ai-ai-open-world.vercel.app) on that deployment; fresh home fetch
  showed 23,068 tools / 595 inside / 49 skills / Multiverse $100.
- Phone-side trap remained: an OLD service worker can keep controlling an
  installed PWA session (new worker waits / old shell has no banner), and
  v4 network-first fell back to cached shell after only 3.5s on slow mobile.
  Sign-in what's-new strip was also not visible in the stale shell.

## Fix (no shutdown, no rebuild-from-scratch, no data touched)
- `public/sw.js` v5-2026-12-23-1325: `skipWaiting()` immediately on install,
  `clients.claim()` on activate, delete ALL old caches, navigate each
  controlled window ONCE to `?updated=v5-2026-12-23-1325` (loop-guarded,
  skips /update). Online public navigations wait up to 8s for network before
  cache fallback. Unhashed brand/icon assets network-first. Privacy rules
  unchanged: /api never cached, authenticated pages network-only.
- New public rescue page `/update` (middleware-public, no-cache headers,
  SW network-only): unregisters all service workers, deletes all Cache
  Storage, preserves cookies/localStorage/login/account data, redirects to
  `/?updated=v5-2026-12-23-1325`. Galaxy progress screen + manual fallback.
  One tap for James: https://magic-of-ai-ai-open-world.vercel.app/update
- `ServiceWorkerRegister`: skips /update (no race with unregister),
  `registration.update()` immediately on load, controllerchange reloads
  once (sessionStorage + ?updated guard), banner remains as fallback.
- Visible version marker `v2026.12.23 · 23,068 tools` in footer + sign-in
  strip, with "Seeing the old version? Tap to force update" links
  (sign-in + footer) to /update. `lib/version.ts` is the single source.

## All-tools proof (local data + counts, Dec 23)
- Directory entries loaded: 22,659 = 186 embedded (B) + 22,473 external (E);
  in-app ours 409 (401 catalog + 8 new Real Tools, 19 Real Tools total);
  grand total 23,068 = 595 inside + 22,473 launch out. Web constants match
  (DIRECTORY 22659 + IN_APP 409, EMBEDDED 186).
- By source: Hugging Face 10,266 · GitHub OSS 9,662 · VS Code 1,376 ·
  directory-verified 520 · Firefox 428 · AIxploria 365 · GitLab 17 ·
  PyPI 16 · npm 9. Launch options: open-inside 186, launch official
  22,659, official download 1,829, add-to-home 11,151.
- Skills: taxonomy 49, tools tagged 22,659/22,659 (100%).
- Search spot-checks: "image" 4,728 results (top embedded HF), "code"
  4,161 (npm/VS Code), "background" 60 (embedded Background Removal first);
  source filters HF/GitHub/VS Code/AIxploria return exact source totals.

No pricing/credit/commission changes. Accounts, data, Stripe untouched.
App was NOT shut down and NOT rebuilt from scratch.
