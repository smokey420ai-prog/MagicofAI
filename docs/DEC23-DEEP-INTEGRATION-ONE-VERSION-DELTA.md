# DEC23 Deep Integration — ONE Version of Magic of AI

James (Dec 23, 2026): "Do all that but only put it all into one
version of magic of AI" / "Yes build it all inside my magic of AI
app". Everything below lands in the single existing app+website
(one codebase, one live deployment, PWA/website parity). A–E are
honest integration badges inside the one app, NOT product versions.
Later same-day James directions (launcher credits, Multiverse $100,
ten packs, skills/features, owner-free audit, 10% creator commission)
are recorded in the addendum at the end and supersede any earlier
"launch free / pricing unchanged" wording below. No spending;
paid/adult stay out.

## Headline math (exact)

- Grand total **23,068** = **409 ours (A)** + **186 embedded-verified
  (B)** + **22,473 external-only (E)**. D provider lanes are not
  double-counted in the tool total.
- **Runs inside: 595** (409 A + 186 B). External: 22,473 (1-credit launcher handoff; free at official site).
- A = 401 existing catalog + 5 new own functions + 3 open-source-style
  ports (original code) = 409. Real Tools 11 → 19.
- Directory stays 22,659 entries; B is a verified subset of it, not
  additive. Previous total 23,060 → 23,068 (+8 new in-app tools).

## Phase 0 — audit/classify (evidence, not guesses)

Script: `scripts/deep_integration_audit.py` (reproducible).
Data: `apps/api/data/integration_tiers.json`.

- Top 240 Hugging Face Spaces by likes HEAD-checked on their direct
  `*.hf.space` app URLs for status + CSP `frame-ancestors` /
  `X-Frame-Options`. 190 allowed framing; 50 blocked/dead
  (23 CSP frame-ancestors, 23 HTTP 404, 3 timeout, 1 HTTP 503).
- 4 framing-allowed entries excluded from B anyway: MIDJOURNEY,
  Sparc3D, ElevenLabs TTS (brand-confusing / paid-brand demo) and a
  face-recognition biometric entry. **B = 186.**
- Unverified HF entries (10,080) stay E with candidate tag
  `B_embed_unverified` — never claimed embeddable without evidence.
- **C candidates: 9,704** (GitHub 9,662 + GitLab 17 + PyPI 16 + npm 9
  open-source entries). Candidates only: license is recorded at
  harvest as "licensed" but per-entry license name/host feasibility
  must be verified before any port; they remain external until then.
