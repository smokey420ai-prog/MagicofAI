# Universe $70 tier + tier ladder — Dec 21, 2026

Owner direction: subscriptions $5 Starter / $10 Creator / $20 Pro /
$50 Studio plus NEW $70 tier that gets EVERYTHING in the app + website;
keep the 7-day trial; owner free forever with everything. Improve
subscriptions: designs/features/skills split by tier — more money,
more you get — with a clear tier ladder in plans/UI.

## What shipped (code)

- **Universe $70/mo** (`universe`, 7000 cents) in `core/plans.py`:
  `UNIVERSE_FEATURES` = every Studio feature + free-tier features +
  Universe-only pack flags = every non-owner feature flag in the app.
  Owner-only internals (brain/agents/controls/financials,
  `OWNER_ONLY_FEATURES`) stay owner-only — never sold at any tier.
  Owner = Universe + owner-only, free forever, uncapped, never checks out.
- **Credits**: Universe 15,000/month (Studio 10,000). Ladder:
  500 / 1,500 / 4,000 / 10,000 / 15,000; trial unchanged at 10,000
  with full Creator access for 7 days.
- **Caps**: Universe above Studio on every cap (e.g. 1,000 image +
  2,000 text maker generations/day, 500 agents · 5,000 runs/day,
  50,000 memory items, highest priority queue).
- **Tier ladder** (`TIER_LADDER` in plans.py, exposed on
  `/subscriptions/plans`, `/billing/plans`, entitlements; mirrored in
  `apps/web/lib/tiers.ts`): designs/features/skills split per tier —
  Starter core designs+skills → Creator full effects/all styles +
  companion/TV/movie/crypto skills → Pro design/skill pack + early
  access + commercial license → Studio design/skill pack + team/API/
  bulk → Universe EVERY design pack, feature and skill incl. future
  ones day one. Enforced via `designs_*`/`skills_*` flags that unlock
  exactly at their tier and above; feature sets, caps and credits
  strictly grow with price (tested).
- **Checkout**: plan flows through the existing Stripe checkout /
  change-plan / webhook paths by plan id. Env slot
  `STRIPE_PRICE_UNIVERSE` added to config, stripe_client price map,
  KeyForge registry and `.env.example`. Until the price ID is set,
  Universe checkout is an honest 503 naming the slot — never a fake
  session, never a charge.
- **Website**: pricing page (Universe card + ladder comparison table,
  "more money, more you get"), SubscriptionManager (Universe card with
  designs/features/skills lines, checkout/switch), register preselect,
  owner subscriptions, tier ranks (Universe 5, owner 6), home/FAQ/
  terms/refunds/wallet/ProBadge copy. MRR/finance/analytics, promo
  copy, assistant pricing answer, MCP pricing and blueprint canonical
  pricing updated to $5/$10/$20/$50/$70.

## Stripe price — NOT created (honest status)

Investigated Dec 21, 2026: the repo `.env` Stripe secret key is a
live restricted key but **expired** (Stripe API returned
`api_key_expired` on read-only account/price lookups). The rotated
live key lives only in Vercel env, so no price could be created or
verified from here, and none was faked. No charge was made.

**James's exact step to switch Universe checkout on:**
1. Stripe Dashboard (live Magic of AI account) → Product catalog →
   Add product: name `Magic of AI Universe`, tax code
   `txcd_10103000` (SaaS personal use, same as the other subscription
   products), recurring price **$70.00 USD / month**, tax behavior
   exclusive (tax added at checkout, same as the other plans).
2. Copy the new Price ID (`price_...`).
3. Vercel → `magic-of-ai-api` project → Settings → Environment
   Variables (Production): add `STRIPE_PRICE_UNIVERSE` = that Price ID.
4. Redeploy the API (or wait for the next deploy). Universe checkout
   then creates real Stripe Checkout sessions like the other plans;
   completing one starts the 7-day trial, then $70/mo + tax.

## Tests

`apps/api/tests/test_universe_tier.py` (9 tests): pricing ladder,
credits/caps above Studio, everything-except-owner-only, mock
checkout → entitlements → 15,000 credit grant, plans/billing
endpoints, `STRIPE_PRICE_UNIVERSE` slot refusal/resolution, owner
free-forever/no-checkout, trial unchanged, tier-ladder growth +
pack-flag unlock points. Existing pricing enumerations updated
(smoke, wiring, upgrade cycles, blueprint, eval suite).
