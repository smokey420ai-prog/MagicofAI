# Upgrade Cycle 2 — Dec 20, 2026 (push only, rides 4:05 AM batch)

James: keep updating/upgrading everything; hunt any remaining
demo/mock/stub surfaces, wiring audit end-to-end, Nova ideas +
Approval Buttons, tests, push main only — NO deploy burned (Vercel
free daily limit; batched deploy retry cron 4:05 AM EST Dec 20 with
show-user-first approval). Free/cloud only, no refunds, Studio =
everything, owner-only workforce/brain. Nothing in this cycle is
live yet — it rides the batch deploy with Cycle 1 + epic.

## 🚫 Demos found & removed (the mock layer is gone)

- **`lib/mock.ts` retired entirely** (488 lines of fake accounts,
  posts, finance, analytics, agents, task queue, moderation, flags,
  platform settings, canned `lyraReply` Gody brain). Now a tombstone
  `export {}`; **zero imports remain** anywhere in app/components/lib
  (test-enforced). Avatar gradient helper moved to `lib/avatar.ts`.
- **Dead mock owner dashboards deleted:** `MockOverview`,
  `MockRevenue`, `MockAnalytics` (invented balance/MRR/churn/charts)
  were unrendered but still shipped in source — removed from
  `/owner`, `/owner/revenue`, `/owner/analytics` (real
  `LiveDataPanel` / honest `BackendUnavailable` unchanged).
- **Orphaned mock-seeded owner clients replaced with real wired
  screens** (pages were read-only generic lists; the mock clients
  with invented data + local-only toggles were dead files):
  - **Moderation** (`/owner/moderation`): real `GET /owner/moderation`
    queue; Keep = PATCH dismissed, Remove = PATCH resolved +
    `action:"remove"` (backend hides post/deletes comment,
    audit-logged). Honest empty/down states.
  - **Feature Flags** (`/owner/flags`): real `GET /owner/flags`;
    toggle PATCHes `/owner/flags/{key}`, switch only moves on
    confirmed save.
  - **Agent Ops** (`/owner/agents`): real `GET /owner/agents` +
    `GET /owner/tasks`; pause/resume PATCHes status+is_active
    (workforce semantics); links to full `/owner/workforce`.
  - **Platform Settings** (`/owner/settings`): real
    `GET /owner/settings` rows, edit existing keys via
    `PUT /owner/settings/{key}` (new `godPut` helper). The disabled
    "Save settings (demo — not saved)" button and invented
    brand/price/trial inputs are gone — pricing/trial stay in
    Stripe/plans, never edited here. (The endpoint already existed;
    Cycle 1's "owner settings save endpoint" approval seed was
    therefore obsolete and removed from the seed queue before it
    ever queued live.)
- **Mock Gody brain retired:** `/api/assistant/chat` and
  `lib/api.ts chatAssistant` no longer fall back to canned
  `lyraReply` demo replies — backend failure now returns an honest
  **502 unavailable** reply ("no reply was generated").
- **3D Studio placeholder retired:** `/owner/studio3d` "Later phase"
  + Planned cards replaced with a real hub linking shipped surfaces
  (3D companions, Avatar Studio, Character Maker, 2D companions,
  Studios, Workforce); rigging/mocap stated honestly unavailable
  (no free cloud provider).
- **Layouts:** user/owner shells no longer fall back to mock
  `accounts` for name/email/initials — session is the only truth.
- Remaining honest surfaces (not demos): dev-only demo sign-in
  (prod-disabled server-side, 404), stub-labelled provider results
  when no key is configured, marketplace seller accounts "later
  phase" copy, CloudMine "live mining not connected", voice-clone
  delete disabled (approval-queued Cycle 1).

## 🔌 Wiring audit

- Internal links: 111 routes, **0 dead literal/nav hrefs**.
- Proxy contract: `node scripts/check-proxy-contract.mjs` —
  **345 frontend backend paths, 0 failures** (includes the 4 new
  owner screens; owner-only prefixes stay owner-only).
- Owner settings/flag writes now **audit-logged** server-side
  (`settings.updated` key-only, never the value; `flag.enabled/
  disabled`), matching moderation's existing audit.

## 💡 Nova — 3 new ranked ideas (Approval Buttons)

Seeded in `core/idea_agent.py::_SEED_IDEAS` (ranked by
impact/effort/risk; queued as ApprovalItems on Nova runs, approve
queues a Builder task, reject discards + learns):
1. **Gody Morning Briefing** — opt-in daily galaxy briefing
   (low effort / high impact / low risk).
2. **Galaxy Radio** — stations from Music Studio tracks + Jamendo
   (medium/high/medium; Jamendo commercial gate applies).
3. **Creator Storefronts** — public seller pages (high/high/**high
   risk**, payments-adjacent — approval-gated, never auto-built).

## ✅ Approval queue (higher-risk, never auto-applied)

`APPROVAL_SEED_QUEUE` refreshed (deduped by title; enqueued once by
the bug sweep after batch deploy): removed obsolete owner-settings
item; added **Creator storefronts + seller payouts** (high) and
**Auto-moderation hide threshold policy** (medium). Cycle 1 items
remain: account-wide preferences API, Gody expression pack
(license first), voice-clone delete endpoint, Jamendo licensing +
social linking.

## Verification

- New `tests/test_upgrade_cycle2.py`: **7 passed** (mock retired,
  owner screens wired, honest Gody 502, studio3d hub, Nova ideas,
  approval queue, audit logging).
- Cycle 1 + wiring: **16 passed**; workforce: **10 passed**
  (separate runs, as before).
- Web `tsc --noEmit` clean (caught + fixed one unknown-typed JSX).
- Production `next build` clean in scratch copy (dev `.next`
  untouched); proxy contract 345/0.
- Live current (pre-batch): API `/health` ok/prod; plans endpoint
  $5 Starter etc. with 7-day trial; home 200, pricing 200.
  **Cycle 2 is NOT live yet** — pending the 4:05 AM batch deploy.

## Deploy

Push only, rides the 4:05 AM EST Dec 20 batch. After deploy verify:
owner moderation/flags/agents/settings show real rows and saves
persist, assistant failure path is honest 502, `/owner/studio3d`
hub links work, approval seeds appear after a bug sweep, Nova run
queues the 3 new ideas.
