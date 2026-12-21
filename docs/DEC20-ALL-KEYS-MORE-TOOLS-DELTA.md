# Dec 20, 2026 late — all keys wired + more AI/non-AI tools

James: "Put all keys on app and website and make them all work, add
more AI tools and non-AI tools for the app and website."

## Keys — honest state
- All **14 verified** providers are wired in app + website code:
  adapters/routing through the brain, KeyForge, key registry,
  key-health, owner `/owner/provider-keys`:
  RESEND, EXA, SILICONFLOW, ZAI, GONKA_BROKER, AGNES, TINYFISH,
  DIFFBOT_TOKEN, LINKUP, YDC, SPEECHMATICS, REQUESTY, SONIOX
  (fallback/metered guard), AIHUBMIX (free GLM only).
- **Values are NOT in Vercel yet.** Secure-entry proof does not put a
  key in the app; only James can paste the 14 values into Vercel
  `magic-of-ai-api` Production (passkey wall), then the Dec 21, 2026
  ~5:29 AM EST deploy makes them live in the app. Do not claim live
  in-app until pasted + deployed + verified.
- Do NOT paste: Mistral (402 no free API), Novita ($0), GitHub Models
  (retired Jul 30, 2026), Deepgram/Gladia (rejected), skipped/not-free.
  Mistral/Novita stay KeyForge presence-only slots, never routed.
- Checklist: `~/workspace/proactivity/magic-of-ai-vercel-key-paste-checklist-2026-12-20.md`

## More free AI/data tools (31 new keyless, brain-routed)
Catalog now **87 tools, 65 keyless, 74 routed** (`core/free_tools.py`,
single source for catalog/router/KeyForge/registry; website
FreeToolsClient reads it live and gained 10 quick-run entries).
New: Datamuse rhymes/synonyms, Gutendex Gutenberg books, PoetryDB,
Europe PMC, ClinicalTrials.gov, NWS weather+alerts, Census geocoder,
iTunes/App Store search, AniList, crates.io, RubyGems, Packagist,
Maven Central, NuGet, Docker Hub, GitLab projects, GitHub repos
(public search, not retired Models), ORCID, ROR, DataCite, DOAJ,
iNaturalist, Wikimedia Commons, ConceptNet, DBpedia, Open Trivia,
math.js evaluator (allowlisted), DiceBear avatars, Lorem Picsum,
Chess.com, Lichess. Fixed endpoints only (no SSRF), capped results,
license/caution labels in catalog. Brain parallel search fan-out
gained Europe PMC, Gutendex, ConceptNet, DBpedia, Hacker News,
OpenAlex, PubMed.
Cautions kept honest: Datamuse customer-facing use should be
described to Datamuse + free key before 2027; per-item/per-package
licenses vary; clinical/BMI reference only.

## More non-AI tools (15 new local, $0, deterministic)
`core/creator_tools.py`, all mapped in brain runtime NONAI_TOOLS:
slugify, hashtags, reading time, text case, password strength
(never echoes/stores), aspect ratio, percentage, loan estimate,
BMI estimate, WCAG color contrast, gradient CSS, timestamp convert,
roman numerals, social length check, username ideas.

## Verified
`test_more_tools_dec20.py` + brain runtime + verified providers +
key registry + brain learning: **24 passed** (mocked network).
Live endpoint checks from this VM are proxy-blocked, so adapters are
mock-verified here and prove live on the Dec 21 deploy; keyless tools
need no paste. Web typecheck run separately before push.

## Audit gap fixes (same night)
Sidebar/owner count 13→14; free-AI sweep gained the 6 verified LLM
providers with per-call configured state; Brain Runtime search fan-out
now includes verified TinyFish/Exa/Linkup/You.com once pasted, plus a
`fetch` capability routing TinyFish→Diffbot `fetch_url_chain`;
research brief handles verified search modes; rd_agents burns free
TinyFish before finite Tavily/Jina/Serper; Resend only counts as
delivery-configured with RESEND_FROM (onboarding sender is owner-only);
SiliconFlow Xing/Agnes media catalog-only (never dead alternates);
verified set includes the 6 LLM providers; api .env.example completed.
Tests: 40 passed across tools/runtime/providers/registry/health/sweep/
models/learning/parallel; web tsc clean.
