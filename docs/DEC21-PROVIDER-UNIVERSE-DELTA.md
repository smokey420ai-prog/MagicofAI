# Dec 21, 2026 — Provider Universe (James's big list)

James (Dec 21 ~2:42 AM EST) listed ~72 providers/tools/models to add.
All added as honest catalog in `apps/api/core/provider_universe.py`,
merged into `free_ai_sweep.catalog()` (owner `/owner/free-ai`, total
150 entries), brain learning source `provider_universe_dec21`
(documented-capability briefs, original work only).

Labels: 13 paid_api_slot (Claude, ChatGPT, Perplexity, Adobe Firefly,
Rytr, DeepSeek, Grok, Beautiful.ai, Synthesia, Descript, Reface,
Grammarly Premium, Jasper — slot only, never routed, no top-up),
27 catalog_only_no_api (Meta AI, Copilot, NotebookLM, Cursor, Windsurf,
Otter, Grammarly, QuillBot, CapCut, Bolt, Genie 4, SynthID, Receipt
Maker as in-app equivalent, etc.), 11 unverified_name (Flito, Anyflow
2.0, Pillow Fort, Amazon Ergo, PixEditor, Freemaker AI, DreamBeans,
Free.ai, Simple.ai, AI Free Forever, FliFlik), 4 model_catalog
(Qwen4-35B-A3B, Inkling 2 Mini, Mistral Large 4, MiMo-V2.6),
9 already_cataloged (Zapier, Runway, Leonardo, Recraft, Kling, Pika,
Murf, Suno, Google Playground=Gemini), 1 owner_skipped (DeepL),
7 api_key_pending (DeepAI, Canva AI, Fireflies, Fathom, Whop, Gamma,
ClickUp AI).

Every entry carries a free in-app equivalent surface. `chat()` hard-
refuses paid/catalog/unverified/skipped/model entries with the
equivalent named — cataloging is never claimed as integration.
Key queue: Monday.com, HubSpot, Wrike, GoDaddy, Lovable, Krisp, then
the 7 api_key_pending in James's order. No signups, no spending.
Tests: test_free_ai_sweep 3 passed (stubbed httpx/config in VM).
Live with Dec 21 ~5:29 AM EST API deploy after push; web page copy
updated to 16 verified keys + universe honesty note.
