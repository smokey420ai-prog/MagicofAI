# Dec 20, 2026 — All cloud storage adapters + n8n AI + SAP intelligence

## Cloud storage: all of them, wired
- Fully wired official-API adapters (`core/storage_adapters.py`): pCloud, Google Drive, OneDrive (Graph), Dropbox, Box, Cloudflare R2 (SigV4), Backblaze B2, Supabase — health/list/upload/download/delete (delete owner-confirm), 5MB/call serverless cap, OAuth refresh-token flows. Activate when James installs keys/tokens in Vercel env; until then honest `not_configured` with missing slots listed.
- TeraBox/Icedrive: manual export/import only (no official public API; no cookies/ToS bypass). MEGA/Filen/Internxt: worker/SDK required, honest `worker_required`.
- Archive routing execute: records stay Neon; media chain R2→B2→Supabase→Drive→OneDrive→Box→pCloud→Dropbox (first configured that succeeds); cold bundles get TeraBox manual manifest. Nothing faked when unconfigured.
- Endpoints: `GET /storage/adapters`, owner health/list/upload/download/delete + `/storage/owner/archive-execute`. Storage Manager UI shows adapter state/missing slots/ops.

## n8n AI intelligence
- Owner status/templates/trigger + HMAC-signed webhooks both ways; 5 inactive importable workflow templates (Gody, promo approval, brain cycles, notifications, storage archive). Consequential events refused direct execution, owner approval required. SSRF guard.
- Honest: free path = James self-hosts n8n Community Edition on a cloud host he controls; n8n Cloud trial-then-paid. Nothing hosted/bought; slots N8N_BASE_URL/API_KEY/WEBHOOK_SECRET in KeyForge. UI `/owner/n8n`.

## SAP intelligence
- Catalog + slots: SAP Joule, BTP AI Core/GenAI Hub, Business AI, Business Accelerator Hub sandbox APIs, Datasphere/HANA vector. Business-core templates (invoice intake, order status, Joule↔Gody bridge, HR learning, procurement watch, document extract); SAP writes approval-gated.
- Honest: enterprise paid, no free production tier; free path only sandbox APIs + BTP trial with James's own SAP account. Nothing signed up/bought. UI `/owner/sap`, `GET /sap/owner/status`.

Pricing/payouts unchanged, no refunds, nothing bought. API rides Dec 21 deploy batch; web deployed separately.

## Free-AI sweep (James: "it's free AI, add all of it")
- 62-entry sweep (`core/free_ai_sweep.py`, UI `/owner/free-ai`, `GET /free-ai/catalog`): 18 LLM APIs with OpenAI-compatible adapter wired (DeepInfra, Novita, Hyperbolic, Nebius, Together, AI21, Featherless, StepFun, MiniMax, Moonshot/Kimi, Atlas, GMI, Parasail, io.net, AkashML, Spheron, Mistral free tier, Upstage), 11 automation (n8n AI nodes, Activepieces, Langflow, Flowise, Dify, Botpress, Make, Zapier, Pipedream, Windmill, IFTTT), 4 SAP free paths (sandbox/BTP trial/Discovery/Joule demo), image/video/music/voice free tiers, search/dev free (GitHub Models, Replicate/fal/Modal/Beam trials...).
- Labels honest: permanent/self-host/sandbox vs trial credits fallback-only; commercial cautions per entry; paid excluded (SAP production, n8n Cloud paid, Groq/SambaNova/NVIDIA/Pexels/Freesound/DeepL by owner direction). 42 new KeyForge slots, orphan-free.