- **D directory candidates: 2** (API keyword in directory-verified
  entries, unverified). Real D value is the provider fabric lanes:
  configured-in-deployment vs key_pending (16 verified free keys +
  R2/B2 awaiting James's Vercel paste; Brave prepay $0). Key-pending
  is never claimed live; lanes auto-activate on paste + redeploy.
- Category demand: utility 4,419, image 4,360, coding 3,549,
  chat/LLM 3,323, voice/audio 2,190, data/ML 1,646, video 1,362,
  writing 795, learning 366, 3D 213, business 206, design 167,
  games 63. B batch is popularity-first, so image/voice/video/3D/
  coding top apps (FLUX Schnell/Dev, Wan2.2, Hunyuan3D, AnyCoder,
  Background Removal, Whisper, F5-TTS, DeepSite, AI Comic Factory…)
  are inside first.

## Phase 1 — embed viewer (one app)

`FreeDirectoryClient`: sandboxed iframe viewer
(`allow-scripts allow-same-origin allow-forms allow-popups
allow-downloads`, `referrerPolicy=no-referrer`, lazy load), Galaxy
frame, mobile/PWA parity, maker attribution, loading + slow-wake
states, Official-page fallback always visible. Viewer accepts only
`https://<sub>.hf.space` embeds (deep-link validation included) — no
arbitrary iframe injection, no credential leakage (cross-origin,
no-referrer). Embedded open-inside = 1 credit for the Magic of AI inside experience (charged on viewer load, owner free); maker's app is free at its official page.
Cards badge "▶ Runs in Magic of AI" (B) vs "External free" (E),
with C/D candidate notes where applicable. Tier filter:
Inside / External / C candidates / D candidates.

Honest limit: header-verified framing ≠ guaranteed runtime success —
free Spaces sleep/queue; viewer shows loading/fallback honestly and
Launch remains one tap away.

## Phase 2 — our own top functions (+5, Real Tools)

Original browser code in `apps/web/lib/realTools.ts`, wired in
`/real-tools`: Keyword & Hashtag Builder, Readability & Tone
Checker, Markdown Table Builder, Color Palette Generator,
Passphrase Generator (local crypto RNG, never transmitted).
Deterministic browser tools under existing plan access (LockedGate).
Per James Dec 23 pricing direction, every Real Tool run now costs
1 credit (validated input first, idempotent per run, owner free);
AI execution elsewhere keeps credits-on-success.

## Phase 3 — open-source-style ports (+3, Real Tools)

Classic OSS utilities rebuilt from scratch (no code copied):
JSON Formatter & Validator, Regex Tester (capped pattern/input),
CSV ↔ JSON Converter. License-clean by construction (original
implementation of generic functions).

## Phase 4 — free-API lanes (D)

Provider fabric unchanged in mechanism, now surfaced in tier math:
env-driven, fallback chains, truthful configured vs key_pending,
presence only. Nothing new claimed live. James's Vercel paste of the
16 verified free keys + R2/B2 remains the unlock for Exa/Brave/
Linkup/You.com/TinyFish search, GLM-4.5-Flash, speech/model lanes
and storage. No spending, no top-ups, Groq/SambaNova out.

## Phase 5 — one-world polish

- Favorites + recent history per user: `GET /tools/library`,
  `POST /tools/library/favorite`, `POST /tools/library/recent`
  stored in existing `user_preferences` JSON (no migration), only
  real directory URLs accepted, caps 200/50, private to the account.
  UI sections on /tools; star/save on every card; recent recorded on
  launch/viewer open.
- Quality ranking: log-popularity + inside-first boost in directory
  search; recommendations (brain/Gody/search) prefer B embedded
  tools first, preserving relevance.
- Workflow planner: B steps open the in-app viewer via
  `/tools?embed=…` deep link; A steps execute in-app (credits on
  success); E steps hand off labeled launch-free.
- Dead-link/paid-flip recheck: rerun
  `scripts/deep_integration_audit.py --write` periodically (HEAD-only,
  top-N by popularity) plus directory integrity tests (adult/paid
  guard) in CI batches; respect free limits, batch deploys.
- Speed: server-side search/filter/pagination unchanged (24/page),
  tier filter server-side; viewer iframe lazy.

## Counts surfaces updated

Web constants (`toolCatalog.ts`: directory 22,659, in-app 409,
embedded 186, runs-inside 595, external-only 22,473, total 23,068),
home, features, FAQ, manifest, FreeToolsClient, directory UI,
tool graph summary, brain core 66 / brain runtime / motherboard
labels. HQ Space still shows 23,060 — stale until James approves HQ
update + Sync separately (not touched here).

## Verification (local, pre-deploy)

- `test_deep_integration_dec23.py` (new) + updated
  `test_free_directory_dec23.py` + `test_mega_wire_evolution_dec23.py`:
  19 passed.
- Web `tsc --noEmit` clean. New Real Tools functions smoke-run in
  Node (all 8 produce correct output).
- API OpenAPI paths include `/tools/library*`, `/tools/directory`,
  `/tools/graph*` (728 paths); proxy prefix `tools/` already allows
  the new endpoints.
- Live verification after push/deploy: counts/split on
  home/features/FAQ/manifest, directory tier filter, embed viewer
  sample, favorites/recent, workflow mixed steps, search citations,
  health ok/prod, pricing exact, /docs 404, owner endpoints 401.

## Remaining / next batches

1. James: Vercel paste 16 free keys + R2/B2 (Phase 4 unlock);
   HQ update approval + Sync tap.
2. B expansion: audit next HF popularity bands (240→1000+) in
   batches; each batch header-verified before badge flips.
3. C ports: verify per-entry license + browser feasibility for top
   OSS candidates, port original-code batches.
4. D: verify the 2 directory API candidates on official docs;
   wire only with free terms + key/no-key proof.
5. Billing-core fixes still await James's explicit approval — not
   included.

## Launcher (James Dec 23 ~12:12 PM: launch button on everything)

Every directory tool card in the one app has a big 🚀 Launch button
opening a mobile bottom-sheet (desktop dialog) with best-available
honest options; favorites/recent/workflow/search/Gody surface the
same launcher. Per-option verified counts:

- **Open inside Magic of AI: 186** (B embed-verified viewer).
- **Launch official site: 22,659** (every directory tool; free, no
  credits, opens phone browser/new tab). In-app A tools launch via
  their in-app surfaces/equivalents.
- **Official install/download: 1,829** — only where the entry URL
  itself is the official install page: VS Code Marketplace 1,376,
  Firefox Add-ons 428, npm package pages 9, PyPI package pages 16.
  No guessed store links, no unofficial APKs/mirrors/cracked —
  integrity test asserts download_url == official entry URL on an
  official host and bans apk/mirror signals.
- **Add to home screen guidance: 11,151** web tools (HF Spaces +
  directory/AIxploria-verified web apps): launch → browser menu →
  Add to Home screen. Plus prominent Magic of AI PWA install button
  in the directory (beforeinstallprompt when available, guidance
  fallback, installed state) so the whole universe installs as one
  app on their phone.
- **Save ★** to per-user library + recent launches (Phase 5) from
  card and sheet. Sheet also carries "Or do it in Magic of AI"
  equivalent (credits on success, owner free).

Copy never implies external tools run inside or downloads are
hosted by Magic of AI.


## Addendum — Dec 23, 2026 later directions (supersede above where noted)

James: launcher on every tool; "make everything cost credits inside
my app and website and upgrade and update my subscriptions and add
one more subscription $100 and also make 10 credit packs"; "add all
new features and skills with all the tools"; "make sure I get
everything for free everyone else has to use credits for everything";
"every app or website made through my app and website I get 10%
commission off that app and website".

### Launcher (every tool, one version)
- Open inside (B embed-verified): **186**. Launch official site:
  **22,659** directory tools. Official install/download page:
  **1,829** (VS Code 1,376 + Firefox 428 + npm 9 + PyPI 16; only where
  the entry itself is the official marketplace/package page).
  Add-to-home-screen guidance: **11,151**. Magic of AI PWA install
  button prominent. No unofficial APK/mirror/cracked/guessed links;
  downloads never hosted by Magic of AI.
- Launch sheet per tool: Open inside / Launch / Download / Add to
  home / in-app equivalent / Save (free), alternatives, skills,
  credit cost + disclosure. Favorites/recent/personal library with
  collections, export and delete (own data only).

### Skills + features
- **49-skill taxonomy** (`core/tool_skills.py`); **22,659/22,659
  directory tools tagged (100%)**, max 6 tags/tool, category-default
  guarantee. Skill browse/filter chips + select, need search
  ("I need to remove a background" → background_removal, inside
  first), sort best/popular/trending.
- Top skills: productivity 4,720 (56 embedded), text_to_image 4,481
  (71), image_editing 4,375 (71), chat_assistant 4,349 (8),
  code_generation 3,552 (3), agents_automation 2,540 (1),
  text_to_speech 2,263 (26), music_generation 2,196 (27).
- Gap = no B embed yet (A in-app surface still listed): writing 916,
  rag_knowledge 511, marketing_seo 342, translation 335,
  documents_pdf 269, finance_trading 200, summarization 177,
  security_privacy 138, data_tools_dev 131, animation 130,
  converters_calculators 111, code_review_debug 82, presentation 79,
  game_dev 78, health_fitness 76, grammar_editing 75, app_builder
  70, social_media 69, avatar_character 59, resume_career 43,
  podcast 28, audio_editing 14, qr_codes 5, email_communication 4,
  color_palette 1. Owner-only `GET /tools/skills/gaps`.
- Features shipped: compare side-by-side (tier cap 4, Multiverse/
  owner 6), alternatives/similar tools, 8 goal collections (Creator,
  Musician, Coder, Student, Business, Video, 3D & Worlds, Voice),
  trending/popular/quality ranking, workflow planner with skills +
  per-step costs + copy/download/share checklist, tool detail/launch
  sheet, personal library collections/export/delete, Agent/Assistant
  Maker skill picker (taxonomy IDs only, legacy aliases mapped,
  max 12, labels on cards), Gody/brain/search/tool-graph skill
  routing + correct credit costs.

### Pricing: six tiers + ten packs
- Starter $5/500, Creator $10/1,500, Pro $20/4,000, Studio
  $50/10,000, Universe $70/15,000 (all features), **Multiverse
  $100/30,000** (all features + most credits, lowest costs at 15% of
  base min 1, Agent/Assistant cap 1,000 each, highest caps: compare
  6, saved collections 100, workflow steps 24, priority lanes).
  Trial stays Universe 7 days/15,000, then locks. Owner-only
  brain/workforce/financials in no tier.
- Ten packs: 500/$3, 1,000/$5, 3,000/$10, 5,000/$15, 10,000/$25,
  25,000/$50, 50,000/$90, **75,000/$125, 100,000/$160,
  200,000/$300**. Grants only on verified webhook; locked cannot
  buy packs; owner cannot buy; no refunds; Stripe tax.
- Stripe honesty: code is env-driven with `checkout_available` /
  `checkout_state: live|activating`. Multiverse needs
  `STRIPE_PRICE_MULTIVERSE` (alias `STRIPE_PRICE_MULTIVERSE_MONTHLY`)
  and new packs `STRIPE_PRICE_CREDITS_75000/100000/200000` created in
  the LIVE Magic of AI Stripe account and pasted into Vercel
  Production; until then those checkouts show disabled "activating",
  never a fake session. (The Muse Stripe connector account checked
  Dec 23 is a different/older account — do not create prices there.)
  No real test charge made.

### Credits: owner free, everyone else credits
Base costs (tier rate applied, min 1; owner always 0):
chat/maker_text/search 1; gateway_job/voice/learning/companion_chat/
assistant_chat 2; maker_image/wallpaper/character/avatar/
companion_art/research/agent_run/crypto_agent_run/launch_kit 5;
agent_create/assistant_create/music/comic/world/code/studio_job 10;
audiobook/cgi_3d 20; video 25; tv_movie/game/app_build 50;
**tool_open_inside/tool_launch/tool_download/real_tool/creator_tool/
publish_creation 1; workflow_plan 2**.
Rates: starter/free/locked 100%, creator 90%, pro 75%, studio 50%,
universe/trial 25%, multiverse 15%, owner 0. 1-credit actions cost
1 on every non-owner tier (minimum-1 rule, disclosed).
Charge only on real success/handoff, idempotent keys on launcher/
Real Tool/workflow/publish (no double-charge on retry/back), locked
403, insufficient 402 with buy path, no negative balances.
Disclosure at button level: launcher credit pays for the Magic of AI
launcher/inside experience; external tool free at its official site,
go directly if preferred; credit does not buy the third-party tool,
premium features or download.
No-charge list (only these): public marketing/pricing/FAQ/legal
viewing, sign-in/register, viewing own account/balance, buying
subscription/packs (checkout itself), support/contact, directory/
skill/collection/compare browsing to see prices, saving/exporting/
deleting own library/favorites, safety/account/security actions.
Endpoint audit categories: charged = AI/tool/launcher/generation/
search/workflow/maker/agent/assistant/voice/music/crypto/studio/
publish actions (incl. fixed bypasses: brain-runtime tool-graph/
workflow/non-AI tools, wallpaper generation/stock use, vision
analyze on real analysis only); owner-only = brain/cores/workforce/
financials/keyforge/owner/mcp-owner/storage-owner/evals/rd and
skill gaps; no-charge = list above + own-data CRUD/browsing.
Deterministic Gody pricing/info replies are support/info (no
charge); real Gody gateway answers and maker actions charge as above.

### Creator commission: 90% creator / 10% Magic of AI
- Every non-owner app/website registered + published/monetized
  through Magic of AI: **10% commission to James/Magic of AI** on
  revenue (sales/subscriptions/IAP/paid access), creator keeps 90%
  before Stripe fees/tax (separate ledger lines, half-up rounding).
  Owner exempt (100%). Platform subscriptions/packs not commission.
- Terms version 2026-12-23 at `/legal/creator-commission`; explicit
  acceptance gates publish/monetize (1 credit, owner free); existing
  creations asked at next publish/monetize — never retroactive.
- Platform checkout (`POST /creator-commission/creations/{id}/
  checkout`): ledger written only on verified webhook
  (`kind=creator_sale`), idempotent per session; commission lands in
  owner earnings pile. With Stripe Connect configured
  (`STRIPE_CONNECT_ENABLED=true`) + creator `acct_...`, destination
  charge with 10% application fee. **Connect is not configured yet**:
  gross settles to platform Stripe account, 10% retained/recorded,
  creator 90% net recorded payable (`payable_pending_connect`) — no
  fake transfer. James steps: enable Connect in Stripe Dashboard →
  set `STRIPE_CONNECT_ENABLED=true` in Vercel API Production →
  creators save connected account ID in dashboard → test-mode split
  verification before live reliance.
- External revenue (own Stripe/PayPal/ads) cannot be auto-taken:
  creator reports period+amount in dashboard → 10% due ledger →
  pays via commission checkout (`kind=creator_commission_due`,
  webhook marks paid, idempotent). Enforcement = terms + publish/
  monetize standing, stated plainly.
- Dashboards: creator `/creator-commission` (own creations, gross/
  commission/fees/tax/net, due, payout status, report/pay actions);
  owner totals + per-creator breakdown in same dashboard + owner-only
  `GET /creator-commission/owner` (401/403 non-owner). Creator
  payouts only via configured Connect/payout path; James withdrawals
  still need his approval + passkey. Lawyer review recommended
  before scale (stated in terms).
- Flow: buyer pays in Magic of AI checkout → 10% to Magic of AI/
  James earnings → 90% creator share minus Stripe fee = creator net
  payable/Connect transfer → ledger shows every line. External:
  creator collects → reports → 10% due → pays in-app → marked paid.

### Verification / staleness
- Tests: `test_dec23_pricing_skills_credits.py`,
  `test_creator_commission_dec23.py` plus updated credit-economy/
  deep-integration/mega-wire/universe suites. Web tsc clean.
  (Build/live results recorded in final report; HQ Space is stale
  at 23,060/five tiers until James approves update + taps Sync —
  not updated in this run.)

### Brain learning + fallback onto the brain
- `core/brain_fallback.py`: allowlist stripper (private content/
  credentials/payment/identity stripped before storage; owner full
  metadata, users anonymous aggregate default / consented
  pseudonymous, opt-out nothing; export/delete via existing
  learning endpoints), health scores + circuit breakers per
  provider/tool, quota/health-aware ordering, eval gate (min samples
  + margin) before learned routing applies, bounded attempts (no
  retry storms), charge once only on successful outcome (failed
  attempts/embed free, owner 0), honest degraded labeling.
- Learns from: tool/skill/feature outcomes, embed load success/
  failure, launch/download handoffs, provider health/quota/model
  performance, search quality aggregate, maker/studio/Real Tool
  outcomes, workflow step success/substitutions, feature usage
  aggregate, creator app/site aggregate. Launcher/Real Tool/
  fallback-plan outcomes recorded (metadata only, best-effort).
  Distilled knowledge keeps source/license records, original
  summaries only — capability survives a provider/tool expiring.
- Fallback order: alternate provider/model lane -> in-app
  equivalent -> embedded-to-launch handoff -> directory alternative
  by skill (inside first) -> distilled knowledge labeled "live
  source unavailable". `POST /tools/fallback-plan` (browsing free,
  step actions charge normally); viewer has "Embed blocked? Brain
  fallback: Launch official site · 1 credit" (failed embed not
  charged). Owner audit: `GET /tools/brain-learning` (owner-only).
