# Dec 23, 2026 — 5,000+ verified free AI tools directory (batch 1)

James (~9:09 AM EST): "Look up all real AI free tools all over the
internet over 5,000 Plus and put all of them into my app and website
real AI free tools."

## Honest math

- **5,471 verified external free tools** added, plus the existing
  **401 in-app catalog** = **5,872 total free AI tools** on every
  count surface (home/features/FAQ/manifest/tools page/owner audit).
- Sources (public APIs only, original descriptions, no copied
  directory text/logos):
  - Hugging Face Spaces API — **4,833** free hosted AI apps, sorted
    by likes (≥8), runtime stage verified RUNNING/SLEEPING/
    APP_STARTING on Dec 23, 2026. Excluded from 18,000 scanned:
    6,631 below 8 likes, 3,060 RUNTIME_ERROR, 1,497 PAUSED, 616
    BUILD_ERROR, 210 CONFIG_ERROR, 646 duplicates, 229 junk
    (leaderboard/benchmark/template/face-search…), 144 leaderboard,
    94 adult/NSFW, 40 already in the 401 catalog.
  - GitHub Search API — **638** open-source AI projects with a
    license (not archived/fork; stars thresholds by topic; 248
    no-license, 49 lists/datasets, 47 archived/fork excluded).
  - public-apis ML list was harvested (72) then **dropped**: free
    status rested only on the directory claim and some entries are
    credit/paid APIs — removed rather than risk paid leakage.
    1 non-https entry also removed.
- Dedupe: normalized name + slug against the 401 catalog and within
  the harvest; variants count once. Never padded.
- Liveness spot-check: 24/24 sampled external links returned 200.

## Integration (honest labels)

- All 5,471 are **external free** tools: Launch opens the official
  site in a new tab, **no Magic of AI credits**, never implied to
  run inside the app. Each card links the closest in-app equivalent
  ("Or do it in Magic of AI"). In-app real tools remain the 401
  catalog / 84 shown free tools (credits on success, owner free,
  tier-gated — unchanged).
- New API: `GET /tools/directory` (server-side search/category/
  free-basis/source filter + pagination, page_size ≤60) and
  `GET /tools/directory/meta` (counts/categories/labels). Signed-in,
  creator_tools guard, no credits. `tools/` proxy prefix already
  allowlisted; proxy contract **373 paths / 0 failures**.
- Tools page: directory browser on top (search, category + free-type
  filters, badges, pagination), Galaxy theme, mobile-first.
- Search engine + brain/Gody: `free_directory.recommend()` wired
  into `search_engine.search()` as `catalog_tools` (top 5 external
  matches + in-app equivalent); brain-runtime search inherits it.
  Credit rule unchanged (charge only on real web sources).
- Counts dynamic: API counts from data; web surfaces read
  `apps/web/lib/toolCatalog.ts`, and a backend test asserts the web
  constant equals directory data + in-app catalog and that
  features/FAQ/manifest carry the same grand total.
- Owner workforce stays owner-only/invisible; public copy never
  mentions it. Pricing $5/$10/$20/$50/$70, credits, 7 packs,
  earnings, no-refunds, owner-free, prod /docs 404 — unchanged.
  No spending, no paid listings/APIs, no keys.

## Tests

- `tests/test_free_directory_dec23.py` (5): >5,000 verified, unique
  normalized names/URLs, https only, free basis + source recorded,
  no adult/paid, search/filter/pagination, recommend(), web count
  sync. Plus search-engine/tool-wiring/more-tools/docs batches
  (15 + 7 passed), web typecheck clean, production build passes,
  secret scan clean on changed files.

## Next batch (James ~9:13 AM EST)

AIxploria discovery toward 10,000+ total: sitemap enumerates 5,125
URLs (~4,978 tool posts + 71 categories + pages; robots allows
sitemap, disallows /out/ and /wp-json/). Each candidate must be
verified free + live on its official site and deduped against
everything above; overlap/paid/dead exclusions reported with full
funnel math. HQ Space count is stale until James approves an HQ
update separately.
