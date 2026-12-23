# Dec 22, 2026 — Daily Agent Workforce upgrade cycle (9:50 AM EST)

## Audit (verified this run)
- Live web 200: `/`, `/pricing`, `/features`, `/faq`, `/contact`,
  `/sign-in`, `/register`, `/legal/refunds`, `/legal/privacy`,
  `/legal/terms`, manifest, sw.js, robots, sitemap, og-image.
  Home/pricing show 154 makers, 24 studios, Gody realistic,
  $5/$10/$20/$50/$70, Universe = everything, 7-day trial 15,000
  credits, no-refunds. No Workforce/Groq/PayPal text on public pages.
- Live API `/health` 200 prod; `/subscriptions/plans` exact:
  500/1000/2000/5000/7000 cents, credits 500/1,500/4,000/10,000/
  15,000, trial 15,000 / 7 days.
- Owner routes unauthenticated 401: workforce, approvals,
  brain overview, keyforge registry (owner-only internals hold).
- Provider health (today 08:56 EST): Gemini, Cloudflare, Tavily,
  ElevenLabs healthy; OpenRouter recovered (configured model
  answered 200 after Dec 20 degraded failures).
- Eval suite baseline 38/38; makers in code = 154; brain cores = 65.
- Crypto paper-only disclaimer present; Groq/SambaNova only in
  "dropped, do not re-add" notes, never routed.

## Low-risk fixes applied (pre-approval window, rollback-able)
1. PWA manifest stale count 153 -> 154 AI makers.
2. Blueprint page stale count 56 -> 65 brain cores.
3. README stale count 153 -> 154 AI makers.
4. Eval gate tightened: makers >= 154; new `brain_cores_65` check
   so copy cannot silently drift from code again.
- Tests: eval 39/39; pytest free-models/workforce/blueprint
  21 passed; web `tsc --noEmit` clean.

## Queued for James's approval (hard bounds, never auto)
- 16 verified provider keys still need his Vercel Production paste
  (credentials; checklist in proactivity folder) + R2/B2 step.
- Gody voice commercial license decision (ElevenLabs Starter
  $6/mo vs free alternative) — spending.
- Jamendo licensing reply watch; no paid terms without him.
- Trial-abuse safeguards staged, awaiting explicit approval
  (auth-adjacent).
- Re-rotate Brevo/AI Horde/Gemini replacements, revoke Gmail app
  passwords (credentials, secure entry).
- Sellvia cancellation still waits on his login-link tap.
- API `/docs` + `/openapi.json` are publicly reachable in prod;
  disabling them is a security-code change, so it queues for his
  approval rather than auto-applying.

## Nova — ranked new ideas (Approve/Reject, none built unpicked)
1. New Year maker spotlight on home through Jan 1 (makers already
   live Dec 21): one-tap Goodbye 2026 / Welcome 2027 card.
   Impact high / effort low / risk low.
2. "Wish Upon a Galaxy Star" daily creation streak with Gody
   prompt of the day. Impact high / effort low.
3. Companion memory highlights weekly recap card.
   Impact high / effort medium.
4. One-tap "make it a pack": character + wallpaper + ringtone +
   theme bundle for marketplace. Impact medium / effort medium.
5. Crypto paper-agent leaderboard (simulated only, labeled).
   Impact medium / effort low.

## Ask James
What looks/feels right, and what should change next? Feedback
folds into tomorrow's cycle. Cycling daily until he says it's to
his liking or turns it off.