- Proof: `test_brain_learning_fallback_dec23.py` — simulated
  provider failure falls back with single charge, owner-free
  fallback, all-lanes-fail zero charge/no fabrication, circuit
  breaker skips open lane, stripper removes prompt/email/key/name,
  embed-blocked plan includes launch handoff + alternatives.

## Addendum — User realm vs owner realm (James, Dec 23 ~12:31 PM EST)

- User realm `/my-realm` + `GET /tools/my-realm`: own assistant/avatar/agents/library/creations/ledger counts and doors to Assistant Maker, Agent Maker, companions/avatars, characters, tools/skills, Real Tools, makers, studios, Media Editor, search, App Builder, creator commission. Own data only.
- `POST /tools/my-assistant/plan` free preview summary with skills, step kinds, estimated credits, approval reasons (user threshold, confirm-external). `POST /tools/my-assistant/execute` 409s without approval above threshold (no charge), charges workflow planning once idempotently (owner 0), returns search → in-app/tool → verify steps, saves tool steps to the user's library collection, audits the execution, records privacy-safe learning outcome. External launch/publish/delete never auto-run.
- Avatar/character customization persists per user (existing character system; sheet builder hardened against malformed appearance shapes). IDOR tests: user B cannot read/patch/delete user A avatar; B realm/library/commission ledger empty of A data.
- Owner control plane `GET/PATCH /tools/owner/control` (require_owner): kill switches for tools/providers/features + learning pause (SystemSetting `owner_kill_switches`, audited), pricing/pack display, commission totals, brain-learning summary, control inventory (flags/settings/moderation/users/approvals/earnings/brain/workforce/audit), separation + hard-bounds statements. Disabled tool launch = 503, no charge, brain fallback offered; disabled providers excluded from fallback lanes; learning pause stops user learning storage. Owner endpoint matrix test: 10 owner paths 401/403 for non-owner and signed-out.
- Tests: `test_user_realm_owner_separation_dec23.py` 5 passed.

