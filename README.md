# Magic of AI Multiverse — Deployable Monorepo

> **Current state (Dec 19, 2026):** Magic of AI is LIVE (web + API on
> Vercel, Neon Postgres). Own email+password auth (no Google sign-in),
> Stripe-only payments, five tiers $5/$10/$20/$50/$70 (Universe = everything
> included), 7-day free trial (everything, same as Universe, 15,000
> credits, then the account locks until a subscription is paid), all sales final — no refunds,
> charge-on-success only. 154 AI makers, 3D companions, TV/movie
> makers, crypto agents (paper only). Free/cloud providers only.
> Sections below that describe mocks/stubs/two tiers are historical.

A real, runnable codebase for the **Magic of AI** unified platform:
**one platform · one codebase · one backend · one database**, with **two role-based
experiences** (User App + Owner Control Center). Built from the canonical
`AI_CREATOR_OF_LIFE_UNIFIED_APP_BLUEPRINT_2_8rov.md` and the database-schema spec.
A validated clickable prototype lives separately at `../ai-creator-of-life/`.

## Architecture

```
                        ┌─────────────────────────────┐
                        │        apps/web (Next.js 14) │
                        │  App Router · TS · Tailwind  │
                        │  (user) /home /assistant …   │
                        │  (owner) /owner …            │
                        └──────────────┬──────────────┘
                                       │ REST /api/*  +  WS /ws/*
                        ┌──────────────▼──────────────┐
                        │     apps/api (FastAPI)       │
                        │  routers · pydantic · WS     │
                        │  background studio jobs      │
                        └──────┬──────────────┬───────┘
                               │              │
                 ┌─────────────▼────┐   ┌─────▼─────────┐
                 │ packages/db      │   │ redis:7       │
                 │ SQLAlchemy 2.0   │   │ cache · pub/  │
                 │ Alembic → pg:16  │   │ sub · queues  │
                 └──────────────────┘   └───────────────┘
```

## Prerequisites

- Docker + Docker Compose (easiest path), **or**
- Node 20+ / npm, Python 3.12+ / pip

## Quickstart

### Option A — Docker (recommended)

```bash
cp .env.example .env          # edit SECRET_KEY for anything beyond local dev
docker compose up --build
```

- Web: http://localhost:3000
- API docs: http://localhost:8000/docs
- Postgres: localhost:5432 · Redis: localhost:6379

On first boot the API auto-creates tables and seeds demo data (`SEED_DEMO=true`):
register your own email+password account on `/register` (7-day free trial,
EVERYTHING same as Universe $70 + 15,000 credits, no card required), or use the demo sign-in on
`/sign-in` as **nova@example.com** (user) or **smokey420ai@gmail.com**
(owner, everything free forever). Google sign-in was removed Dec 16, 2026.

Demo sign-in is gated server-side by `DEMO_SIGNIN_ENABLED` (web env): `false` disables
the demo picker and every demo auth path for public launch; unset = on in development,
off in production, so local/owner access is never locked out. See `apps/web/.env.example`.

### PWA install

The web app is installable: `public/manifest.webmanifest` + `public/sw.js` (app-shell
offline cache) + a visible **Install app** button on both `/sign-in` and `/register`
(`components/InstallAppButton.tsx`, `beforeinstallprompt` handling). Install it from a
real browser (Chrome/Edge menu → Install, or the button); the prompt cannot be exercised
from a build log.

### Option B — local dev (no Docker)

```bash
# 1. Database package + seed (sqlite for zero-setup)
cd packages/db && pip install -r requirements.txt
DATABASE_URL=sqlite:////tmp/acol.db python3 seed.py   # or --sqlite /tmp/acol.db

# 2. API
cd ../../apps/api && pip install -r requirements.txt
DATABASE_URL=sqlite:////tmp/acol.db SEED_DEMO=false uvicorn main:app --reload --port 8000

# 3. Web (new terminal)
cd ../web && npm install
echo 'NEXT_PUBLIC_API_URL=http://localhost:8000' > .env.local
npm run dev   # http://localhost:3000
```

