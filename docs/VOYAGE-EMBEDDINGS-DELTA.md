# Voyage AI embeddings — delta (Dec 19, 2026)

Owner supplied a free Voyage AI API key (verified live:
`POST api.voyageai.com/v1/embeddings` with `voyage-3-lite`
returned a real 512-dim vector), installed as `VOYAGE_API_KEY`
in Vercel project `magic-of-ai-api` and the local repo `.env`.
The key value is never printed or committed.

## What was wired

- `apps/api/core/voyage.py` — embedding client
  (`api.voyageai.com/v1/embeddings`, Bearer header, never in
  URLs/errors), model `voyage-3-lite` (512 dimensions),
  `input_type` document/query, batching (128/request), and an
  in-process cache so repeat texts/queries do not re-spend the
  tight free-tier rate budget. 401/429 reported honestly.
- `apps/api/core/rag.py` — two vector spaces coexist, never
  mixed in one dot product:
  - New ingests embed with Voyage when configured; the model
    name is recorded on every `memory_embeddings` row.
  - Pre-Voyage `tfidf-hash-v1` rows keep searching in their own
    space; re-ingesting a document upgrades its row to Voyage
    in place (`upgraded: true` in the ingest response).
  - Search computes cosine per space with a same-model query
    vector (Voyage `input_type="query"` / local TF-IDF + corpus
    IDF), fuses per-space cosine ranks with global BM25 via
    Reciprocal Rank Fusion, and merges memory-bank hits. Hits
    carry `embedding_model`.
  - Voyage absent/failing (quota, network, bad key) falls back
    to local TF-IDF, labelled with its own model — ingest and
    search never block on the external API. If the Voyage query
    call fails, Voyage rows still rank by BM25.
- `apps/api/routers/rag.py` — `embedding_model`/`upgraded` in
  ingest responses, `embedding_model` on search hits.
- `core/config.py` `VOYAGE_API_KEY` setting + `.env.example`.
- KeyForge catalog entry (model category, free terms) + live
  tester (one short embedding, dimension checked); Key Detector
  tracks the env var.

## Verification (Dec 19, 2026)

- Local targeted tests with the installed key: Voyage embed
  returned 512 dims; KeyForge catalog/tester passed (200,
  512-dim); three documents ingested via `/rag/ingest` all
  labelled `voyage-3-lite`; a semantic query with almost no
  shared keywords ("Who maintained the coastal signal tower
  that helped vessels navigate at night?") ranked the
  lighthouse document first (score 0.9836 vs 0.48/0.48);
  a directly-inserted TF-IDF-space document was found in the
  same search (mixed spaces); re-ingesting it upgraded it to
  Voyage; unauthenticated search 401; bad-key fallback returns
  local TF-IDF labelled `tfidf-hash-v1`. (Full smoke suite not
  run — targeted only.)
- Rate limit observed live: rapid ingests hit HTTP 429 and
  fell back to TF-IDF honestly (labelled in the response).
- Pushed to `smokey420ai-prog/MagicofAI` main: **49cc29b**
  (8 files, approved, secret-scanned clean). Canonical repo
  mirrored to `magic-of-ai-deploy/api-repo`.
- Fresh git deployment **dpl_HsKqfD9tHu5hR3vJLEeydmxR1YBk** at
  49cc29b; `/health` ok prod.
- Live app-path with a fresh test user: register 201 →
  `/rag/ingest` 201 with `embedding_model: voyage-3-lite` →
  semantic `/rag/search` 200, lighthouse hit labelled
  `voyage-3-lite` (score 0.9836) → unauthenticated 401.

## Honest limits

- Free tier: finite signup token grant (published Dec 2026:
  200M tokens for voyage-3-lite), no card, never billed by
  this build. Accounts without a payment method are limited
  to **3 requests/minute** (verified live Dec 19, 2026) —
  burst ingests/searches beyond that fall back to local
  TF-IDF/BM25 honestly, and those documents stay in the
  TF-IDF space until re-ingested. The in-process cache and
  batching stretch the budget; adding a payment method (even
  without spending) would raise Voyage's rate limits — that
  decision is the owner's, not taken here.
- Existing documents are not bulk re-embedded (that would
  spend rate budget); they upgrade one by one on re-ingest.
- Vectors are stored as JSON in Postgres (no pgvector);
  retrieval is in-process cosine over the user's own corpus,
  same as before.