## Addendum — Ipsion AI replacement + subscription upgrade confirm (James, Dec 23 ~12:37–12:38 PM EST)

Ipsion AI trial ends Sat Dec 26, 2026; James decided let it shut off, pay nothing, put the replacement inside Magic of AI. Researched public sources only (ipsion.ai, ipsion.ai/pricing, ipsion.ai/help, public listings, read Dec 23, 2026); no login to James's Ipsion account, no data download, no copied UI/code/branding — feature-level mapping, original implementation.

| Ipsion feature/skill (public) | Magic of AI replacement | Status |
|---|---|---|
| Persistent agent team, specialized roles (Main/Research/Task + added) | Agent Maker + Assistant Maker + My Realm/My Agent Team (`/my-realm`, `/my-agents`, `/assistant-maker`), caps 3/20/50/200/500/1,000 | Already had + team panel built now |
| Plain-language goal → multi-step work | My-assistant plan/execute + workflow planner + tool graph/skills | Built this run |
| Approvals before send/spend/delete, one-tap send/change/not-now, Needs-you inbox | `GET/POST /tools/my-team`, approval cards + decide endpoint, threshold/confirm-external in assistant execute | Built now |
| Trust levels (learns, mistake drops level), corrections remembered | Trust levels supervised/guided/trusted/autonomous; correction endpoint remembers + drops one level | Built now (original labels) |
| Scheduled jobs/reports across sessions | Scheduled goals daily/weekly/monthly (`/tools/my-team/schedule`), setup charges planning once, runs charge on success, consequential steps wait in Needs you | Built now (saved schedules; no fake autonomous external execution) |
| Project memory, learns from approved results | Personal memory, activity/brain learning (privacy-safe), agent memory, corrections | Already had |
| Research/search with sources, writing, social drafts, outreach drafts | AI search with citations, makers/studios, social maker drafts, launch kit | Already had |
| Build/test/launch websites & apps with payments | App Builder + creator publish/monetize 90/10 commission + checkout/ledger | Built this run (Connect activation pending James) |
| Image/video creation | Image/video makers + studios, embedded tools, Media Editor | Already had |
| Model matrix routing, fallback | Provider fabric + brain health/circuit breakers/fallback planner | Built this run |
| Integrations (Gmail/Calendar/Drive/Slack/Shopify/Stripe/WhatsApp/LinkedIn etc.), connected accounts in watchable browser | Directory launcher (22,659 official handoffs) + provider lanes; per-user OAuth account connections + watchable agent browser | Partial: launcher live; OAuth connections/agent browser queued next batch (needs per-service OAuth apps/approval, never credential sharing) |
| Private cloud computer per user, device/phone control (Mac/PC/Android) | Not feasible under free/cloud + no-hardware rule; alternative: installable PWA parity + launcher/download handoffs + add-to-home | Not feasible + alternative shipped |
| Web/Mac/Windows/iPhone/Android console | One-version PWA + website full parity, mobile launcher | Already had (PWA install; no native store apps yet) |
| Domains/social accounts per plan | Creator creations + commission; custom domains/social posting only to James-linked accounts with approval | Partial/queued: custom domain connect next batch |
| Pricing $99–$499/mo, 2-week trial | Magic of AI $5–$100/mo, 7-day Universe trial, 10 credit packs, owner free | Replaced cheaper; Ipsion let go Dec 26, no payment |

