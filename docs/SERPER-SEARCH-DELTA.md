# Serper Google search delta (Dec 19, 2026)

Owner direction: wire Serper search into research with James's free
key (installed as SERPER_API_KEY in Vercel + local .env; value never
recorded here).

- New `apps/api/core/serper_search.py`: `serper_search`
  (POST google.serper.dev/search, X-API-KEY header, organic
  title/link/snippet), 20s timeout inside the Vercel 60s cap,
  credential-gated, results labelled source=serper, failures raise
  honestly (status only, key never echoed).
- `SERPER_API_KEY` setting in `apps/api/core/config.py` + `.env.example`.
- Research order is now Tavily -> Jina -> Serper -> local RAG in both
  the Search + Knowledge core (`brain_search_knowledge.py`, citations
  carry their source) and R&D agents (`rd_agents.py`, research_mode
  tavily -> jina -> serper -> queue_doc; run row records actual
  source). Serper is last among live sources on purpose: its ~2,500
  free signup queries are finite with no monthly renewal, so Tavily's
  monthly credits and Jina's token grant are spent first.
- KeyForge: catalog entry (research, search scope, free-credit terms)
  + live tester (POST google.serper.dev/search, 1 query).
- Honest limits: free queries finite, no card, never billed by this
  build. When they run out, calls fail honestly and research falls
  back to Tavily/Jina/local RAG. No Groq/SambaNova, no spending.
- Live verification Dec 19, 2026: local serper_search returned 3
  labelled results, KeyForge catalog + tester passed (200, 1 organic
  result). Targeted tests only; full smoke suite not run.
- Pushed to smokey420ai-prog/MagicofAI main: 5eca289 (7 files,
  approved, secret-scanned clean). Fresh git deployment
  dpl_6JHoxZthaRhVTYgone614W8rboRv READY at 5eca289; /health ok
  prod; /v1/keyforge/catalog correctly 401 unauthenticated
  (owner-only).
