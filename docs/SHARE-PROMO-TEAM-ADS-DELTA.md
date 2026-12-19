# Share buttons + personal promoting assistant/agent team + ads (Dec 19, 2026)

James directed: share button on app and website for social pages; a
personal AI assistant that promotes the app/website; personal AI
agents that promote automatically on all social media pages; approval
buttons on his controls for agents/AI assistants; agents also make
ads, video ads and ad posts with the app link and website link; promo
also goes to TikTok and YouTube.

## Share buttons (app + website)

- `apps/web/lib/share.ts` + `components/ShareButton.tsx`: Web Share API
  on mobile, fallback menu — Facebook, X, WhatsApp, Telegram, Reddit,
  LinkedIn, Pinterest, email, copy link.
- Placed: public header + footer, landing hero + CTA, signed-in top
  bar (+ account menu on mobile), user + owner sidebars, Discover
  posts (per-post share). Copy: 150+ Galaxy AI makers, Gody, 7-day
  trial with 10,000 credits, plans from $5/month, cloud only.
- `GET /v1/share/config` (public): title/text/URL + platform share URLs.
- Landing "two plans" copy corrected to four tiers + trial credits.

## Personal promoting assistant + agent team (owner-only)

- **Promo** — James's Personal Promoting Assistant (lead): campaigns,
  angles, approval queue, results. Owner page
  `/owner/marketing/promoting` ("Promo Assistant + Team").
- **Spark** Content Agent (drafts per angle/platform via cloud
  gateway), **Orbit** Scheduler Agent (spreads queue, publishes due
  approved drafts to linked platforms), **Echo** Engagement Agent
  (honest reply drafts only), **Lens** Analytics Agent (real recorded
  numbers only).
- Angles: makers, credits/trial, tiers $5/$10/$20/$50, Galaxy design,
  Gody, cloud/no-device, Buy Credits.
- Autopilot (`/promo/autopilot`, owner-controlled): drafts + queues
  automatically (daily Vercel Cron `GET /v1/cron/promo-team`, 13:00
  UTC, CRON_SECRET-gated; Hobby = once/day). Approval mode is locked
  to "always" — it cannot be switched off.
- Endpoints: `/promo/team`, `/promo/platforms`, `/promo/angles`,
  `/promo/team/run`, `/promo/campaigns/generate`, `/promo/queue`,
  `/promo/queue/{id}/approve|reject`, `/promo/drafts/{id}/schedule`,
  `/promo/ads`. All owner-only (403 member, 401 unauthenticated).

## Approval buttons (owner controls)

- `/owner/approvals` is now "✅ Approval Buttons": the real
  ApprovalQueue (previously the live view was read-only) — every
  agent/assistant item (promo posts, ads, publishing, upgrades,
  money) with what/who/where, big Approve (run only this) / Reject
  (discard) buttons, audit-logged decisions.
- Promo page queue has the same Approve/Reject/Publish buttons per
  draft/ad. `/rd/approvals` now preserves the real item kind
  (`promo_publish`, ad format in payload) for clear labelling.

## Ads (image posts + video ads)

- `POST /promo/ads` + "Make image ad" / "Make video ad" buttons; team
  runs also create one ad per run (alternating format).
- Image ad: real generated image via existing makers image path
  (Pollinations/AI Horde) + ad copy; image failure labelled honestly,
  copy still queues.
- Video ad: script + 5-scene storyboard (visual/voiceover/on-screen
  text); `render_status: storyboard_only` — persistent video
  rendering is a known limit, never claimed rendered.
- Every ad carries the app link and website link, $0 ad spend, no
  paid campaigns, same approval button before any publishing.

## TikTok + YouTube

- Both are first-class channels (autopilot defaults include them).
- Ready-to-upload package per draft/ad: title, caption, description,
  hashtags, app + website links, storyboard.
- Official-API posting only via James's linked accounts (TikTok
  Content Posting API / YouTube Data API OAuth tokens in env/KeyForge;
  catalog entries added for all social platforms). TikTok unaudited
  apps post privately/draft-only until TikTok audits — labelled
  honestly. No rendered video file yet, so uploads are manual from
  the package until rendering exists. No accounts created, no
  passwords, no fake engagement.

## Automatic vs approval-gated vs not linked (honest)

- **Automatic:** drafting, scheduling, queueing, analytics, daily
  autopilot tick, publishing due drafts James already approved to
  linked Telegram/Facebook (real adapters).
- **Approval-gated:** every publish, every ad, every agent action in
  the queue. Unapproved publish = 409.
- **Not linked (today):** all social platforms — drafts are
  ready-to-post/ready-to-upload with one-tap share links and link
  steps. Linking = James authorizes his own accounts via OAuth and
  the token is set in env/KeyForge.

## Verification

- Targeted TestClient suite: share config, owner gating, team,
  autopilot approval locked, team run + queue, 409 before approval,
  approve → ready-to-post (not linked), reject, campaign, cron 401,
  linked Telegram post (mocked), image ad (mocked image), TikTok +
  YouTube video ads + upload packages, approval-buttons queue decide.
  All pass. Full smoke suite not run (targeted only).
- Web `tsc --noEmit` clean.
- Keys untouched; new env settings are additive and empty by default.
- Pushed `f32918f` (23 files, approved, secret-scan clean); fresh git
  deployments API `dpl_8ywD48scBKwnyQ9NxqvsgKHBNg6h`, web
  `dpl_4DUcZbEwoJ6FuiCTuL6AiX6iWrtn`.
- Live: `/health` ok prod; `/v1/share/config` 200 with platforms;
  web 200 with "Share Magic of AI" + four-plans copy in HTML; fresh
  member register 201 → `/promo/team|queue|platforms` 403,
  unauthenticated 401, cron unauthenticated 401.
