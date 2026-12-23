# Dec 23, 2026 — another 10,000+ free AI tools (batch 3, whole-internet sweep)

James (~10:52 AM EST): "Add another 10,000 free aI tools search all
over the internet for real 10,000 free AI tools an add to website
and app" + "Make sure you search all over the Internet for another
10,000 tools".

## Result (honest math)

- **+12,930 net new verified free tools.** Directory 9,845 →
  **22,775 external free tools** + **401 in-app catalog** =
  **23,176 total free AI tools** on every count surface.
- Directory by source: Hugging Face Spaces **10,363**, GitHub open
  source **9,679**, VS Code Marketplace free extensions **1,376**,
  directory-verified (Futurepedia/OpenTools/Future Tools) **520**,
  Firefox Add-ons free **428**, AIxploria verified **367**,
  GitLab OSS **17**, PyPI **16**, npm **9**.
- Free basis: 10,363 fully-free hosted, 9,722 open source,
  1,347 freemium with usable free route, 1,343 fully free.
- Integration honesty unchanged: all 22,775 are external free
  tools — Launch opens the official site, no credits, every card
  links the closest in-app equivalent. In-app real tools remain
  the 401 catalog. Not 23,176 integrated APIs; UI says so plainly.

## Per-source funnel (batch 3 net-new in merge order)

- **AI directories (discovery only, robots/ToS checked, verified
  on official sites): +520.** Futurepedia sitemap 2,506 found →
  277 verified; OpenTools 1,147 → 223; Future Tools 4,772 →
  20 (616 paid-labelled excluded). Skipped with reasons: There's
  An AI For That (sitemap 403), Toolify (crawl-delay 5 + detail
  403), AIToolHunt (sitemap off-domain/suspicious), Insidr
  (official URL only via affiliate redirect — not followed),
  TopAI.tools (robots 403), SaaS AI Tools (origin dead),
  AlternativeTo (official links disallowed route), Product Hunt
  (official shortlinks disallowed, no pricing labels). Dead/
  no-free-signal/duplicate/adult excluded per entry; capped
  candidates not fetched are recorded, not counted.
- **AIxploria reserve recovery: +18** (19 verified, 1 duplicate).
  2,389 no-direct-link candidates; 209 attempted via search
  (8.75% coverage, gratuit first; search engines largely
  bot-blocked this IP), official site live-200 + free signal
  required, no slug-guessing, no affiliate links. Remainder
  stays excluded as unverifiable, not guessed.
- **Platform ecosystems (public APIs): +1,846.** VS Code
  Marketplace gallery API: 5,900 rows → 1,378 kept (Pricing
  property checked free, installs floor, paid-API-key-only and
  trial wording excluded). Firefox AMO API: 5,690 rows → 429
  kept (≥50 daily users, AI-relevance + junk/adult filters).
  GitLab public API: 2,191 rows → 18 kept (license verified per
  project; 1,127 zero-star excluded). PyPI 16 + npm 10 curated
  well-known open-license tools with download signal. Codeberg
  skipped (IP-blocked 429, not circumvented); Chrome Web Store
  skipped (no legitimate public search API; scraping = ToS
  violation).
- **GitHub open source deeper: +6,808** (6,559 + 249 pass 2).
  66 topics × star bands (25–99 pages 1–2, 100–499 page 4,
  10–24) + keyword searches; licensed only (4,170+ no-license
  excluded), not archived/fork, description required,
  list/dataset/tutorial/adult excluded. Some late queries hit
  GitHub response truncation (IncompleteRead) — those slices
  simply weren't harvested, nothing guessed.
- **Hugging Face Spaces reserve: +3,738.** Likes 2–4 floor
  (batch 1 ≥8, batch 2 ≥5; disclosed here and in data meta;
  sorted strongest-first so low-signal entries never bury good
  ones), runtime RUNNING/SLEEPING verified Dec 23 from the
  runtime scan (6,438 dead-stage excluded), adult/leaderboard/
  junk/duplicate excluded. HF API was IP rate-limited during
  this batch, so no likes<2 fetch was attempted.
- Merge dedupe across everything by normalized name + URL +
  domain: 44 cross-slice duplicates removed. Never padded;
  target was +10,000, verified supply gave +12,930.

## App/website

- Same directory architecture at 22,775 entries: server-side
  search/category/free-basis/source filter + pagination
  (page_size ≤60), data file 4.24 MB server-side only (not in
  web bundle), search test <5s budget passes (~1.1s suite).
- New source labels/descriptions in `free_directory.py`
  (directory-verified, GitLab, Firefox, VS Code, PyPI, npm);
  brain/Gody/search-engine `catalog_tools` recommendations
  unchanged and working over the larger set.
- Counts dynamic from data; web constant test-synced; home/
  features/FAQ/manifest/tools show 23,176 total / 22,775
  directory. Pricing/credits/packs/earnings/no-refunds/
  owner-free/prod docs 404 unchanged; owner workforce
  invisible; no spending, no paid directory/API access, no keys.
- HQ Space still shows 10,246 — stale until James approves an
  HQ update + Sync separately. Not touched in this run.

## Tests

Directory integrity suite 5 passed (unique names/URLs, https,
free basis + source recorded, no adult/paid, search/filter/
pagination fast at 22,775, recommend(), web count sync);
web typecheck clean. Live verification after deploy: counts on
home/features/FAQ/manifest, health ok/prod, docs 404, pricing
unchanged, directory endpoint 401 unauthenticated.

## Reserves if James wants more

AIxploria reserve remaining ~2,180 unattempted candidates
(search-route limited), directory capped candidates
(Futurepedia ~1,380, Future Tools ~3,381 detail pages not
fetched), HF likes 0–1 (quality floor decision), GitHub stars
5–9 / more keyword slices, Codeberg retry, Chrome Web Store
(no legitimate route today).

## Recovery audit cleanup (Dec 23, later same day)

The previous coordinator shipped this batch but ended without a
final report. Recovery audit verified live 23,176 (home/features/
FAQ/manifest, health ok/prod, docs 404, directory endpoint 401)
and data integrity (22,775 entries, unique URLs, all https,
source + free-basis recorded) — but found adult/face-swap
entries that had slipped the batch filters (HF
not-for-all-audiences tag, face-swap/deepfake tools,
sexy/sinful/erotica/nsfw-api wording, uncensored image/video
generators). A strict keyword sweep removed **116** entries
(97 HF, 17 GitHub, 2 AIxploria; conservatively including some
deepfake-detection/general tools caught by the same keywords;
removed names recorded in the data file meta
`recovery_audit_cleanup`). Directory integrity test adult
pattern strengthened to name+URL+keywords incl. face-swap/
deepfake/not-for-all-audiences.

**Corrected totals: 22,659 external + 401 in-app = 23,060
total free AI tools** (+12,814 net new over the 10,246
baseline; target was +10,000). All count surfaces updated to
23,060 / 22,659. HQ still shows 10,246 — stale until James
approves an HQ update + Sync separately.
