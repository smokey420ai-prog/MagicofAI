# Brain learns from everything users + owner do (Dec 20, 2026)

James's directive: "make it where the brain learns from everything
the users do and I do also."

## Privacy tiers (hard rails, `apps/api/core/activity_learning.py`)
- **Never recorded:** prompts, message/content text, creations,
  emails, names, passwords, tokens, API keys, payment data, or any
  free-text user content. Allowlisted preference signals only
  (style/theme/model/tool/format/language/voice/effect/rating/
  liked/feature/kind/genre/mood/aspect/quality/speed/fast),
  scalar, ≤64 chars, secret-pattern scrubbed.
- **Users, default:** anonymous aggregate metadata only (surface,
  action, capability, provider/model, outcome, latency bucket,
  day). No user id, no pseudonym, no preferences.
- **Users, consented** (`consent_records` kind=`brain_learning`,
  scope=`preferences`): salted HMAC pseudonym + scrubbed
  preferences. Revocable.
- **Opt-out** (scope=`opt_out`): nothing recorded at all.
  `DELETE /v1/runtime/learning-data` deletes pseudonymous rows
  and opts out; anonymous aggregate counts remain (no identity).
- **Owner (James):** full activity metadata (`owner_activity`),
  still scrubbed of credentials/content.
- **Isolation:** rows live in the experience bank under the owner
  account (brain internals owner-only); export/delete only ever
  touch the caller's own pseudonym rows. Account export
  (`/account/export`) includes `brain_learning`.

## Wiring
- Brain runtime: every capability/search/tool/nonai/parallel run.
- Gody chat (`routers/assistant.py`): provider/model/fast metadata.
- Makers: central image (`generate_image`) + text
  (`_text_creation`) paths — kind/style/aspect preferences.
- Endpoints: `GET/POST /v1/runtime/learning-consent`,
  `POST /v1/runtime/feedback`, `GET /v1/runtime/learning-export`,
  `DELETE /v1/runtime/learning-data`,
  `GET /v1/runtime/learning-summary` (owner-only aggregate).

## Verified
`test_activity_learning.py` (5) + runtime/learning/parallel
suites: **19 passed**. Live API health ok/prod (pre-deploy build).

## Honest live status
Code in repo working tree for tonight's snapshot-sync push (no
local .git in this VM). Endpoints/wiring go live with the
Dec 21 ~5:29 AM EST API deploy batch. No migration needed
(reuses `consent_records` + `experience_bank`).
