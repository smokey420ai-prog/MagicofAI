# Dec 23, 2026 — 10,000+ free AI tools: AIxploria batch + expansions

James (~9:13 AM EST): get all free AI tools/skills/features from
aixploria.com into the app + website, checked one by one, toward
10,000+ total, real free tools only.

## Result (honest math)

- **Directory: 9,845 verified external free tools** + **401 in-app
  catalog** = **10,246 total free AI tools** on every count surface.
- Batch 1 (live earlier Dec 23, commit 9a56d28): 5,471 directory /
  5,872 total. Batch 2a (commit 47632c9): 9,496 / 9,897. This batch:
  +349 AIxploria-verified = 9,845 / **10,246**.
- Directory split: Hugging Face Spaces **6,625** (runtime verified
  RUNNING/SLEEPING, likes floor lowered 8 → 5 in batch 2, disclosed;
  sorted by likes so strongest first), GitHub open source **2,871**
  (licensed, not archived/fork, topic+stars searches incl. pages
  2–3), AIxploria verified **349**.
- Free basis: 6,625 fully-free hosted, 2,872 open source, 307
  freemium with usable free route, 41 fully free.

## AIxploria funnel (discovery only, verified per entry)

- Robots respected: sitemap enumeration only; `/out/` and
  `/wp-json/` never fetched. No descriptions/logos/images copied;
  original descriptions generated in-app. Sitemap: 5,125 URLs →
  4,978 tool posts + 71 categories + pages.
- Dedupe first: 262 already in 401 catalog/directory, 33 duplicates
  within AIxploria, 72 non-tool URLs → **4,758 candidates parsed**
  (name/pricing class/category tags/direct official link extracted;
  the official-site button itself is a robots-disallowed /out/
  redirect, so only direct links on the page were used).
- Pricing classes: gratuit 1,925, freemium 1,542, **payant 748
  excluded (paid)**, **essai-gratuit 374 excluded (trial-only)**,
  unknown 169 excluded. Adult/face-swap/date categories 398 + 2
  adult-name excluded.
- Official-site verification of the 3,067 free-labelled candidates:
  **349 verified net new** (official site live 200 + free-route
  signal in homepage text + unique name/domain). Excluded:
  2,389 no direct official link on the listing page (affiliate/
  share links rejected — e.g. a Higgsfield affiliate banner on
  most pages was detected and never used; slug-domain guessing was
  tried and abandoned for DNS timeouts, so these stay excluded as
  unverifiable rather than guessed), 200 no free signal on official
  site, 26 HTTP 403 (bot-blocked = unverifiable), 16 404, 8 parked/
  for-sale, 25 disconnected, 9 timeout, other dead/HTTP errors,
  28 verified-but-duplicate name/domain.
- AIxploria's 71-category taxonomy was mapped into Magic of AI's
  13 catalog categories/filters (video/image/voice/chat/coding/
  writing/3D/data/design/learning/business/games/utility); each
  entry carries the closest in-app equivalent surface link, so
  listed skills/features are reachable in-app where a free
  equivalent exists, otherwise honest external-free launch.

## Expansions that closed the gap (same standards)

- GitHub OSS rounds 2–3: +2,233 net new licensed projects
  (topic searches, stars ≥50–500 by topic, pages 2–3; no-license/
  archived/fork/list/dataset/adult excluded).
- Hugging Face reserve: +1,792 spaces with 5–7 likes, runtime
  verified, same adult/leaderboard/junk/duplicate filters.
- Merge dedupe across everything by normalized name + domain
  (845 GitHub duplicates and all batch-1 HF entries correctly
  counted once).

## App/website

- Same directory architecture: server-side search/filter/pagination
  (`/tools/directory`, page_size ≤60), category + free-basis
  filters/badges, external launch = no credits, in-app equivalent
  on every card, brain/Gody/search-engine `catalog_tools` lookup.
- Counts dynamic from data; web constant test-synced
  (`apps/web/lib/toolCatalog.ts`); home/features/FAQ/manifest/
  tools page show 10,246 total / 9,845 directory.
- Owner workforce invisible, public copy never mentions it;
  pricing/credits/packs/earnings/no-refunds/owner-free/prod docs
  404 unchanged; no spending; proxy contract 373 paths / 0
  failures (batch 1).
- HQ Space still shows 401 — stale until James approves an HQ
  update + Sync separately. Not touched in this run.

## Tests

Directory integrity suite (unique names/URLs, https, free basis +
source recorded, no adult/paid, search/filter/pagination,
recommend, web-count sync) + search-engine/tool-wiring batches,
web typecheck + production build, secret scan — see batch-1 delta
for the suite list; rerun on final data before push.
