# Magic of AI — Web App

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

## Demo accounts (mock Google OAuth)

Sign in → **Continue with Google** (calls `GET /api/auth/google` → mock callback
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

- `GET /api/auth/google?account=…` → mock OAuth → `/api/auth/callback` sets cookies
- `POST /api/auth/view` → role-switcher view cookie · `GET /api/auth/logout`
- `POST /api/assistant/chat` → Gody mock brain (keyword routing in `lib/mock.ts`)
- `POST /api/studios/jobs` + `GET /api/studios/jobs?id=…` → async generation jobs with polling
- `POST /api/marketplace/checkout` → mock Stripe checkout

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
