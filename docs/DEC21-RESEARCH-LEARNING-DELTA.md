# Brain research + learning upgrade (Dec 21, 2026)

Scope: research pipeline sources, distillation to memory banks, evals,
learning from providers/tools/activity (privacy-safe), original work
only. No deploy/push in this pass; no secrets touched; pricing,
payouts, no-refunds, owner-only internals unchanged.

## What was wrong before

- Research core used **one** search provider (first configured mode)
  and ingested the **raw findings text verbatim** into the knowledge
  base — copying source expression, no citations per claim, no
  license labels, no confidence.
- `learn_anything(web)` was Tavily-only and banked provider summaries
  verbatim.
- Bank writes (`record_experience`, learn notes) had **no
  secret/PII gate**; activity metadata fields (surface/action/
  provider/model/detail) were free-text and could carry content.
- Activity aggregates showed consented preference values seen once —
  a small-cell re-identification risk.
- Evals never checked research/learning/privacy behaviour.

## What shipped (code)

- **`apps/api/core/research_distill.py`** (new, pure + DB layers):
  - Source normalisation: canonical URL (tracking params stripped),
    domain, license label (CC BY-SA Wikipedia/MDN, arXiv, per-repo,
    gov public-domain, else "unknown — facts only, paraphrase"),
    authority/freshness/relevance quality scores.
  - Dedupe: exact canonical-URL + near-duplicate (title/text-shingle
    Jaccard), keeping best copy, merging `seen_via` corroboration.
  - Distillation: cited claims (≤25-word attributed excerpts, ≤2 per
    domain, boilerplate filtered), original template synthesis
    (coverage/corroboration/conflicts/gaps), numeric-conflict
    detection (conflicting values survive dedupe), confidence 0–100
    with label, verbatim-overlap originality gate (longest copied
    run ≤12 words, 8-gram overlap ≤0.35).
  - Safety gates: secret/PII scrubber (Stripe/OpenAI-style/GitHub/
    AWS/Slack/Google keys, JWT, bearer, `key=value`, email, card,
    PEM), outcome sanitizer (secret-named keys dropped at any
    depth), metadata `safe_token`, embedded-instruction quarantine
    (retrieved content is data, never instructions).
  - `distill_to_banks`: knowledge bank (supersede-chained,
    content-hash dedupe = no-op on identical sources) + skills-bank
    prompt + experience lesson + learning event + RAG document of
    the **distilled** text; full provenance (sources, licenses,
    confidence, originality). Refuses to bank on originality-gate
    failure or zero cited claims.
  - `learn_from_tool_outcome`: provider/tool learning, metadata
    only, sanitised error *kind* (never raw error text).
  - `activity_patterns`: k-anonymity small-cell suppression
    (default ≥5) for non-owner signals/cells, Wilson-lower-bound
    provider success rates, prefer/flag recommendations. Owner
    signals shown in full (they are the owner's own).
  - `eval_research_learning`: 14 deterministic golden checks
    (+2 bank-integrity checks with DB: secret scan, provenance
    completeness).
- **`core/brain_research.py`**: multi-source collection (Tavily,
  Jina, Serper, verified chain TinyFish/Exa/Linkup/Brave/You.com —
  capped at 3 keyed providers to protect free quotas; keyless
  Wikipedia/DuckDuckGo fallback; codebase RAG), one lane failing
  never sinks the brief, `run()` distills to banks instead of raw
  ingest.
- **`core/brain_learning.py`**: `learn_anything(web)` uses the
  multi-source distillation pipeline (queue/doc fallback kept);
  `record_experience` and learn notes pass the scrubber/sanitizer.
- **`core/activity_learning.py`**: metadata tokens sanitised, owner
  detail scrubbed, `aggregate_summary` suppresses consented
  preference values <5 events (owner signals unchanged).
- **`core/eval_suite.py`**: research/learning golden checks run in
  every brain cycle eval gate.
- **`routers/brain_learning.py`** (owner-only, verified 401
  unauthenticated): `POST /v1/brain/learning/research`,
  `GET /v1/brain/learning/activity-patterns`,
  `POST /v1/brain/learning/eval-research-learning`.

## Rules kept

Original synthesis + short attributed excerpts only; no proprietary
code, no model weights, no credentials in banks; licenses recorded
per source; activity learning stays metadata-only with consent
tiers (owner full / consented pseudonymous / aggregate anonymous /
opt-out records nothing) plus k-anonymity on top.

## Tests

`apps/api/tests/test_research_distill.py` — 12 tests: golden evals,
all-banks write + provenance, dedupe/supersede, injection
quarantine, secrets never reach banks, tool-outcome metadata,
activity-pattern k-anonymity + recommendations, metadata-field
content blocking, aggregate suppression, multi-source brief
dedupe/rank/failure honesty, learn-anything pipeline, eval-suite
wiring. Plus existing activity/brain-learning/eval/runtime suites
re-run green (41 tests total across the runs in this pass).

## Honest limits

- Distillation is extractive-claims + template synthesis (no LLM
  paraphrase call): claims are short attributed excerpts, labelled
  as such — not presented as the brain's own findings.
- License labels are domain-level heuristics; per-page/per-repo
  terms still govern, and unknown = facts-only.
- Confidence is a heuristic score (source count/authority/
  freshness/corroboration/coverage), not a truth probability.
- Live multi-provider research depends on which verified keys are
  pasted into Vercel; keyless lane works regardless. Not deployed
  in this pass.
