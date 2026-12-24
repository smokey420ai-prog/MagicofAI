# v25 Real-404 — delta record (Dec 23, 2026)

James approved: "Build the real-404 fix next" (11:16 PM EST). Built and
verified locally; live remains v24 until James approves push/deploy.

## Root cause

v24 made invalid planet IDs render the not-found page with `noindex`
metadata, but HTTP status stayed 200. Root `apps/web/app/loading.tsx`
wraps every route segment below it in a React Suspense boundary, so
Next.js streamed the shell with status 200 before
`planets/[id]/page.tsx` resolved its API existence check and called
`notFound()`. Once streaming starts, the status code is locked.

Audit: root layout is synchronous with no Suspense; `(user)` and
`(owner)` route groups already have their own `loading.tsx`; all other
public pages are static or instant redirects (`/login`, `/signup`);
the only `notFound()` caller outside the groups is `planets/[id]`.
The planet client component already shows its own "Charting planet…"
loading state, so removing the root boundary loses no loading UX
where it matters.

## Fix (5 paths)

1. **Deleted** `apps/web/app/loading.tsx` — no Suspense boundary above
   `planets/[id]`, so `notFound()` determines the HTTP status.
   Deploy must verify the snapshot sync removes the remote file.
2. `apps/web/app/planets/[id]/page.tsx` — comment documenting the
   root cause and warning never to add `loading.tsx` at `app/` or
   `app/planets/` level (would wrap this segment, soft-404 returns).
   Logic unchanged: only an explicit API 404 means missing;
   James-published dynamic IDs resolve through the same API registry
   truth, nothing hardcoded to base ranges; API/network outage falls
   back to rendering the client page (no false 404).
3. `apps/web/lib/version.ts` — v25 marker/label.
4. `apps/web/public/sw.js` — `v25-2026-12-23-real-404`.
5. This delta doc.

No middleware change: unknown top-level routes outside public
prefixes still 307 to sign-in (pre-existing auth behavior); unknown
routes under public prefixes (e.g. `/legal/zzz-nope`) now return real
404 as a bonus.

## Local production proof (next build + next start, live API base)

| Path | Status |
|---|---|
| `/planets/nope-999` | **404** (was 200) |
| `/planets/zzz-invalid-424242` | **404** |
| `/planets/movie-999999` | **404** |
| `/legal/zzz-nope` | 404 |
| `/planets/movie-1` `/game-42` `/tv-50000` `/app-tool-1` | 200 |
| `/planets` `/` `/pricing` `/legal/refunds` `/legal/terms` `/update` `/network` `/faq` `/features` `/robots.txt` `/sitemap.xml` `/sw.js` | 200 |
| `/magic-pot-world` `/starwire` `/search-planet` `/my-galaxy` | 307 → sign-in |
| `/login` `/signup` | 307 → `/sign-in` `/register` |

Invalid body carries "Lost in the galaxy" not-found UI, "Planet not
found" title, `noindex, nofollow`. Valid movie-1 keeps canonical +
OG title ("Velvet Harbor #1 — Movie-scene world"). `/update` and
`/sw.js` show v25 markers locally.

Outage proof (separate build with dead API base, since
`NEXT_PUBLIC_API_URL` inlines at build time): `/planets/movie-3`
200 with generic fallback title — no false 404 during backend
outage; invalid ID also 200 fallback in that state because existence
cannot be distinguished while the API is down (client page handles
it; status corrects itself once API recovers and cache revalidates).

Typecheck passed; production build passed twice (live-API and
dead-API variants); shared first-load unchanged 87.7 kB.
Trademark/skipped-provider/stale-count/secret greps clean on changed
files. Live sanity during build: counts exact 200,153, API docs 404,
Sovereign revenue/withdrawals/users 401 signed-out, live invalid
planet still 200 on v24 (pre-fix) as expected.

## Tradeoff / honest limits

- Planet detail hard-load now waits for the server existence/metadata
  fetch (300s revalidate cache) before first paint instead of
  streaming the wizard splash; client-side navigation keeps the
  previous page until ready, then the client's own loading state.
  This is the required cost of a truthful status code.
- Public static pages lose the route-transition splash; they are
  prerendered/instant, and InitialSplash still covers first load.
  `(user)`/`(owner)` loading screens untouched.
- Signed-in visual pass on James's phone remains final check.
- Not live until James approves push/deploy and live status codes
  are re-verified (invalid 404, valid 200, counts exact, SW v25).

## Approval needed

"Approve GitHub push and deploy v25" — exact 5 paths above
(1 deletion + 3 edits + this doc). After approval verify remote
`app/loading.tsx` actually deleted, Vercel web/API READY,
`/update` + SW v25, invalid planets 404 live, valid samples 200,
flagships 307 signed-out, counts exact 200,153, pricing/legal
correct, docs 404, Sovereign denials intact. No checkout/test
charge/spending/keys/HQ sync/count or rule changes.
