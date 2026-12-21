# Dec 21, 2026 — Agent Maker + Assistant Maker for users; AI tools tier-gated

Owner direction: "Add agent maker and assistant maker to the users and for
the users" + "Tier-gate AI tools by subscription."

## Agent Maker (users)
- Already existed at `/my-agents` (18 templates, private per user, tier
  caps 3/20/50/200/500). Now credits are explicit: **10 credits to
  create, 5 per chat run** (tier rates apply — higher tiers pay less;
  trial = Universe rate). Owner free/unlimited (0). Charged only on
  success (pre-check first; no-refunds policy unchanged). Chat no longer
  double-charges the gateway leg.

## Assistant Maker (users, new)
- New page `/assistant-maker` + nav (sidebar + bottom nav), 12 templates
  (daily helper, study buddy, writing coach, business/creator assistant,
  fitness, money, travel, home, language, idea partner, calm companion).
- Users build their own assistants (name/personality/skills/instructions),
  chat, pause/resume, edit, delete; private to each user; separate list
  and caps from Agent Maker (3/20/50/200/500 by tier, trial = Universe).
- API: `/v1/my-assistants` templates/list/create/patch/status/delete/
  chat/history, feature flag `assistant_maker` (Starter and up).
- Credits: **10 to create, 2 per chat** (tier rates; owner 0/free).
- Stored as `member_agents` rows with `asst_` template prefix — no schema
  migration; cross-kind/cross-user access 404s.

## AI tools tier-gated by subscription
- Every free AI tool now has a minimum tier: Starter (language,
  knowledge, utilities, calendar, maps, data — 26 tools), Creator
  (research, media, design, music, voice — 23), Pro (code, documents,
  vision, health + all key-pending — 23), Studio (model, crypto,
  moderation — 2), Universe = everything routed (74). Catalog-only/
  rejected tools are never routed at any tier.
- `GET /tools/free-tools/catalog` returns `min_tier`, `unlocked`,
  `your_tier`; the tools page shows 🔒 + `[tier+]` badges.
- `POST /tools/free-tools/invoke` enforces server-side: 403 naming the
  plan that unlocks it; locked (trial-ended) accounts get the subscribe
  message. Invoke costs 1 credit (search) on success; owner free.
- Trial = Universe (everything for 7 days); owner = everything free
  forever. More money, more tools.

## Verification
- New tests `test_agent_assistant_makers_tier_tools.py`: 3 passed
  (assistant lifecycle/credits/separation, agent credits + owner free +
  separate caps, tier gating Starter vs trial/owner).
- Regression: V11 member agents + AI network smoke, more-tools/cycle4
  suites pass; web `tsc --noEmit` clean.
- Pricing/payouts/no-refunds/owner separation unchanged; no spending.
  16 verified keys still await James's Vercel paste (unchanged).