## Subscriptions — five tiers $5/$10/$20/$50/$70 (Dec 21, 2026; Universe = everything)

| Tier | Price | Access |
|---|---|---|
| Free trial | $0, 7 days | EVERYTHING (same as Universe $70) + 15,000 credits; then the account locks until a subscription is paid |
| Starter | **$5/month** | Partial: Home + AI command center (standard tier, daily task cap), Character Forge (≤5), Avatar Maker (basic), World Maker (1), Story/Image (capped)/Music (capped)/Voice (basic TTS, no cloning)/Comic studios, Learning Companions, Project Library (≤10), Social Network, Account/Settings/Support |
| Creator | **$10/month** | Everything: all Starter features uncapped (fair use) + TV & Movie, Cartoon & Anime, Video, Audiobook, CGI & 3D, Game Maker, AI App Builder, Social Media Maker + publishing, Business Services, Trading Intelligence (research + paper trading), CloudMine, full Avatar Universe (21 characters, rigging/animation), full agent workforce, priority queue |
| Pro | **$20/month** | Creator + Pro design/skill pack, much higher caps, priority, early access, 4,000 credits/mo |
| Studio | **$50/month** | Pro + Studio design/skill pack, team/API/bulk, studio-scale caps, 10,000 credits/mo |
| Universe | **$70/month** | EVERYTHING in the app + website (owner-only internals excluded), highest caps, 15,000 credits/mo |
| Owner | **Free forever** | `smokey420ai@gmail.com` only: everything unlocked, no payment method required |

Enforcement is driven by `GET /subscriptions/entitlements` (`lib/api.ts`, `components/TierGate.tsx`);
$10-only features show an upgrade prompt to $5 users. The pricing page is `/pricing` and
subscription management is `/subscription` (checkout via the stub endpoint, clearly labeled
"demo checkout — no real charge"; cancel; billing portal link). The old $19/mo "Creator Pro"
+ 14-day trial has been removed everywhere.

## Environment variables

See `.env.example` (copy to `.env`; never commit real secrets).
Key vars: `DATABASE_URL`, `REDIS_URL`, `SECRET_KEY`, `ENV` (`dev` enables
dev-only helpers like the `X-User-Role` header — hard-disabled in `prod`),
`SEED_DEMO`, `OWNER_EMAIL` (pinned to `smokey420ai@gmail.com`), plus empty-by-default placeholders for
`STRIPE_*` (Stripe only — PayPal removed Dec 16, 2026), optional `SMTP_*` for password-reset email, and `NEXT_PUBLIC_API_URL`.

## Project structure

```
ai-creator-of-life-app/
├── apps/
│   ├── web/                 # Next.js 14 App Router + TS + Tailwind
│   │   ├── app/             # (public) / /features /pricing /faq /contact /legal/*
│   │   │                    # (auth) /sign-in /register /login→/sign-in /signup→/register /forgot-password
│   │   │                    # (user) /home /create /projects /assistant (AI Command Center) /agents
│   │   │                    #        /characters /avatar /companions /worlds /stories /tv /cartoons
│   │   │                    #        /images /videos /music /voice /audiobooks /comics /cgi /games
│   │   │                    #        /learning /app-builder /studios /social /social-maker /discover
│   │   │                    #        /messages /notifications /profile /subscription (/billing→/subscription)
│   │   │                    #        /business /trading /cloudmine /mining /marketplace /pool
│   │   │                    #        /rig-builder /wallet /settings /support
│   │   │                    # (owner) /owner /command-center /revenue /earnings /withdrawals
│   │   │                    #         /analytics /users /subscriptions /payments /marketing
│   │   │                    #         /moderation /agents /approvals /studio3d /flags /settings
│   ├── components/      # Sidebar (§54 nav), TopBar, Card, SvgChart, ChatUI, DataTable,
│   │                    # TierGate, UpgradePrompt, InstallAppButton, ServiceWorkerRegister,
│   │                    # SubscriptionManager, StudioJobRunner, FeaturePage, LiveDataPanel, DemoBanner…
│   ├── lib/             # api.ts (REST client + subscriptions/entitlements/owner/gateway/evals/cost),
│   │                    # tiers.ts (canonical $5/$10 split), backend.ts (graceful-degradation fetch),
│   │                    # ownerApi.ts (server-side owner fetch), mock.ts (demo data), auth.ts
│   ├── public/          # manifest.webmanifest, sw.js, icons/, favicon.svg (PWA)
│   └── middleware.ts    # acol_role cookie guard; /owner/* requires owner; PWA files public
│   └── api/                 # FastAPI
│       ├── main.py          # app factory, CORS, lifespan (init_db + optional seed)
│       ├── core/            # config, security (mock tokens, require_owner), deps, ids
│       ├── schemas/         # pydantic models per domain
│       ├── routers/         # auth, users, feed, assistant, studios, marketplace,
│       │                    # billing, owner (revenue, withdrawals, analytics, users,
│       │                    # moderation, agents, tasks, approvals, flags, settings)
│       └── ws.py            # /ws/assistant, /ws/notifications
├── packages/
│   └── db/                  # SQLAlchemy 2.0 models (29 tables, UUID PKs)
│       ├── db_models/       # core, social, ai, content, commerce, ops
│       ├── alembic/         # env.py + versions/0001_initial.py
│       └── seed.py          # idempotent demo seed (sqlite or postgres)
├── docker-compose.yml       # postgres:16 · redis:7 · api · web
├── apps/api/Dockerfile
├── apps/web/Dockerfile
└── .env.example
```

