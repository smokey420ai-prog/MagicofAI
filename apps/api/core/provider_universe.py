"""Provider universe — Dec 21, 2026. James's big list (Claude, ChatGPT,
Perplexity, Canva, Runway, Suno, Cursor, DeepSeek, Grok, Leonardo, Gamma,
Synthesia, Kling, Krisp, Jasper, plus named tools/models) cataloged
honestly in Magic of AI.

HONESTY RULES (never break):
- Cataloging is NOT integration. An entry is integrated only when a real
  adapter + James-installed key + live test exist elsewhere (free_ai_sweep
  wired rows, free_lanes, free_providers). Everything here is a slot,
  a catalog card, or a free equivalent already in the app.
- paid_api_slot: real API exists but costs money / needs balance. Slot
  only, NEVER routed, never top up without James approving spending.
- catalog_only_no_api: consumer app with no public API we can call.
  The app offers the free equivalent surface instead; no fake connect.
- api_key_pending: plausible free/trial API; queued for James's one-at-a-
  time secure-entry session, verify free terms at signup, key in Vercel
  env by James (never chat), paste later.
- unverified_name: name exactly as James gave it Dec 21, 2026; no public
  API verified in this pass. Catalog only until identified.
- owner_skipped: James previously said use something different (DeepL).
  Kept for completeness, never re-offered.
- model_catalog: a model, not a provider; routed only via an already
  wired free lane that actually serves it, else catalog only.
No signups, no spending, no scraping. Verify terms at signup."""
from __future__ import annotations

# status -> what the brain/app may do with it
STATUS_RULES = {
    "paid_api_slot": "slot only, never routed, do not paste/top up without James approving spending",
    "catalog_only_no_api": "no public API to call; use the free equivalent in-app, never claim connected",
    "api_key_pending": "queued key candidate; verify free terms at signup, secure-entry pre-check, James pastes into Vercel later",
    "unverified_name": "name as given Dec 21 2026, API unverified; catalog only until identified",
    "owner_skipped": "James said use something different; do not re-offer",
    "model_catalog": "model only; served only if a wired free lane actually offers it",
    "already_cataloged": "already in free_ai_sweep with its verified/honest label; see that row",
}

# Free equivalent surface already in Magic of AI, by category.
EQUIVALENTS = {
    "llm_chat": "Gody chat + brain runtime over wired free lanes (Gemini/OpenRouter/SiliconFlow/Z.ai/Gonka/Requesty/Cerebras/AIHubMix)",
    "search_answer": "Brain research/search fan-out (TinyFish/Exa/Linkup/Brave/You.com/Tavily/Jina/Serper)",
    "writing": "Writing makers + Gody rewrite/grammar/paraphrase skills in-app",
    "image": "Image makers (Pollinations/AI Horde/HF/Unsplash/Pixabay slot) + avatar/character makers",
    "video": "Video studio + storyboard/ads makers; persistent rendering is a paid gap, labeled",
    "voice_audio": "Voice studio (ElevenLabs slot + free TTS/STT fallbacks AssemblyAI/Speechmatics/Soniox)",
    "music": "Music Studio generated WAV (no singing claimed)",
    "meeting": "Transcription makers + meeting summary skills (AssemblyAI/Speechmatics STT)",
    "coding": "Code makers + agent workforce coding agents over free lanes",
    "design_slides": "Presentation/design makers + Gamma-style deck skills in-app",
    "automation": "n8n wiring + brain automation + Zapier slot already cataloged",
    "productivity": "Agent workforce, planning tools, notes/memory surfaces in-app",
    "learning": "Flashcards, study makers, Universe Library in-app",
    "business": "Business marketplace, promo assistant (approval-gated), owner financials",
    "avatar_companion": "3D companions + character/avatar makers with signature effects",
    "utility_tool": "Free-tools catalog (87 tools) + non-AI deterministic creator tools",
    "model": "Free model catalog (~274 models) routed through brain parallel",
    "directory": "Owner free-AI sweep catalog itself",
}

