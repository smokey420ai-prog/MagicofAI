# Magic of AI — API (`apps/api`)

> **Current state (Dec 19, 2026):** Magic of AI is LIVE (web + API on
> Vercel, Neon Postgres). Own email+password auth (no Google sign-in),
> Stripe-only payments, five tiers $5/$10/$20/$50/$70 (Universe = everything
> included), 7-day free trial (everything, same as Universe, 15,000
> credits, then the account locks until a subscription is paid), all sales final — no refunds,
> charge-on-success only. 154 AI makers, 3D companions, TV/movie
> makers, crypto agents (paper only). Free/cloud providers only.
> Sections below that describe mocks/stubs/two tiers are historical.

FastAPI backend for the unified app (one backend, role-based `owner`/`user`
experiences). Own email+password auth and Stripe-only payments
(Dec 16, 2026); some external services are credential-gated — see
[What is stubbed](#what-is-stubbed) below.

## Layout

```
apps/api/
├── main.py            # app factory, CORS, router + WebSocket mounting, startup
├── core/
│   ├── config.py      # pydantic-settings (env vars)
│   ├── security.py    # session tokens, role extraction, owner guard
│   ├── deps.py        # engine, SessionLocal, get_db, init_db, maybe_seed,
│   │                  #   sqlite<->Postgres UUID compatibility
│   ├── ids.py         # UUID helpers (as_uuid / uuid_str)
│   ├── plans.py       # CANONICAL four-tier split ($5/$10/$20/$50) + entitlements
│   ├── gateway.py     # STUB model gateway: routing, fallback, cost ledger, budgets
│   └── acceptance.py  # §72 acceptance checks per output type
├── schemas/           # pydantic v2: auth, user, post, assistant, studio,
│                      #   marketplace, billing, owner, subscriptions, gateway,
│                      #   evals, cost (+ UUIDStr alias)
├── routers/           # auth, users, feed, assistant, studios,
│                      #   marketplace, billing, subscriptions, gateway,
│                      #   evals, cost, owner
├── ws.py              # WebSocket /ws/assistant and /ws/notifications
├── tests/
│   └── test_smoke.py  # TestClient smoke suite (no pytest needed): python3 tests/test_smoke.py
├── requirements.txt
└── .env.example
```

## DB layer (`packages/db`)

SQLAlchemy models are **not** defined here — they live in the monorepo at
`packages/db/db_models` (domain modules: `core`, `social`, `ai`, `content`,
`commerce`, `ops`, `gateway`, `domains`) and are imported as the **`db_models`**
package. `main.py` adds both `apps/api` and `packages/db` to `sys.path` at import
time, so no extra setup is needed when running from this directory. From the
repo root you can be explicit:

```bash
PYTHONPATH=$REPO_ROOT/packages/db uvicorn main:app --app-dir apps/api --reload
```

All primary keys are PostgreSQL UUIDs. For local dev on sqlite,
`core/deps.py` compiles `postgresql.UUID` to `CHAR(32)` and adapts
`uuid.UUID` ↔ hex strings, so the same models run on both backends with no
model changes. The API surface exposes UUIDs as strings (`UUIDStr`); use
`core.ids.as_uuid()` to normalize UUID strings at trust boundaries (path
params, token subjects).

## Quickstart

```bash
cd apps/api
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # then edit SECRET_KEY etc.
SEED_DEMO=true uvicorn main:app --reload --port 8000
```

Tables are created on startup (`init_db`); when `SEED_DEMO=true` and the
users table is empty, demo data (owner, demo user, posts, products, agents,
flags, routing table, golden prompts, budget policy) is inserted. The default
`DATABASE_URL` is a local sqlite file — set a Postgres URL via env var for
staging/prod; no code changes needed.

API docs: http://localhost:8000/docs

Run the smoke suite (18 tests, no pytest required):

```bash
cd apps/api && python3 tests/test_smoke.py
```

## Auth — own email+password (Google sign-in removed Dec 16, 2026)

- `POST /auth/register` `{email, password, name}` → 201 + session token;
  7-day free trial with EVERYTHING (same as Universe $70) + 15,000
  credits starts immediately, no card required; then locked until paid. Duplicate email → 409. Owner email → role `owner`, free
  forever, no trial. Passwords are scrypt-hashed (`users.password_hash`).
- `POST /auth/login` `{email, password}` → session token; generic 401
  for unknown email / wrong password.
- `POST /auth/demo-login` `{account: "u_nova"|"u_owner"}` — demo picker,
  gated server-side by `DEMO_SIGNIN_ENABLED` (unset = on in dev, OFF in
  prod; 404 when disabled).
- `POST /auth/password-reset/request|confirm` — signed 1-hour reset
  tokens; delivery needs `SMTP_*` settings, otherwise the response
  honestly says email delivery needs setup (nothing faked as sent).
- `GET /auth/me`, `POST /auth/logout` (revokes the session row).
- Send `Authorization: Bearer <token>` (or the `aicol_session` cookie).
- **Dev shortcut (disabled when `ENV=prod`):** `X-User-Role: owner|user`
  (+ optional `X-User-Id` / `X-User-Email`) headers bypass login.
- Old `/auth/google/*` routes are gone and 404.

## Subscriptions — canonical five tiers $5/$10/$20/$50/$70

Universe $70 = everything (owner-only internals excluded). Seven credit
packs: 500/$3, 1,000/$5, 3,000/$10, 5,000/$15, 10,000/$25, 25,000/$50,
50,000/$90. The old $19/mo "Creator Pro" / 14-day trial is removed:

| Tier | Price | Access |
|---|---|---|
| Trial | Free, 7 days | EVERYTHING (same as Universe $70) + 15,000 credits, then locked until a subscription is paid |
| Starter | $5/mo | Partial: Home + AI command center (GOD AI, standard tier, daily task cap); Character Forge (≤5); Avatar Maker (basic); World Maker (1 world); Story Studio; Image Studio (capped); Music Studio (capped); Voice Studio (basic TTS, **no cloning**); Comic Studio; Learning Companions; Project Library (≤10); Social Network; Account/Settings/Support |
| Creator | $10/mo | Everything: all Starter features uncapped (fair use) + TV & Movie Studio, Cartoon & Anime Maker, Video Studio, Audiobook Studio, CGI & 3D Studio, Game Maker, AI App Builder, Social Media Maker + publishing, Business Services, Trading Intelligence (research + paper trading), CloudMine dashboard, full Avatar Universe (21 characters, rigging/animation), full agent workforce, priority queue |
| Pro | $20/mo | Creator + Pro pack, higher caps, 4,000 credits/mo |
| Studio | $50/mo | Pro + Studio pack (team/API/bulk), 10,000 credits/mo |
| Universe | $70/mo | EVERYTHING in app + website, highest caps, 15,000 credits/mo |
| Owner | Free forever | `smokey420ai@gmail.com` only: everything unlocked, no payment method, never checks out |

The split lives in `core/plans.py` (the single source of truth; the web app
implements this exact same split). Tier gates are enforced server-side:
`core.plans.require_feature(user, feature)` in routers, and job-type gates
in the gateway (`core/gateway.py`). `/billing/*` is a thin compatibility
layer over the same plans.

## Endpoints

| Area | Method & path |
|---|---|
| System | `GET /health` |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/demo-login` (gated), `POST /auth/password-reset/request|confirm`, `GET /auth/me`, `POST /auth/logout` |
| Users | `GET /users/me`, `PATCH /users/me`, `GET /users`, `GET /users/{id}`, `POST /users/{id}/follow`, `DELETE /users/{id}/follow`, `GET /users/{id}/followers`, `GET /users/{id}/following` |
| Feed | `GET /posts`, `POST /posts`, `GET /posts/{id}`, `PATCH /posts/{id}`, `DELETE /posts/{id}`, `POST /posts/{id}/like`, `DELETE /posts/{id}/like`, `GET /posts/{id}/comments`, `POST /posts/{id}/comments` |
| Assistant | `POST /assistant/chat` (SSE stream, or `{"stream": false}`), `GET /assistant/conversations`, `GET /assistant/conversations/{id}` |
| Studios | `POST /studios/jobs` (202, BackgroundTasks simulates 0→100; tier-gated), `GET /studios/jobs`, `GET /studios/jobs/{id}` |
| Marketplace | `GET /products`, `GET /products/{id}`, `POST /marketplace/checkout` (mock Stripe session), `POST /marketplace/checkout/{session_id}/mock-confirm`, `GET /marketplace/orders` |
| Billing | `GET /billing/plans` (Starter $5 + Creator $10), `GET /billing/subscription`, `POST /billing/subscribe` (starts 7-day trial, STUB), `POST /billing/cancel` |
| Subscriptions | `GET /subscriptions/plans`, `POST /subscriptions/checkout` (Stripe only; real session when keys configured, honest stub otherwise), `POST /subscriptions/webhook`, `GET /subscriptions/me`, `POST /subscriptions/cancel|reactivate|change-plan`, `GET /subscriptions/portal`, `GET /subscriptions/entitlements` |
| Gateway | `POST /gateway/jobs` (STUB routing + cost ledger + acceptance), `GET /gateway/routes`, `GET /gateway/providers`, `GET /gateway/jobs`, `POST /gateway/acceptance/check` |
| Evals | `POST /evals/prompts`, `GET /evals/prompts`, `POST /evals/runs` (golden-prompt regression vs STUB gateway), `GET /evals/runs`, `GET /evals/runs/{id}`, `GET /evals/results` |
| Cost | `GET /cost/usage`, `GET /cost/budgets`, `POST /cost/budgets`, `GET /cost/quotas` |
| Owner (role=owner) | `GET /owner/overview`, `GET /owner/revenue`, `GET /owner/withdrawals`, `POST /owner/withdrawals`, `PATCH /owner/withdrawals/{id}`, `GET /owner/analytics`, `GET /owner/users`, `PATCH /owner/users/{id}`, `GET /owner/moderation`, `PATCH /owner/moderation/{id}`, `GET /owner/agents`, `POST /owner/agents`, `PATCH /owner/agents/{id}`, `GET /owner/tasks`, `POST /owner/tasks`, `PATCH /owner/tasks/{id}`, `GET /owner/approvals`, `PATCH /owner/approvals/{id}`, `GET /owner/flags`, `PATCH /owner/flags/{key}`, `GET /owner/settings`, `PUT /owner/settings/{key}` |
| WebSocket | `/ws/assistant` (mock token stream), `/ws/notifications` (unread push + ping/pong) — auth via `?token=` query param, cookie, or dev `?role=` |

## Model gateway (STUB)

`POST /gateway/jobs` (`core/gateway.py`) routes by job type × tier
(job types: plan, chat, draft, image, video, voice, music, 3d, research,
code, eval; tiers: reasoning, standard, efficient) through the
`model_routing_policies` table, with an ordered fallback chain, retry +
exponential backoff, and per-job writes to `provider_usage` +
`cost_records` (would-be cost in cents). Budget guardrails: per-user daily
cost cap + daily job quota from the plan; 80% writes a `quota_events`
warning; 100% is a hard stop (402) unless an approved `approval_records`
budget-override exists for the user (the owner bypasses caps). Tier gates
apply per job type (e.g. `video` requires the Creator plan). §72
acceptance checks (`core/acceptance.py`) run on job completion when
evidence is supplied. **No real provider is called and no real generation
is produced** — results are labelled `stub: true` with a `[STUB]` prefix.

## What is stubbed

Honest inventory — nothing below is live, and nothing here pretends it is:

- **Model providers (fal.ai, OpenAI, Anthropic, ElevenLabs, Stability,
  Runway):** STUB. The gateway routes to named stub providers, returns
  `[STUB]` results, and records would-be costs. No API keys exist and no
  real generation happens. Connecting a real provider is a config/code
  change in `core/gateway.py` only after the user authorizes spending.
- **Stripe:** STUB. Checkout creates `cs_mock_…` sessions, subscriptions
  are `sub_mock_…`, the webhook accepts stub events when no
  `STRIPE_WEBHOOK_SECRET` is configured. **Taking real payments needs real
  Stripe keys** — supply `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`,
  `STRIPE_WEBHOOK_SECRET` and wire the real SDK calls; until then no real
  money moves.
- **PayPal:** removed entirely (Dec 16, 2026) — no client, catalog
  entry, checkout, webhook, or payout destination. Stripe only.
- **Google sign-in:** removed entirely (Dec 16, 2026) — accounts are
  email+password. (Gemini, the AI provider, is unaffected.)
- **Assistant / studios / WebSockets:** mock replies and simulated
  progress (0→100) with mock `cdn…/mock/…` result URLs.
- **Trading / CloudMine / mining:** tables exist (§56.14, §56.7 not yet
  modelled); no exchange, pool, or wallet is connected and no real
  trading or mining happens. Reward estimates are not balances (§2 truth
  rules).

## Notes

- **Two tiers only:** Starter $5/mo, Creator $10/mo, 7-day trial, owner free forever.
- **Withdrawals:** Stripe only — daily settlement into the Stripe business account (business debit card ending 8365 spends from it) and Stripe Instant Payouts to the debit card, each withdrawal explicitly owner-approved.
- **Marketplace:** owner-published assets only; user sellers are a later phase.
- **Agents:** role-configured agent records, not bespoke per-agent systems.