## What is stubbed (and how to plug in the real thing)

| Area | Current behavior | To go real |
|---|---|---|
| Own email+password auth | Real accounts: `POST /auth/register` / `/auth/login` (scrypt-hashed passwords), 7-day trial, gated demo picker for local dev. Google sign-in removed Dec 16, 2026. | Optional `SMTP_*` settings enable password-reset email; without them the reset page says so honestly |
| Stripe / subscriptions | Plans, checkout, cancel, portal & entitlements are coded against `GET/POST /subscriptions/*` in `lib/api.ts`; checkout creates a stub session and is labeled "demo checkout — no real charge". No real charge is ever made. | Set `STRIPE_*` keys; implement the `/subscriptions/*` endpoints against `stripe.checkout.Session.create` + webhook handler; entitlements then verify for real |
| Stripe payouts | Stripe only: daily settlement into the Stripe business account, business debit card ending 8365 spends from it; debit-card withdrawals execute as Stripe Instant Payouts on per-withdrawal owner approval | Nothing — no other payout provider exists |
| AI / model gateway | Assistant replies are canned; studio jobs simulate progress 0→100. Gateway/evals/cost are coded against `GET /gateway/*`, `/evals/*`, `/cost/*` and show "not connected yet" until the backend implements them | Point `routers/assistant.py` / `routers/studios.py` at your model provider; implement the gateway stub (routing table, cost ledger, budgets) per Part XIV; keep the approval gate for external/destructive actions |
| Voice pipeline | Voice-mode UI is a visual stub; voice cloning is consent-gated and not available on Starter | Wire STT/TTS + streaming audio over `/ws/assistant` |
| Project Library / most §54 pages | `/create`, `/projects` and the studio/department pages exist as real routes with the real layout; where no backend endpoint exists they say "not connected yet" / "planned" instead of showing fake data | Implement the projects/assets endpoints (§56.2) and the per-domain endpoints; pages are already wired to call them |
| Owner dashboard | All 11 existing owner pages try the real `GET /owner/*` endpoints first (server-side) and render live records when the backend answers; otherwise they render demo data under a "Demo data — not connected yet" banner. New owner pages: `/owner/command-center`, `/owner/subscriptions`, `/owner/payments`, `/owner/earnings`, `/owner/marketing` | Start the backend (`NEXT_PUBLIC_API_URL=http://localhost:8000`); owner endpoints need the owner session — unauthenticated fetches fall back to demo, honestly |

## What the user must supply to go live

