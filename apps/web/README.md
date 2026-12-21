# Magic of AI — Web App

> **Current state (Dec 19, 2026):** Magic of AI is LIVE (web + API on
> Vercel, Neon Postgres). Own email+password auth (no Google sign-in),
> Stripe-only payments, five tiers $5/$10/$20/$50/$70 (Universe = everything
> included), 7-day free trial (everything, same as Universe, 15,000
> credits, then the account locks until a subscription is paid), all sales final — no refunds,
> charge-on-success only. 153 AI makers, 3D companions, TV/movie
> makers, crypto agents (paper only). Free/cloud providers only.
> Sections below that describe mocks/stubs/two tiers are historical.

Next.js 14 (App Router) + TypeScript + Tailwind CSS implementation of the
**Magic of AI** unified platform: one codebase, two role-based experiences
(User App + Owner Control Center). Mirrors the validated clickable prototype in
`~/workspace/ai-creator-of-life/`.

## Run it

```bash
cd apps/web
npm install
npm run dev        # http://localhost:3000
```

Copy `.env.example` to `.env` and set `NEXT_PUBLIC_API_URL` to point at a real
backend. When unset (or unreachable), the app falls back to its built-in mock
API routes and local mock implementations — the full demo works with no backend.

## Demo accounts (local dev picker only; real accounts register by email+password)

sets the `acol_role` cookie), or pick a demo account:

| Account | Email | Role | Lands on |
|---|---|---|---|
| Nova Reyes | `nova@example.com` | user | `/home` |
| James Fannin | `smokey420ai@gmail.com` | owner | `/owner` |

Owners get a **User / Owner role switcher** in the top bar to flip experiences.

## Routes

- **Public:** `/` `/features` `/pricing` `/faq` `/contact` `/legal/privacy` `/legal/terms`
- **Auth:** `/sign-in` `/register` `/forgot-password`
- **User App:** `/home` `/discover` `/assistant` (Gody chat, WS `/ws/assistant` with HTTP fallback)
  `/studios` `/marketplace` `/messages` `/notifications` `/profile` `/billing` `/settings`
- **Owner Control Center:** `/owner` `/owner/revenue` `/owner/withdrawals` `/owner/analytics`
  `/owner/users` `/owner/moderation` `/owner/agents` `/owner/approvals`
  `/owner/studio3d` (deferred placeholder) `/owner/flags` `/owner/settings`

Guards live in `middleware.ts`: unauthenticated users are sent to `/sign-in`;
`/owner/*` requires `acol_role=owner`.

## API surface (mocked in `app/api/`)

- `POST /api/auth/email` → own email+password register/sign-in (Google sign-in removed)
- `POST /api/auth/view` → role-switcher view cookie · `GET /api/auth/logout`
- `POST /api/assistant/chat` → Gody brain via backend (conversation_id threaded; mock fallback only when backend unreachable)
- `POST /api/studios/jobs` + `GET /api/studios/jobs?id=…` → async generation jobs with polling
- `POST /api/marketplace/checkout` → Stripe checkout (inside the app)

Client calls go through `lib/api.ts`, which tries `${NEXT_PUBLIC_API_URL}/api/…`
and gracefully falls back to local mocks when the backend is unreachable.

## Structure

```
app/            routes (route groups: (user), (owner)) + api routes
components/     Sidebar, TopBar, Card, SvgChart, ChatUI, DataTable, EmptyState, Starfield, Public
lib/            mock.ts (mock data), api.ts (client w/ fallback), auth.ts (session cookies)
middleware.ts   acol_role guard
```

Galaxy theme: dark starfield canvas + glassmorphism, defined in `app/globals.css`.