# (id, name, category, status, slot, terms) — James's order, deduped.
# Cursor/Otter/Grammarly duplicates collapsed; Krisp already in prior queue.
_ROWS = [
    ("anthropic_claude", "Claude (Anthropic)", "llm_chat", "paid_api_slot", "ANTHROPIC_API_KEY", "API is paid per token, no free API tier; consumer free chat is not an API"),
    ("openai_chatgpt", "ChatGPT (OpenAI)", "llm_chat", "paid_api_slot", "OPENAI_API_KEY", "API is paid per token, no free API tier; consumer free chat is not an API"),
    ("use_ai", "Use AI", "llm_chat", "catalog_only_no_api", "", "consumer chat app; no public API verified"),
    ("free_ai_site", "Free.ai", "directory", "unverified_name", "", "directory-style name as given; verify identity before any signup"),
    ("deepai", "DeepAI", "image", "api_key_pending", "DEEPAI_API_KEY", "API with free/trial credits historically; verify current free terms at signup"),
    ("simple_ai", "Simple.ai", "llm_chat", "unverified_name", "", "name as given; no public API verified in this pass"),
    ("oreate_ai", "Oreate AI", "image", "catalog_only_no_api", "", "consumer image/design app; no public API verified"),
    ("zapier", "Zapier", "automation", "already_cataloged", "ZAPIER_WEBHOOK_URL", "free plan 100 tasks/mo; already in free_ai_sweep"),
    ("ai_free_forever", "AI Free Forever", "directory", "unverified_name", "", "directory-style name as given; catalog only, verify each listed provider"),
    ("meta_ai", "Meta AI", "llm_chat", "catalog_only_no_api", "", "consumer assistant; Llama models reachable via wired free lanes instead"),
    ("datacamp", "DataCamp", "learning", "catalog_only_no_api", "", "learning platform, no content API for our app; free equivalent in-app"),
    ("rewind_ai", "Rewind AI", "productivity", "catalog_only_no_api", "", "personal-memory app, no public API; brain activity learning is the in-app equivalent"),
    ("perplexity", "Perplexity", "search_answer", "paid_api_slot", "PERPLEXITY_API_KEY", "Sonar API is paid per request; no free API tier verified"),
    ("grammarly", "Grammarly", "writing", "catalog_only_no_api", "", "no general public writing API; in-app grammar/rewrite skills instead"),
    ("quillbot", "QuillBot", "writing", "catalog_only_no_api", "", "no public paraphrase API; in-app paraphrase makers instead"),
    ("canva_ai", "Canva AI", "design_slides", "api_key_pending", "CANVA_ACCESS_TOKEN", "Canva Connect APIs exist for developers; verify free dev terms/scopes at signup"),
    ("adobe_firefly", "Adobe Firefly", "image", "paid_api_slot", "ADOBE_FIREFLY_CLIENT_ID", "Firefly API is paid/enterprise; slot only"),
    ("runway", "Runway", "video", "already_cataloged", "RUNWAY_API_KEY", "trial credits; already in free_ai_sweep"),
    ("fireflies_ai", "Fireflies.ai", "meeting", "api_key_pending", "FIREFLIES_API_KEY", "API exists; verify free-tier API access at signup"),
    ("otter_ai", "Otter.ai", "meeting", "catalog_only_no_api", "", "no general public transcription API; AssemblyAI/Speechmatics already wired"),
    ("windsurf", "Windsurf", "coding", "catalog_only_no_api", "", "AI IDE, no inference API to call; coding agents in-app instead"),
    ("cursor", "Cursor", "coding", "catalog_only_no_api", "", "AI IDE, no inference API to call; coding agents in-app instead"),
    ("fathom", "Fathom", "meeting", "api_key_pending", "FATHOM_API_KEY", "API/webhooks exist; verify free-tier access at signup"),
    ("rytr", "Rytr", "writing", "paid_api_slot", "RYTR_API_KEY", "API on paid plans; slot only"),
    ("notion_ai", "Notion AI", "productivity", "catalog_only_no_api", "", "Notion API exists but Notion AI itself is not callable via API"),
    ("notebooklm", "NotebookLM", "learning", "catalog_only_no_api", "", "no public API; Universe Library + RAG in-app instead"),
    ("microsoft_copilot", "Microsoft Copilot", "llm_chat", "catalog_only_no_api", "", "consumer/enterprise assistant, no general chat API; free lanes instead"),
    ("deepseek", "DeepSeek", "llm_chat", "paid_api_slot", "DEEPSEEK_API_KEY", "official API needs balance; DeepSeek models already served free via Gonka/SiliconFlow lanes"),
    ("whop_ai", "Whop", "business", "api_key_pending", "WHOP_API_KEY", "Whop API exists for creators; verify free access, no selling/publishing without approval"),
    ("grok_xai", "Grok (xAI)", "llm_chat", "paid_api_slot", "XAI_API_KEY", "xAI API paid per token (promo credits vary); slot only, never top up"),
    ("leonardo", "Leonardo AI", "image", "already_cataloged", "LEONARDO_API_KEY", "daily free tokens; already in free_ai_sweep"),
    ("recraft", "Recraft", "image", "already_cataloged", "RECRAFT_API_KEY", "free credits; already in free_ai_sweep"),
    ("roomgpt", "RoomGPT", "image", "catalog_only_no_api", "", "consumer room-redesign app; interior makers in-app instead"),
    ("lensa_ai", "Lensa AI", "image", "catalog_only_no_api", "", "consumer avatar app, no public API; avatar makers in-app instead"),
    ("slidesgo_ai", "Slidesgo AI", "design_slides", "catalog_only_no_api", "", "template/deck generator, no public API verified"),
    ("beautiful_ai", "Beautiful.ai", "design_slides", "paid_api_slot", "BEAUTIFUL_AI_API_KEY", "API on paid/enterprise plans; slot only"),
    ("tome", "Tome", "design_slides", "catalog_only_no_api", "", "deck app, no public API verified"),
    ("gamma_app", "Gamma", "design_slides", "api_key_pending", "GAMMA_API_KEY", "Gamma API exists; verify free/credit terms at signup"),
    ("synthesia", "Synthesia", "video", "paid_api_slot", "SYNTHESIA_API_KEY", "avatar video API is paid; slot only"),
    ("descript", "Descript", "video", "paid_api_slot", "DESCRIPT_API_KEY", "API access on paid plans; slot only"),
    ("movavi", "Movavi", "video", "catalog_only_no_api", "", "desktop editor suite, no cloud API; video studio in-app instead"),
    ("capcut", "CapCut", "video", "catalog_only_no_api", "", "consumer editor, no public API; video/ads makers in-app instead"),
    ("kling_ai", "Kling AI", "video", "already_cataloged", "KLING_API_KEY", "daily free credits; already in free_ai_sweep"),
    ("pika", "Pika", "video", "already_cataloged", "PIKA_API_KEY", "free credits; already in free_ai_sweep"),
    ("krisp", "Krisp", "voice_audio", "catalog_only_no_api", "", "noise-cancellation app/SDK; already in James's key queue, verify API at signup"),
    ("murf_ai", "Murf AI", "voice_audio", "already_cataloged", "MURF_API_KEY", "trial voice minutes; already in free_ai_sweep"),
    ("suno", "Suno", "music", "already_cataloged", "", "free songs/day non-commercial; already in free_ai_sweep, catalog only"),
    ("bolt_new", "Bolt", "coding", "catalog_only_no_api", "", "AI app builder, no inference API; note Dec 14 2026 breach, never paste keys there"),
    ("reface", "Reface", "image", "paid_api_slot", "REFACE_API_KEY", "face-swap API is paid; slot only"),
    ("poised", "Poised", "meeting", "catalog_only_no_api", "", "communication coach app, no public API verified"),
    ("durable", "Durable", "business", "catalog_only_no_api", "", "AI website builder, no public API verified"),
    ("clickup_ai", "ClickUp AI", "productivity", "api_key_pending", "CLICKUP_API_TOKEN", "ClickUp API has free tier; AI features may be paid, verify at signup"),
    ("deepl", "DeepL", "writing", "owner_skipped", "", "James skipped DeepL Dec 19 2026 (use something different); translation via free lanes"),
    ("grammarly_premium", "Grammarly Premium", "writing", "paid_api_slot", "", "paid consumer plan, still no public API; never buy without approval"),
    ("replika_pro", "Replika Pro", "avatar_companion", "catalog_only_no_api", "", "paid companion app, no public API; 3D companions in-app instead"),
    ("jasper_ai", "Jasper AI", "writing", "paid_api_slot", "JASPER_API_KEY", "API on paid plans; slot only"),
    # Named tools / models (James's second list, his order)
    ("flito", "Flito", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("anyflow_2", "Anyflow 2.0", "automation", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("qwen4_35b_a3b", "Qwen4-35B-A3B", "model", "model_catalog", "", "Qwen model; served only if a wired free lane offers it (SiliconFlow/OpenRouter catalog)"),
    ("ai_video_transcribe_fliflik", "AI Video Transcribe (FliFlik)", "meeting", "unverified_name", "", "name as given Dec 21 2026; transcription already wired via AssemblyAI/Speechmatics"),
    ("pillow_fort", "Pillow Fort", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("amazon_ergo", "Amazon Ergo", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup, no Amazon account actions"),
    ("inkling_2_mini", "Inkling 2 Mini", "model", "model_catalog", "", "related to Cerebras inkling-2-small in live catalog Dec 21 2026; not routed until proven free"),
    ("pixeditor", "PixEditor", "image", "unverified_name", "", "name as given Dec 21 2026; image editing makers in-app meanwhile"),
    ("genie_4", "Genie 4", "video", "catalog_only_no_api", "", "Google DeepMind world-model research, no public API; catalog only"),
    ("google_playground", "Playground (Google AI Studio)", "llm_chat", "already_cataloged", "", "Gemini via AI Studio already wired as Gemini provider"),
    ("synthid_detector", "SynthID Detector", "utility_tool", "catalog_only_no_api", "", "Google watermark detector, limited access, no public API; catalog only"),
    ("freemaker_ai", "Freemaker AI", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("mistral_large_4", "Mistral Large 4", "model", "model_catalog", "MISTRAL_API_KEY", "Mistral Free mode has no API (verified Dec 20 2026); slot only, never routed"),
    ("receipt_maker", "Receipt Maker", "utility_tool", "catalog_only_no_api", "", "built as free equivalent: deterministic receipt/invoice maker skill in-app, no external service"),
    ("mimo_v2_6", "MiMo-V2.6", "model", "model_catalog", "", "Xiaomi MiMo model; served only if a wired free lane offers it (Novita catalog listed MiMo, paid)"),
    ("dreambeans", "DreamBeans", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
]

# Key queue: James's prior six first (Dec 21 ~1:57 AM EST), then this
# list's api_key_pending entries in his order. Paid/catalog entries are
# never queued for signup.
PRIOR_QUEUE = ["Monday.com", "HubSpot", "Wrike", "GoDaddy", "Lovable", "Krisp"]

def entries():
    out = []
    for i, (pid, name, cat, status, slot, terms) in enumerate(_ROWS):
        out.append({
            "id": pid, "name": name, "category": cat, "free_kind": status,
            "status": status, "free_terms": terms, "slot": slot, "base_url": "",
            "caution": STATUS_RULES[status],
            "adapter": "catalog_slot", "configured": False,
            "free_equivalent": EQUIVALENTS.get(cat, EQUIVALENTS["utility_tool"]),
            "skill": f"{name} documented capability ({cat}) — distilled original brief only, not the provider",
            "queue_order": i + 1, "source": "james_list_dec21_2026",
        })
    return out

def key_queue():
    pending = [e["name"] for e in entries() if e["status"] == "api_key_pending"]
    return {"prior_queue": PRIOR_QUEUE, "then": pending,
            "rule": "One at a time, free only, verify terms at signup, secure-entry pre-check, James pastes verified keys into Vercel later. Paid/catalog-only entries are never queued."}

def counts():
    from collections import Counter
    es = entries()
    return {"count": len(es), "by_status": dict(Counter(e["status"] for e in es)),
            "by_category": dict(Counter(e["category"] for e in es))}