- **Real Stripe keys** (`STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`) for payments — until then checkout is a labeled demo stub and no money moves.
- **Optional SMTP settings** (`SMTP_HOST`/`SMTP_FROM`/…) so password-reset email can be sent — until then the reset page honestly says email delivery needs setup. No third-party sign-in credentials are needed: accounts are email+password.
- **A running backend** (`NEXT_PUBLIC_API_URL`, e.g. `http://localhost:8000`) for live subscriptions, entitlements, owner data, gateway, evals and cost — without it every one of those surfaces degrades to a labeled demo/not-connected state, by design.

## Roadmap → blueprint launch decisions

- ✅ One app, one login, role-based `user`/`owner` (middleware + `require_owner`)
- ✅ Five-tier subscriptions $5/$10/$20/$50/$70 (Universe = everything) after a 7-day free trial with EVERYTHING (same as Universe, 15,000 credits, then locked until paid); seven credit packs; owner free forever unlimited (`GET /subscriptions/entitlements` drives `TierGate` in the UI; pricing at `/pricing`, management at `/subscription`)
- ✅ PWA installable: manifest + service worker + Install button on both auth pages
- ✅ Full §54 navigation (all 34 items as routes) + 5 new owner modules (command center, subscriptions, payments, earnings, marketing); owner pages read live `GET /owner/*` when the backend answers, demo-labeled otherwise
- ✅ Agent workforce as **named role-configured agents** (`Agent.role_key`), not 2,000 systems
- ✅ Self-evolving deploys → **approval-gated** (`/owner/approvals`)
- ✅ Withdrawals: Stripe-only (business account daily settlement + business debit card Instant Payouts), per-withdrawal owner approval
- ✅ Marketplace: **owner-published assets only** (user selling = later phase)
- 🚧 Deferred placeholders: 3D studio (`/owner/studio3d`), TV app (feature flag `tv_app` off), video studio (Phase 3 tab), autonomous tax filing (ledger + reminders posture)

## Verification performed

> Historical log. Google sign-in, PayPal, and the 3-day trial mentioned
> below were superseded Dec 16, 2026 (own email+password auth, Stripe
> only, 7-day trial) — see `docs/OWN-AUTH-STRIPE-ONLY-DELTA.md`.

- `packages/db`: Alembic `upgrade head`/`downgrade base` on sqlite (29 tables),
  `seed.py --sqlite` → 101 rows, idempotent re-run, `compileall` clean
- `apps/api`: `pip install -r requirements.txt` OK; TestClient smoke test 17/17
  (auth both roles, feed CRUD, chat JSON+SSE, studio job → done, billing trial,
  mock checkout → order + ledger, owner guards 401/403, owner mutations, both WS)
- `apps/web` (Dec 7, 2026 — two-tier + PWA + §54 nav + owner wiring):
  `npm install`, `tsc --noEmit` zero errors, `next build` clean (no warnings),
  **70 page routes + 10 API routes = 80 routes** (81 manifest entries incl. `_not-found`;
  was 31 pages + 7 API = 38). Runtime smoke on `next start` (port 3106):
  `/manifest.webmanifest` 200 (`application/manifest+json`), `/sw.js` 200,
  `/icons/icon-512.png` 200; built HTML of `/sign-in` and `/register` both contain
  "Install app", the Google button and the "Demo sign-in (mock)" picker;
  `/login` → `/sign-in` and `/signup` → `/register` (200 after follow);
  `/billing` → `/subscription` (307); demo email auth (`POST /api/auth/email`,
  nova@example.com) returns `{"ok":true,"redirect":"/home"}` and the authed
  `/subscription`, `/create`, `/projects`, `/images` pages render;
  owner demo sign-in lands on `/owner` with the "Demo data — not connected yet"
  banner (backend not running, so all owner pages fall back to labeled demo data);
  `/owner/command-center` shows "Not connected yet" for `/gateway/health`,
  `/cost/usage`, `/evals/runs`. The full install prompt can only be exercised in a
  real browser — the build verifies the manifest, service worker and button are
  present, not the prompt itself. The backend contract endpoints
  (`/subscriptions/*`, `/gateway/*`, `/evals/*`, `/cost/*`,
  `/auth/google/authorize`) were not present to test against at build time
  (backend subagent building in parallel; API not running) — the web degrades
  gracefully to labeled demo/not-connected states for every one of them.
