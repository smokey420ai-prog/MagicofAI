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
- open_source_catalog: documented open-source toolkit/model; NOT
  installed or run in the cloud app, license/host check before any use.
Wave 2 (Dec 21, 2026, James's second 123-name list: Clever AI Detector,
Airtop, fal.live, GLM/Qwen/Gemini/DeepSeek/Kimi/Mistral/Gemma model
names, humanizers, transcribers, face-swap, world models, senders,
editors, and more) follows the same rules in _ROWS_WAVE2. Generic
capability names (image to 3d, transcribe video, video cutter...) are
catalog cards pointing at the in-app free equivalent, not providers.
Humanizer/detector entries never promise detector evasion; sender
entries never do bulk/unsolicited messaging; face entries are
consent-only (own/licensed faces). No signups, no spending, no
scraping. Verify terms at signup."""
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
    "open_source_catalog": "documented open source, not installed/run in cloud app; license + host check before any use, never claim integrated",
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
    "three_d": "Image-to-3D + character/companion makers and 3D companions in-app; full rigging/persistent 3D rendering is a labeled paid gap",
    "messaging": "Promo assistant approval-gated drafts + wa.me link-maker skill; no bulk/unsolicited sending, no unofficial WhatsApp automation",
    "data_weather_finance": "Wired free data lanes: OpenWeather, CoinGecko, Alpha Vantage, NewsAPI in-app",
    "forms_surveys": "In-app feedback/form maker surfaces + business marketplace quote forms",
    "browser_agent": "Brain research/search fan-out + n8n automation; no logged-in scraping, consequential actions approval-gated",
    "world_model": "Video studio + storyboard/world-builder makers; persistent simulated worlds are a labeled gap, not claimed",
    "document_pdf": "Document makers + Universe Library reading/summary skills in-app",
    "math": "Deterministic calculators + Gody step-by-step math solver skill over free lanes",
    "translation": "Translation skills over wired free lanes (DeepL owner-skipped, never re-offered)",
    "detection_humanize": "Writing makers rewrite-for-clarity + originality self-check skill; never promises detector evasion",
    "face_swap": "Avatar/character makers with signature effects; consent-only, own/licensed faces, no impersonation",
    "media_editing": "Video studio trim/cut/convert + audio cut skills in-app (deterministic creator tools)",
    "maps_places": "Search/research fan-out + place lookup skills in-app; no Google Maps account access claimed",
    "career": "Resume/interview makers + Gody mock-interview and ATS keyword-check skills in-app; no job-application submission claimed",
}

# Distilled skill/feature brief per category (original work only): what
# the brain learns to DO from the documented capability, via the free
# equivalent — never the provider's code, weights, or service.
SKILLS_BY_CATEGORY = {
    "llm_chat": "chat/reasoning prompt patterns over wired free lanes",
    "search_answer": "sourced search-answer synthesis with citations",
    "writing": "rewrite, grammar, tone and structure editing skills",
    "image": "image prompt craft + maker workflows on free image lanes",
    "video": "storyboard, shot-list and video prompt workflows",
    "voice_audio": "TTS/STT workflows on wired free voice lanes",
    "music": "music prompt/structure craft; Music Studio generated WAV",
    "meeting": "transcription + meeting summary workflows",
    "coding": "spec-driven coding-agent workflows over free lanes",
    "design_slides": "deck/design layout and slide-outline skills",
    "automation": "approval-gated automation/agent workflow design",
    "productivity": "planning, notes and agent-workforce workflows",
    "learning": "study/flashcard/lesson maker skills",
    "business": "business marketplace, promo (approval-gated) and quote skills",
    "avatar_companion": "character/companion creation with signature effects",
    "utility_tool": "deterministic creator-tool equivalents in free-tools catalog",
    "model": "model routing knowledge: which wired free lane serves what, else catalog only",
    "directory": "catalog/discovery knowledge with honest labels",
    "three_d": "image-to-3D prompt/mesh workflow briefs for character makers",
    "messaging": "consent-based message drafting + wa.me link making, approval-gated",
    "data_weather_finance": "weather/crypto/market data lookup workflows on wired lanes",
    "forms_surveys": "form/survey design skills for feedback and quotes",
    "browser_agent": "browser-task planning with approval gates, no scraping",
    "world_model": "world/scene prompt and storyboard continuity skills",
    "document_pdf": "document read/summarize/convert skills",
    "math": "step-by-step math solving + exact calculator checks",
    "translation": "translation + localization skills over free lanes",
    "detection_humanize": "clarity rewrite + originality self-check, no evasion claims",
    "face_swap": "consent-only avatar/face styling workflows",
    "media_editing": "trim/cut/convert media editing workflows",
    "maps_places": "place lookup and directions-summary skills",
    "career": "resume tailoring, ATS keyword matching and mock-interview Q&A skills",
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

# Wave 2 — James's second Dec 21, 2026 list, his order (123 names).
# Same honesty rules: model names are model_catalog (served only if a
# wired free lane actually offers that exact model), unknown names are
# unverified_name, generic capabilities point at the in-app equivalent.
_ROWS_WAVE2 = [
    ("clever_ai_detector", "Clever AI Detector", "detection_humanize", "unverified_name", "", "name as given Dec 21 2026; no public API verified, originality self-check in-app instead"),
    ("airtop", "Airtop", "browser_agent", "api_key_pending", "AIRTOP_API_KEY", "browser-automation API; verify free/trial terms at signup, no signup in this pass, no logged-in scraping"),
    ("rocket_sender", "Rocket Sender", "messaging", "unverified_name", "", "sender name as given; consent-based drafts only, never bulk/unsolicited sending"),
    ("yue2", "YuE 2", "music", "model_catalog", "", "music model name as given; served only if a wired free lane offers it, Music Studio meanwhile"),
    ("cocohumanizer", "CocoHumanizer", "detection_humanize", "unverified_name", "", "humanizer name as given; rewrite-for-clarity in-app, never detector-evasion claims"),
    ("deepseek_v4_1_flash", "DeepSeek V4.1 Flash", "model", "model_catalog", "", "DeepSeek model; official API needs balance, served only via wired free lanes that offer it"),
    ("mal_transcribe_2", "MAL Transcribe 2", "voice_audio", "model_catalog", "", "transcription model name as given; AssemblyAI/Speechmatics/Soniox already wired"),
    ("muse_name", "Muse", "llm_chat", "unverified_name", "", "ambiguous name as given; not claimed as any specific product integration, Gody chat meanwhile"),
    ("fal_live", "fal.live", "video", "already_cataloged", "FAL_API_KEY", "fal.ai trial credits already in free_ai_sweep (fal_trial); live variant not separately verified, trial only"),
    ("weather_next3", "Weather Next 3", "data_weather_finance", "unverified_name", "", "weather model/tool name as given; OpenWeather already wired in-app"),
    ("glm_5_3_flash", "GLM-5.3 Flash", "model", "model_catalog", "", "GLM model; free coding-glm-5.3-free verified via AIHubMix Dec 20 2026, Flash variant not proven free"),
    ("claude_academy", "Claude Academy", "learning", "catalog_only_no_api", "", "Anthropic learning surface, no content API; study makers + Universe Library in-app"),
    ("image_to_3d", "Image to 3D", "three_d", "catalog_only_no_api", "", "generic capability, not a provider; image-to-3D + character makers in-app, rigging labeled gap"),
    ("glm_5_3", "GLM-5.3", "model", "model_catalog", "", "free route proven only as AIHubMix coding-glm-5.3-free (Dec 20 2026); base model catalog otherwise"),
    ("how_to_draw", "How to Draw", "learning", "catalog_only_no_api", "", "generic learning capability; drawing-lesson + image makers in-app"),
    ("spec_kit_github", "Spec Kit (GitHub)", "coding", "open_source_catalog", "", "GitHub spec-driven development toolkit documented; not installed/run, license check before use"),
    ("cloudflare_os", "Cloudflare OS", "automation", "unverified_name", "", "name as given; Cloudflare Workers AI/R2 already wired separately, OS variant unverified"),
    ("worldclaw", "WorldClaw", "world_model", "unverified_name", "", "world-model name as given; storyboard/world-builder makers in-app, persistent worlds labeled gap"),
    ("humanize_max", "Humanize Max", "detection_humanize", "unverified_name", "", "humanizer name as given; rewrite-for-clarity in-app, never detector-evasion claims"),
    ("qwen3_8_max", "Qwen3.8 Max", "model", "model_catalog", "", "Qwen model; served only if a wired free lane (SiliconFlow/OpenRouter/Qwen slot) offers it"),
    ("gemini_3_7_flash", "Gemini 3.7 Flash", "model", "model_catalog", "", "Gemini provider already wired; this exact version only if the wired lane serves it"),
    ("minimax_music3", "MiniMax Music 3", "music", "model_catalog", "", "MiniMax trial already in free_ai_sweep; Music 3 not proven on free/trial route, catalog only"),
    ("ltx_2_5", "LTX 2.5", "video", "model_catalog", "", "video model name as given; served only via a wired/trial lane that offers it, storyboard makers meanwhile"),
    ("wan_animate_2", "Wan Animate 2", "video", "model_catalog", "", "video/animation model name as given; catalog only until a free lane serves it"),
    ("muse_glimmer", "Muse Glimmer", "model", "model_catalog", "", "model name as given; no wired free lane proven to serve it"),
    ("whatsapp_sender", "WhatsApp Sender", "messaging", "unverified_name", "", "sender name as given; consent-based approval-gated drafts + wa.me links only, no unofficial automation or bulk sending"),
    ("seedrealtime", "SeedRealtime", "voice_audio", "unverified_name", "", "realtime name as given; voice studio + talk-to-talk in-app meanwhile"),
    ("flux3", "FLUX 3", "image", "model_catalog", "", "image model name as given; FLUX reachable only via wired/trial lanes that offer it (HF/fal trial)"),
    ("visro", "Visro", "video", "unverified_name", "", "name as given Dec 21 2026; video studio + storyboard makers in-app meanwhile"),
    ("gemini_3_6", "Gemini 3.6", "model", "model_catalog", "", "Gemini provider already wired; this exact version only if the wired lane serves it"),
    ("inkling", "Inkling", "model", "model_catalog", "", "related to Cerebras inkling-2-small noted Dec 21 2026; base Inkling not routed until proven free"),
    ("tally_forms", "Tally", "forms_surveys", "api_key_pending", "TALLY_API_KEY", "forms API exists; verify free-plan API access at signup, no signup in this pass"),
    ("foneclaw", "FoneClaw", "messaging", "unverified_name", "", "name as given; consent-based messaging drafts in-app meanwhile"),
    ("transcribe_video", "Transcribe Video", "meeting", "catalog_only_no_api", "", "generic capability, not a provider; transcription makers wired via AssemblyAI/Speechmatics"),
    ("muse_image_meta", "Muse Image (Meta)", "image", "unverified_name", "", "name as given; Meta AI is catalog-only, image makers on free lanes in-app"),
    ("vidmud", "VidMud", "video", "unverified_name", "", "name as given Dec 21 2026; video studio in-app meanwhile"),
    ("lumo2", "Lumo 2", "llm_chat", "unverified_name", "", "name as given; no public API verified, Gody chat over free lanes meanwhile"),
    ("brain2qwerty", "Brain2Qwerty", "utility_tool", "catalog_only_no_api", "", "BCI research name as given, no public API; dictation/voice input skills in-app instead"),
    ("tuberepeat", "TubeRepeat", "video", "unverified_name", "", "name as given; no YouTube account actions, video makers in-app meanwhile"),
    ("ezmaker", "EZMaker", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; maker suite in-app meanwhile"),
    ("chareverse", "CharReverse", "avatar_companion", "unverified_name", "", "name as given; character/avatar makers in-app meanwhile"),
    ("glm_5_2", "GLM-5.2", "model", "model_catalog", "", "GLM model; served only if a wired free lane (Z.ai/AIHubMix/Gonka) offers this exact version"),
    ("leadai", "LeadAI", "business", "unverified_name", "", "lead-gen name as given; consent-based promo/business skills in-app, no scraping or unsolicited outreach"),
    ("audio_transcribe", "Audio Transcribe", "meeting", "catalog_only_no_api", "", "generic capability, not a provider; STT wired via AssemblyAI/Speechmatics/Soniox"),
    ("shoomble", "Shoomble", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("faceai", "FaceAI", "face_swap", "unverified_name", "", "face tool name as given; consent-only avatar/character makers in-app, no impersonation"),
    ("capafy", "Capafy", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("mai_thinking", "MAI Thinking", "model", "model_catalog", "", "model name as given; no wired free lane proven to serve it"),
    ("grok_build", "Grok Build", "coding", "catalog_only_no_api", "", "xAI coding surface, no free API verified; xAI paid slot already cataloged as grok_xai, coding agents in-app"),
    ("machineko", "Machineko", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("friend2chat", "Friend2Chat", "avatar_companion", "unverified_name", "", "companion-chat name as given; 3D companions in-app meanwhile"),
    ("stable_audio3", "Stable Audio 3", "music", "model_catalog", "STABILITY_API_KEY", "Stability audio model; API is paid, slot only, Music Studio generated WAV meanwhile"),
    ("hy_world2", "HY World 2", "world_model", "model_catalog", "", "world-model name as given; catalog only, storyboard/world-builder makers in-app"),
    ("ernie_5_1", "ERNIE 5.1", "model", "model_catalog", "", "Baidu ERNIE model; served only if a wired free lane offers it"),
    ("ai_math_solver", "AI Math Solver", "math", "catalog_only_no_api", "", "generic capability, not a provider; step-by-step math skill + exact calculators in-app"),
    ("mistral_medium_3_5", "Mistral Medium 3.5", "model", "model_catalog", "MISTRAL_API_KEY", "Mistral Free mode has no API (verified Dec 20 2026); slot only, never routed"),
    ("ai_video_translator", "AI Video Translator", "translation", "catalog_only_no_api", "", "generic capability, not a provider; transcription + translation skills over free lanes in-app"),
    ("trellis2", "TRELLIS.2", "three_d", "open_source_catalog", "", "documented MIT 3D-asset model (repo INTELLIGENCE-SOURCES); not installed/run, GPU/host gap labeled"),
    ("lingbot_map", "LingBot-Map", "three_d", "unverified_name", "", "name as given; 3D/character makers in-app meanwhile, identify before any use"),
    ("easemate", "EaseMate", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("deepseek_v4", "DeepSeek V4", "model", "model_catalog", "", "DeepSeek model; official API needs balance, served only via wired free lanes that offer it"),
    ("zawa", "Zawa", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("browser_harness", "Browser Harness", "browser_agent", "unverified_name", "", "name as given; brain research + approval-gated browser-task planning in-app, no scraping"),
    ("kimi_k2_6", "Kimi K2.6", "model", "model_catalog", "", "Kimi model; only proven free Kimi route is GrexLabs kimi-k4:free, K2.6 catalog only"),
    ("heygen_hyperframes", "HeyGen HyperFrames", "video", "paid_api_slot", "HEYGEN_API_KEY", "HeyGen is paid-only catalog in KeyForge; slot only, never routed, avatar video makers in-app"),
    ("hermes_agent", "Hermes Agent", "automation", "unverified_name", "", "agent name as given; agent workforce in-app meanwhile, identify before any use"),
    ("qwen3_6_35b", "Qwen3.6-35B", "model", "model_catalog", "", "Qwen model; served only if a wired free lane offers this exact size"),
    ("lyra2_nvidia", "Lyra 2 (NVIDIA)", "three_d", "owner_skipped", "", "James skipped NVIDIA Dec 19 2026 (use something different); never re-offered, 3D makers in-app"),
    ("gemini_tts", "Gemini TTS", "voice_audio", "model_catalog", "", "Gemini provider already wired; TTS only if the wired lane serves it within free quota, voice studio meanwhile"),
    ("spark2", "Spark 2", "model", "model_catalog", "", "model name as given; no wired free lane proven to serve it"),
    ("ai_video_summarize", "AI Video Summarize", "video", "catalog_only_no_api", "", "generic capability, not a provider; transcription + summary skills in-app"),
    ("pascal_editor", "Pascal Editor", "three_d", "unverified_name", "", "editor name as given; design/3D makers in-app meanwhile"),
    ("air_revolt", "Air Revolt", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("google_finance_ai", "Google Finance AI", "data_weather_finance", "catalog_only_no_api", "", "consumer finance surface, no public API; CoinGecko/Alpha Vantage wired in-app"),
    ("glm_5_1", "GLM-5.1", "model", "model_catalog", "", "GLM model; served only if a wired free lane offers this exact version"),
    ("shopify_toolkit", "Shopify Toolkit", "business", "catalog_only_no_api", "", "developer toolkit, no store connected; no selling/publishing/store actions without James approval, business makers in-app"),
    ("happyhorse", "HappyHorse", "video", "unverified_name", "", "name as given; video studio + storyboard makers in-app meanwhile"),
    ("muse_spark", "Muse Spark", "model", "model_catalog", "", "model name as given; no wired free lane proven to serve it, Gody chat meanwhile"),
    ("present_utter", "Present Utter", "design_slides", "unverified_name", "", "name as given; presentation makers in-app meanwhile"),
    ("adobe_acrobat_student", "Adobe Acrobat Student", "document_pdf", "catalog_only_no_api", "", "paid student plan, no API for our app; never buy without approval, document makers in-app"),
    ("google_ai_edge_eloquent", "Google AI Edge Eloquent", "voice_audio", "catalog_only_no_api", "", "on-device dictation surface, no cloud API; cloud-only rule stands, voice studio in-app"),
    ("atomic_bot", "Atomic Bot", "automation", "unverified_name", "", "bot name as given; agent workforce + n8n wiring in-app meanwhile"),
    ("void_netflix", "VOID (Netflix)", "video", "unverified_name", "", "name as given; research/catalog only, video studio in-app meanwhile"),
    ("pikasteam", "PikaSteam", "video", "unverified_name", "", "name as given; Pika already cataloged separately in free_ai_sweep, this variant unverified"),
    ("trinity_large", "Trinity Large", "model", "model_catalog", "", "model name as given; served only if a wired free lane offers it"),
    ("clico", "Clico", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("gemma4", "Gemma 4", "model", "model_catalog", "", "Google open-weights model family; served only via a wired free lane (HF/OpenRouter) that offers it"),
    ("qwen3_6_plus", "Qwen3.6 Plus", "model", "model_catalog", "", "Qwen model; served only if a wired free lane offers the Plus variant"),
    ("pixpark", "PixPark", "image", "unverified_name", "", "name as given; image makers on free lanes in-app meanwhile"),
    ("saveto", "SaveTo", "utility_tool", "unverified_name", "", "name as given Dec 21 2026; identify before any signup"),
    ("video_converter", "Video Converter", "media_editing", "catalog_only_no_api", "", "generic capability, not a provider; video studio convert/trim skills in-app"),
    ("gemini_lite_browser", "Gemini Lite Browser", "browser_agent", "catalog_only_no_api", "", "consumer browser feature, no public API; brain research/search in-app"),
    ("deerflow", "DeerFlow", "automation", "open_source_catalog", "", "documented open-source agent framework; not installed/run in cloud app, license/host check before use"),
    ("eztrimmer", "EZTrimmer", "media_editing", "unverified_name", "", "name as given; video/audio trim skills in-app meanwhile"),
    ("audio_cut", "Audio Cut", "media_editing", "catalog_only_no_api", "", "generic capability, not a provider; audio cut skills in voice/music studios in-app"),
    ("video_cutter", "Video Cutter", "media_editing", "catalog_only_no_api", "", "generic capability, not a provider; video studio cut/trim skills in-app"),
    ("team9", "Team9", "productivity", "unverified_name", "", "name as given; agent workforce + planning surfaces in-app meanwhile"),
    ("rehumanize", "Rehumanize", "detection_humanize", "unverified_name", "", "humanizer name as given; rewrite-for-clarity in-app, never detector-evasion claims"),
    ("ask_maps", "Ask Maps", "maps_places", "catalog_only_no_api", "", "consumer maps feature, no public API claimed; place lookup + research skills in-app"),
    ("mistral_small4", "Mistral Small 4", "model", "model_catalog", "MISTRAL_API_KEY", "Mistral Free mode has no API (verified Dec 20 2026); slot only, never routed"),
    ("deepswapface", "DeepSwapFace", "face_swap", "unverified_name", "", "face-swap name as given; consent-only avatar makers in-app, no impersonation"),
    ("grok_4_20", "Grok 4.20", "model", "model_catalog", "XAI_API_KEY", "xAI model; API paid per token, slot only, never top up, free lanes meanwhile"),
    ("qwen3_5", "Qwen3.5", "model", "model_catalog", "", "Qwen model; served only if a wired free lane offers it"),
    ("live3d_face_swap", "Live 3D Face Swap", "face_swap", "unverified_name", "", "name as given; consent-only 3D companions/avatar makers in-app, no impersonation"),
    ("findtube", "FindTube", "search_answer", "unverified_name", "", "name as given; search/research fan-out in-app meanwhile, no YouTube account actions"),
    ("glm5", "GLM-5", "model", "model_catalog", "", "GLM model; served only if a wired free lane offers this exact version"),
    ("gpt_5_3_codex", "GPT-5.3 Codex", "coding", "model_catalog", "OPENAI_API_KEY", "OpenAI coding model; API paid per token, slot only, coding agents over free lanes in-app"),
    ("glm_ocr", "GLM-OCR", "utility_tool", "model_catalog", "", "OCR model name as given; document/vision skills over wired free lanes in-app meanwhile"),
    ("agent_tars", "Agent TARS", "browser_agent", "open_source_catalog", "", "documented open-source GUI/browser agent; not installed/run, approval gates + license/host check before use"),
    ("roblox_cube", "Roblox Cube", "three_d", "catalog_only_no_api", "", "platform 3D-generation surface, no API for our app; no Roblox publishing, 3D makers in-app"),
    ("lingbot_world", "LingBot-World", "world_model", "unverified_name", "", "world-model name as given; storyboard/world-builder makers in-app, persistent worlds labeled gap"),
    ("moltbook", "Moltbook", "productivity", "unverified_name", "", "name as given; catalog only, no posting or account actions, agent workforce in-app"),
    ("qwen3_tts", "Qwen3-TTS", "voice_audio", "model_catalog", "", "Qwen TTS model; served only if a wired free lane offers it, voice studio meanwhile"),
    ("project_genie", "Project Genie", "world_model", "catalog_only_no_api", "", "Google DeepMind world-model research, no public API; Genie 4 already cataloged wave 1"),
    ("chatgpt_translate", "ChatGPT Translate", "translation", "catalog_only_no_api", "", "consumer translation surface; OpenAI paid slot already cataloged, translation over free lanes in-app"),
    ("kimi_k2_5", "Kimi K2.5", "model", "model_catalog", "", "Kimi model; only proven free Kimi route is GrexLabs kimi-k4:free, K2.5 catalog only"),
    ("prism_openai", "Prism (OpenAI)", "coding", "catalog_only_no_api", "", "OpenAI research/workspace surface, no public API verified; coding/research makers in-app"),
    ("openclew", "OpenClew", "automation", "unverified_name", "", "name as given; agent workforce in-app meanwhile, identify before any use"),
    ("waypoint_overworld", "Waypoint Overworld", "world_model", "unverified_name", "", "world name as given; storyboard/world-builder makers in-app meanwhile"),
    ("createwalink", "CreateWaLink", "messaging", "catalog_only_no_api", "", "generic wa.me link-maker capability; built as in-app link-maker skill, no sending"),
    ("glm_4_7_flash", "GLM-4.7 Flash", "model", "model_catalog", "", "GLM Flash family; Z.ai free Flash wired, this exact version only if that lane serves it"),
    ("translategemma", "TranslateGemma", "translation", "model_catalog", "", "Gemma translation model; served only via a wired free lane that offers it"),
    ("gemini_personal_intelligence", "Gemini Personal Intelligence", "llm_chat", "catalog_only_no_api", "", "consumer personal-data feature, no public API; no personal-data access claimed, brain memory is owner-controlled in-app"),
]

# Wave 3 — James's Dec 22, 2026 list (34 names; TranslateGemma and
# Gemini Personal Intelligence already cataloged wave 2, so 32 new).
_ROWS_WAVE3 = [
    ("glm_image", "GLM-Image", "image", "model_catalog", "", "GLM image model; served only if a wired free lane offers it, image makers meanwhile"),
    ("kirkify_ai", "Kirkify AI", "image", "unverified_name", "", "name as given Dec 22 2026; identify before any signup, image/avatar makers in-app meanwhile, consent-only faces"),
    ("minimax_m2_1", "MiniMax M2.1", "model", "model_catalog", "", "MiniMax model; trial already cataloged in free_ai_sweep, M2.1 not proven free, catalog only"),
    ("iquest_coder_v1", "iQuest-Coder-V1", "coding", "model_catalog", "", "coding model name as given; served only if a wired free lane offers it, coding agents in-app meanwhile"),
    ("wedlm", "WeDLM", "model", "model_catalog", "", "diffusion language model name as given; no wired free lane proven, catalog only"),
    ("chatterbox_turbo", "Chatterbox Turbo", "voice_audio", "open_source_catalog", "", "documented open-source TTS family; not installed/run in cloud app, license/host check before use, voice studio meanwhile"),
    ("google_titans_miras", "Google Titans + MIRAS", "model", "catalog_only_no_api", "", "Google research architectures, no public API; long-context/memory skills in brain meanwhile"),
    ("nvidia_nemotron_3", "NVIDIA Nemotron 3", "model", "owner_skipped", "", "James skipped NVIDIA Dec 19 2026 (use something different); never re-offered, free lanes meanwhile"),
    ("face_shape_detector", "Face Shape Detector", "avatar_companion", "catalog_only_no_api", "", "generic capability, not a provider; avatar/character styling skills in-app, consent-only, no biometric identification"),
    ("ai_vector", "AI Vector", "design_slides", "catalog_only_no_api", "", "generic vector-design capability; design makers + icon/palette tools in-app meanwhile"),
    ("wen_2_6", "Wen 2.6 (as given)", "video", "model_catalog", "", "name as given Dec 22 2026 (possibly Wan 2.6); not renamed or claimed, served only if a wired free lane offers the exact model"),
    ("sharp_apple", "SHARP (Apple)", "three_d", "catalog_only_no_api", "", "Apple 3D research surface, no public API for our app; image-to-3D/character makers in-app, rigging labeled gap"),
    ("photo_editor_ai", "Photo Editor AI", "image", "catalog_only_no_api", "", "generic capability, not a provider; photo/image editing makers in-app meanwhile"),
    ("t5gemma_2", "T5Gemma 2", "model", "model_catalog", "", "Google model family; served only via a wired free lane that offers it"),
    ("seedance_1_5_pro", "Seedance 1.5 Pro", "video", "model_catalog", "", "ByteDance video model; no free route proven, catalog only, video studio meanwhile"),
    ("gemini_3_flash", "Gemini 3 Flash", "model", "model_catalog", "", "Gemini provider already wired; this exact version only if the wired lane serves it"),
    ("gpt_image_1_5", "GPT Image 1.5", "image", "paid_api_slot", "OPENAI_API_KEY", "OpenAI image model; API paid per image, slot only, never top up, free image lanes meanwhile"),
    ("disco_google", "Disco (Google)", "browser_agent", "catalog_only_no_api", "", "Google browser/research surface, no public API; brain research/search in-app meanwhile"),
    ("dechecker", "Dechecker", "detection_humanize", "unverified_name", "", "name as given Dec 22 2026; originality self-check in-app, never detector-evasion claims"),
    ("google_skills", "Google Skills", "learning", "catalog_only_no_api", "", "learning surface, no content API for our app; study/flashcard makers in-app meanwhile"),
    ("noiz_agent", "Noiz Agent", "voice_audio", "unverified_name", "", "voice-agent name as given; identify before any signup, voice studio + talk-to-talk in-app meanwhile"),
    ("devstral_2_mistral", "Devstral 2 (Mistral)", "coding", "model_catalog", "MISTRAL_API_KEY", "Mistral Free mode has no API (verified Dec 20 2026); slot only, never routed, coding agents over free lanes"),
    ("face_swap_ai_generic", "Face Swap AI", "face_swap", "catalog_only_no_api", "", "generic capability, not a provider; consent-only avatar/character makers in-app, no impersonation"),
    ("live_avatar_alibaba", "Live Avatar (Alibaba)", "avatar_companion", "unverified_name", "", "name as given; ModelScope/Alibaba real-name + non-commercial gates already rejected, 3D companions in-app meanwhile"),
    ("interview_qa_ai", "Interview Q&A AI", "career", "catalog_only_no_api", "", "generic capability, not a provider; mock-interview Q&A maker skills in-app meanwhile"),
    ("ats_resume_checker", "ATS Resume Checker", "career", "catalog_only_no_api", "", "generic capability, not a provider; resume keyword/ATS-check skills in-app, no submission claimed"),
    ("deep_swap_ai", "Deep Swap AI", "face_swap", "unverified_name", "", "face-swap name as given; consent-only avatar makers in-app, no impersonation"),
    ("vidmage", "VidMage", "video", "unverified_name", "", "name as given Dec 22 2026; video studio + storyboard makers in-app meanwhile"),
    ("appark", "Appark", "utility_tool", "unverified_name", "", "name as given Dec 22 2026; identify before any signup"),
    ("kamo_1_kinetic", "Kamo-1 Kinetic", "video", "model_catalog", "", "model name as given; no wired free lane proven to serve it, catalog only"),
    ("seedream_4_5", "Seedream 4.5", "image", "model_catalog", "", "ByteDance image model; no free route proven, catalog only, image makers meanwhile"),
    ("tgdesk", "TGDesk", "messaging", "unverified_name", "", "name as given; consent-based approval-gated message drafts in-app, no bulk/unsolicited sending"),
]

# Key queue: James's prior six first (Dec 21 ~1:57 AM EST), then this
# list's api_key_pending entries in his order. Paid/catalog entries are
# never queued for signup.
PRIOR_QUEUE = ["Monday.com", "HubSpot", "Wrike", "GoDaddy", "Lovable", "Krisp"]

def entries():
    out = []
    rows = [(r, "james_list_dec21_2026") for r in _ROWS] + \
           [(r, "james_list_dec21_2026_wave2") for r in _ROWS_WAVE2] + \
           [(r, "james_list_dec22_2026_wave3") for r in _ROWS_WAVE3]
    for i, ((pid, name, cat, status, slot, terms), source) in enumerate(rows):
        equivalent = EQUIVALENTS.get(cat, EQUIVALENTS["utility_tool"])
        out.append({
            "id": pid, "name": name, "category": cat, "free_kind": status,
            "status": status, "free_terms": terms, "slot": slot, "base_url": "",
            "caution": STATUS_RULES[status],
            "adapter": "catalog_slot", "configured": False,
            "free_equivalent": equivalent, "feature": equivalent,
            "skill": (f"{name} documented capability ({cat}): "
                      f"{SKILLS_BY_CATEGORY.get(cat, SKILLS_BY_CATEGORY['utility_tool'])}"
                      " — distilled original brief only, not the provider"),
            "queue_order": i + 1, "source": source,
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
            "by_category": dict(Counter(e["category"] for e in es)),
            "wave1_count": len(_ROWS), "wave2_count": len(_ROWS_WAVE2),
            "wave2_by_status": dict(Counter(r[3] for r in _ROWS_WAVE2)),
            "wave3_count": len(_ROWS_WAVE3),
            "wave3_by_status": dict(Counter(r[3] for r in _ROWS_WAVE3))}
