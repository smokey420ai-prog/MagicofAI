# v21 — Provider health + Oracle lane-status polish (Dec 23, 2026)

Built while v20 flagship depth push/deploy ran in parallel. **None of the
v20 flagship files were edited** (flagshipDetail, FlagshipDepthPanel, 7
flagship clients, v20 delta). Live SW showed v19 at build start and
`v20-2026-12-23-flagship-depth` before this wave finished, confirming v20
landed; only then were version.ts + sw.js bumped to
`v21-2026-12-23-provider-health`, so the phone force-update marker never
went backwards or skipped.

## What shipped locally

1. `apps/web/lib/providerHealth.ts` — typed lane catalog (search / image /
   video / chat / voice) with five honest statuses:
   - `live` — verified serving on a free lane
   - `keyless-degraded` — works keyless, limits labelled (Pollinations
     1/45s + logo, AI Horde queue + prompt visibility, keyless search floor,
     stock anonymous limits)
   - `keyed-verify` — Tavily/Jina/Serper: activates only if key is in
     Vercel; UI never claims live, server answer decides
   - `key-pending` — free key verified Dec 20–21, 2026 through secure
     entry, **not live until James pastes into Vercel Production**:
     TinyFish, Exa, Linkup, Brave (prepay $0, auto-reload off), You.com,
     Diffbot, Cerebras, SiliconFlow, Z.ai, Agnes, Gonka, Requesty,
     AIHubMix, Speechmatics, Soniox
   - `license-hold` — ElevenLabs Gody voice option 1: free tier has no
     commercial licence; held from paid app until James chooses Starter
     ($6/month) or a free commercial alternative; nothing purchased
   - Every lane: plain-language limits, fallback chain, credit rule
     (shown first, success-only, owner free), env var **name only**.
   - Helpers: `summarizeLanes()`, `keyPendingChecklist()` (exact secure
     paste list; values never travel through chat or UI).
2. `apps/web/components/ProviderHealthPanel.tsx` — accessible panel:
   icon+text status (never color-only), aria-pressed kind filters with
   44px touch targets, polite live-region summary, list semantics,
   focus-visible rings, zero animation (reduced-motion safe), loading
   baseline text, empty-filter state, collapsed owner key-paste checklist
   with Vercel env link + Oracle Lantern link.
   - Server overlays: `aiSearchModes()` (modes, serving lanes, degraded
     flag) and `GET v1/media/providers` (listed/live counts). A degraded
     or unreachable server answer is stated plainly; catalog labels never
     override it. Failure = nothing charged, stated in copy.
3. `apps/web/app/(user)/search/page.tsx` — panel wired at page bottom
   (non-v20 file). Also reachable contextually from Oracle Lantern via
   the panel's own link back; SearchPlanetClient itself is a v20 file
   and was not touched this wave.

## Rules preserved

Exact 200,153 base + James-published dynamic (untouched), credits shown
first/success-only, James only free/unlimited, allowances + lapse lockout,
no refunds, marketplace 10% app/website + one-of-one, Sovereign-only
finance/users/revenue/withdrawals + passkey, main creation James-only,
home galaxy 15/3/2 invite-only, block invisibility, CPU-first/free/cloud/
no spending, original IP, honest generated/ghost/bot/provider labels.
No Groq/SambaNova/NVIDIA/Pexels/Freesound/DeepL lane added. No keys in
chat, no env values in client code.

## Feasibility verdicts (unchanged, honest)

- Royale human lobby + party voice: still queued — no free/safe transport
  proven this wave; bots/ghost remain labelled, stranger voice off.
- FFmpeg.wasm / ONNX WASM: not bundled — size/licence/performance not yet
  proven; CPU Canvas/WebM Starframe path remains the labelled renderer.
- Audit flag for a later wave: `apps/web/lib/brain.ts` copy mentions
  "FFmpeg video assembly" and "Freesound" (a provider James skipped).
  Verify whether server-side FFmpeg truly runs and scrub skipped-provider
  naming from user-facing copy; not edited here to keep this wave's file
  set minimal and non-overlapping.

## Approval needed

After v20 deploy is verified live and its files are clean: approve
**GitHub push and deploy v21** with exact file set —
`apps/web/lib/providerHealth.ts`,
`apps/web/components/ProviderHealthPanel.tsx`,
`apps/web/app/(user)/search/page.tsx`,
`docs/DEC23-PROVIDER-HEALTH-V21-DELTA.md`,
plus `apps/web/lib/version.ts` + `apps/web/public/sw.js` (already bumped
locally to the v21 marker after v20 went live). Then verify Vercel READY, /update + SW v21,
counts exact, /search panel renders signed-in, pricing/legal, docs 404,
Sovereign denials.

## James steps (unchanged queue)

Paste 16 verified provider keys + R2/B2 into Vercel Production (checklist
now in-app on /search; Brave prepay $0), Stripe Connect activation,
HQ sync after live proof + review, Gody voice licence decision.
Use AI Google Play cancellation still waits on the other account email —
untouched by this wave.
