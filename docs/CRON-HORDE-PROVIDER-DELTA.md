# Brain scheduler live + AI Horde fallback + Pollinations text provider (Dec 19, 2026)

Owner direction: connect everything in order (#1 Brevo email, #2 Neon
key done), then #3 brain scheduler, #4 AI Horde fallback, plus "use
another AI provider".

## #3 Brain scheduler (Vercel Cron)
- New `GET /v1/cron/brain-cycle` (`apps/api/routers/cron.py`),
  CRON_SECRET-protected (Bearer or x-cron-secret, constant-time
  compare; unset secret = refuse all). Vercel Cron sends the Bearer
  header automatically when CRON_SECRET is set on the project.
- `vercel.json` crons: daily 07:00 UTC. HONEST LIMIT: Vercel Hobby
  (free) cron runs at most once/day, so on the free plan each cycle
  effectively runs daily, not every 2 hours. The endpoint enforces
  due intervals (self-update 2h, app-upgrade 24h), so a more frequent
  trigger restores true 2-hour cadence with no code change. No spend.
- Cycles run through existing brain_cycle code: approval rules and
  hard bounds unchanged (no spending/credentials/auth/billing/
  security changes/data deletion/public publishing; auto-apply only
  passing upgrades inside pre-approval window to Mar 7, 2027).
- If owner account not registered yet: honest no-op response.

## #4 AI Horde image fallback
- `core/wallpapers.py`: `_fetch_image` tries Pollinations (40s cap),
  then AI Horde (anonymous key 0000000000 documented by AI Horde, or
  AI_HORDE_API_KEY if set; ~45s budget, NSFW off/censored). Rows are
  labeled with the actual provider + license. Both failing = honest
  502 naming both errors, no row, nothing faked.
- Makers image path and brain Image+Media core use the same fallback.
  Tier gating/caps unchanged.

## Another AI provider: Pollinations text (keyless)
- Cerebras and Mistral free API tiers had ended by Dec 2026 (trial
  credit/payment method required), so the new provider is Pollinations
  text (text.pollinations.ai), truly keyless, live-verified Dec 19.
- `PollinationsTextAdapter` in gateway as low-quality (0.55) FREE
  fallback behind Gemini/OpenRouter/Cloudflare; opt-in via
  POLLINATIONS_TEXT_ENABLED=true (set in production) so tests/fresh
  installs keep deterministic stub behaviour. KeyForge catalog updated.
- Groq/SambaNova remain banned and absent.
