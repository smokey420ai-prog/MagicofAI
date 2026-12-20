# Dec 20, 2026 — TeraBox/cloud storage + local AI catalog

## Cloud storage (honest)
- TeraBox: 1TB advertised free consumer, NO official public developer API found. Unofficial cookie/reverse-engineered clients NOT used (no credential scraping/ToS bypass). Manual export/import cold archive only; does not count as live app/database capacity.
- Not every app gives a free terabyte: MEGA 20GB (official SDK/MEGAcmd worker), Google Drive 15GB (OAuth API), Filen 10GB (SDK/rclone/local gateway), Icedrive 10GB (manual; WebDAV off new users), Box 10GB (OAuth), pCloud 2GB base/up to 10GB (official OAuth API), OneDrive 5GB (Graph), Dropbox 2GB (OAuth), Internxt 1GB (CLI/rclone limited), R2 10GB + B2 10GB + Supabase 1GB (real APIs, count toward capacity).
- Storage Manager `/owner/storage`: connector catalog, API status, KeyForge/Vercel env slots, archive planner (records→Neon, media→R2/B2, cold/export→manual TeraBox copy). Endpoint `GET /storage/connectors`.
- KeyForge orphan fixed: storage_tiers now in catalog; orphan_count=0 (158 providers/248 env vars after local-AI slots).

## Local AI servers (catalog only)
Ollama, LM Studio, vLLM, llama.cpp, GPT4All, Jan, LocalAI, text-generation-webui: catalog + connector slots in owner MCP page (`GET /mcp/owner/local-ai`), NEVER routed (cloud-only/no hardware), labeled requires James hardware + policy change; cloud equivalents routed instead.

Pricing/payouts unchanged, no refunds, nothing bought. API rides Dec 21 batch; web deploy separate.