Queued next batch (ranked): 1) per-user OAuth connections (Google/Microsoft/Slack/Shopify/Stripe) with approval-gated actions; 2) watchable agent-browser sessions for external steps; 3) scheduled-goal runner wiring to daily-jobs with run history/reports; 4) custom-domain connect for creator sites; 5) team/workspace sharing for Studio+.

### Subscription upgrade/update (confirmed in-sequence)
| Tier | Price | Credits/mo | Per-action rate | Agent/Assistant caps |
|---|---|---|---|---|
| Starter | $5 | 500 | 100% base | 3 / 3 |
| Creator | $10 | 1,500 | 90% | 20 / 20 |
| Pro | $20 | 4,000 | 75% | 50 / 50 |
| Studio | $50 | 10,000 | 50% | 200 / 200 |
| Universe | $70 | 15,000 | 25% | 500 / 500 |
| Multiverse | $100 | 30,000 | 15% (min 1) | 1,000 / 1,000 |
Trial = 7-day Universe. Owner free/unlimited. Every tier's plan copy now lists 23,068 tools/595 inside, 49 skills, My Realm/agent team, workflow, 90/10 commission (same 10% all tiers), brain fallback; feature flags `tool_directory`/`my_realm`/`creator_commission` in Starter set so all tiers inherit. 10 packs exact. Upgrade/downgrade via Stripe checkout/portal behavior unchanged; grants webhook-verified only; existing benefits not removed. Multiverse + 3 new pack prices: env-driven, honest "activating" until James pastes price IDs into Vercel (`STRIPE_PRICE_MULTIVERSE`, `STRIPE_PRICE_CREDITS_75000/100000/200000`). Matrix test `test_ipsion_replacement_subscriptions_dec23.py` 2 passed.

## Addendum — Owner-only financial visibility (James, Dec 23 ~12:43 PM EST)

Only James's verified owner account sees earnings/revenue/MRR/payouts/commission totals/withdrawals/Stripe/financial exports. Audit: `/owner/*` and `/finance/*` are `require_owner` server-side; `/analytics/earnings` + `scope=all` require `analytics_platform`, which is in `OWNER_ONLY_FEATURES` and in no paid/trial tier; `/creator-commission/owner` and `/tools/owner/control` owner-only. Creators see only their own creations/ledger/net (dashboard has no owner/platform fields; IDOR tested). Regular users see only own subscription/credits. Public copy carries no revenue/user-count social proof (features "owner totals" wording removed). Gody guard in `assistant_brain.answer`: non-owner platform-earnings/revenue/MRR/payout/subscriber extraction prompts are deflected before any model/search path, with own-ledger pointer; own-earnings questions unaffected. Directory/collections/skills responses contain no platform financial fields. Matrix test `test_owner_financial_visibility_dec23.py` 3 passed: 17 financial endpoints × anonymous (cookies cleared) + trial user all 401/403, owner 200 on core surfaces. Owner financial views for James: `/owner` pages in-app, `/creator-commission` owner section, `GET /tools/owner/control`. HQ public-only/no-money and Dash private rules unchanged. Withdrawals still James approval + passkey.
