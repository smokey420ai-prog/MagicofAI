"""Skill taxonomy across all Magic of AI tools (Dec 23, 2026).

James: "add all new features and skills with all the tools."
One version: every directory tool is tagged with skills derived
from its name/keywords/category (original taxonomy + rules here,
no copied descriptions). Skills drive directory filter/search,
alternatives/compare/collections, Gody/brain/search/workflow
routing, Agent/Assistant Maker skill picker, and the owner-only
coverage-gap list (skills with no in-app A/B coverage yet).

Tagging is deterministic and honest: a skill tag means the tool's
own name/keywords/category signal that capability; category
defaults guarantee every tool carries at least its category skills.
"""
from __future__ import annotations

import re

# id -> (label, group, keyword regex, in-app surface that covers it)
SKILLS: dict[str, dict] = {}


def _s(sid, label, group, pattern, surface):
    SKILLS[sid] = {"id": sid, "label": label, "group": group,
                   "pattern": re.compile(pattern, re.I),
                   "in_app_surface": surface}


# Image / design
_s("text_to_image", "Text to image", "image", r"text[- ]to[- ]image|image generat|generate image|ai art|image creator|picture generat", "/makers")
_s("image_editing", "Image editing", "image", r"image edit|photo edit|inpaint|outpaint|image retouch|photo enhanc", "/media-editor")
_s("background_removal", "Background removal", "image", r"background remov|remove background|bg remov|transparent background", "/real-tools")
_s("image_upscaling", "Image upscaling", "image", r"upscal|super[- ]resolution|enhance image|image enhanc", "/media-editor")
_s("logo_branding", "Logo & branding", "design", r"logo|branding|brand kit|business card", "/makers")
_s("avatar_character", "Avatars & characters", "image", r"avatar|character generat|portrait generat|profile picture", "/makers")
_s("color_palette", "Color & palette", "design", r"color palette|colour palette|color scheme|gradient generat", "/real-tools")
_s("ui_design", "UI / web design", "design", r"ui design|ux design|web design|website builder|landing page|wireframe", "/makers")
_s("presentation", "Presentations & slides", "design", r"presentation|slide deck|slides|powerpoint", "/makers")
# Video / 3D / games
_s("text_to_video", "Text to video", "video", r"text[- ]to[- ]video|video generat|ai video|video creator", "/videos")
_s("video_editing", "Video editing", "video", r"video edit|video trim|clip maker|reel maker|shorts maker", "/media-editor")
_s("animation", "Animation", "video", r"animat|cartoon maker|anime generat", "/videos")
_s("captions_subtitles", "Captions & subtitles", "video", r"caption|subtitle|subtitles", "/real-tools")
_s("model_3d", "3D generation", "3d", r"3d model|text[- ]to[- ]3d|image[- ]to[- ]3d|3d generat|mesh generat", "/studios")
_s("game_dev", "Game development", "games", r"game maker|game generat|game dev|npc|level design", "/studios")
# Voice / audio / music
_s("text_to_speech", "Text to speech", "voice_audio", r"text[- ]to[- ]speech|\btts\b|voice generat|speech synthesis|ai voice|audiobook|narrat", "/audiobooks")
_s("voice_cloning", "Voice cloning", "voice_audio", r"voice clon|clone voice|voice conversion", "/audio")
_s("transcription", "Transcription (speech to text)", "voice_audio", r"transcri|speech[- ]to[- ]text|\bstt\b|whisper", "/audio")
_s("music_generation", "Music generation", "voice_audio", r"music generat|song maker|ai music|beat maker|melody|lyrics", "/music")
_s("audio_editing", "Audio editing", "voice_audio", r"audio edit|noise remov|audio enhanc|stem separat|vocal remov|sound effect|\bsfx\b", "/audio")
_s("podcast", "Podcasts", "voice_audio", r"podcast", "/audio")
# Writing / language
_s("writing", "Writing & copy", "writing", r"writing|copywrit|essay|blog writ|story generat|poem", "/makers")
_s("summarization", "Summarization", "writing", r"summar|tl;?dr|condense", "/real-tools")
_s("translation", "Translation", "writing", r"translat|translator", "/makers")
_s("grammar_editing", "Grammar & editing", "writing", r"grammar|proofread|paraphras|rewrite|humaniz", "/real-tools")
_s("resume_career", "Resume & career", "business", r"resume|cv builder|cover letter|job search|interview prep", "/makers")
_s("social_media", "Social media", "business", r"social media|hashtag|instagram|tiktok|tweet|post generat|caption generat", "/makers")
_s("marketing_seo", "Marketing & SEO", "business", r"marketing|\bseo\b|keyword|ad copy|advertis", "/makers")
# Chat / agents / research
_s("chat_assistant", "Chat & assistants", "chat_llm", r"chatbot|ai chat|assistant|chat with|llm chat", "/assistant-maker")
_s("agents_automation", "Agents & automation", "chat_llm", r"\bagent\b|automation|workflow automat|auto[- ]?gpt|task automat", "/my-agents")
_s("research_search", "Research & search", "chat_llm", r"research|ai search|search engine|deep research|web search", "/search")
_s("rag_knowledge", "RAG & knowledge base", "data_ml", r"\brag\b|knowledge base|document chat|chat with pdf|vector search|embedding", "/search")
_s("prompt_engineering", "Prompt engineering", "chat_llm", r"prompt generat|prompt enhanc|prompt optim|prompt library", "/real-tools")
# Coding
_s("code_generation", "Code generation", "coding", r"code generat|coding assistant|code completion|ai coder|pair program", "/makers")
_s("code_review_debug", "Debugging & code review", "coding", r"debug|code review|bug fix|error fix", "/my-agents")
_s("app_builder", "App & website building", "coding", r"app builder|website generat|web app|no[- ]code|low[- ]code|site builder", "/makers")
_s("data_tools_dev", "Dev data tools (JSON/regex/SQL)", "coding", r"json|regex|sql generat|api client|formatter|converter", "/real-tools")
# Data / ML
_s("data_analysis", "Data analysis", "data_ml", r"data analysis|data visual|chart generat|spreadsheet|csv analysis|analytics", "/real-tools")
_s("machine_learning", "Machine learning models", "data_ml", r"machine learning|model training|fine[- ]tun|classification|object detection|image recognition", "/search")
_s("ocr_extraction", "OCR & extraction", "data_ml", r"\bocr\b|text extraction|document extract|pdf extract|web scrap|data extraction", "/real-tools")
_s("finance_trading", "Finance & trading (paper)", "business", r"trading|stock|crypto|finance|invest", "/crypto-agents")
# Learning / productivity / utility
_s("tutoring_study", "Tutoring & study", "learning", r"tutor|study|flashcard|quiz|homework|learn", "/makers")
_s("productivity", "Productivity & planning", "business", r"productivity|task manager|planner|calendar|note[- ]taking|meeting notes", "/real-tools")
_s("documents_pdf", "Documents & PDF", "utility", r"\bpdf\b|document generat|docx|invoice|contract", "/real-tools")
_s("converters_calculators", "Converters & calculators", "utility", r"converter|calculator|unit convert|currency convert", "/tools")
_s("qr_codes", "QR codes", "utility", r"qr code|barcode", "/tools")
_s("security_privacy", "Security & privacy", "utility", r"password|security scan|privacy|vulnerab|encryption", "/real-tools")
_s("health_fitness", "Health & fitness", "learning", r"fitness|workout|nutrition|health|diet plan", "/makers")
_s("email_communication", "Email & communication", "business", r"email writ|email generat|cold email|newsletter", "/makers")
# Companions / life / world (Dec 23, 2026 mega research cycle —
# feature/skill clusters from 100+ deep + 1,000+ catalog AI apps,
# similar-not-exact, original taxonomy labels/surfaces)
_s("companion_care", "Companions & character care", "companions", r"companion|virtual friend|ai friend|character chat|roleplay|virtual pet|ai girlfriend|ai boyfriend", "/haven")
_s("life_planning", "Life planning & habits", "life", r"habit|goal track|life plan|journal|daily planner|routine builder|wellness coach|mindfulness|meditation", "/orbit-life")
_s("meeting_intelligence", "Meeting intelligence", "business", r"meeting notes|meeting summar|action items|call notes|interview notes|meeting assistant", "/orbit-life")
_s("personal_knowledge", "Personal knowledge & second brain", "data_ml", r"second brain|personal knowledge|knowledge graph|note search|bookmark manager|personal wiki", "/orbit-life")
_s("travel_local", "Travel & local planning", "life", r"travel plan|trip plan|itinerary|hotel search|flight search|local guide|restaurant finder|vacation plan", "/orbit-life")
_s("family_safe", "Family & kids-safe creation", "learning", r"kids stor|children stor|family safe|parental control|bedtime stor|kids learn|child safe", "/orbit-life")
_s("simulation_whatif", "Simulation & what-if modeling", "data_ml", r"simulation|what[- ]if|scenario model|monte carlo|forecast model|simulator", "/orbit-life")
_s("accessibility_tools", "Accessibility tools", "utility", r"accessibility|screen reader|alt text|color contrast|dyslexia|sign language|accessible", "/workbench")
# Feature/skill planets (Dec 23, 2026 — capability patterns researched
# across free + non-free AI apps, similar-not-exact original planets)
_s("remix_extend", "Remix, extend & cover", "voice_audio", r"remix|extend song|cover version|variation generat|restyle", "/mirrorforge")
_s("voice_emotion", "Voice emotion & direction", "voice_audio", r"voice emotion|emotional tts|voice direction|prosody|expressive voice", "/mirrorforge")
_s("spaced_repetition", "Flashcards & spaced repetition", "learning", r"flashcard|spaced repetition|anki|memory deck|recall practice", "/mirrorforge")
_s("brand_identity", "Brand identity systems", "design", r"brand identity|brand guidelines|style guide|brand voice|visual identity", "/mirrorforge")
_s("citation_trail", "Citations & source trail", "chat_llm", r"citation|source trail|bibliography|fact check|evidence table", "/mirrorforge")
_s("audio_mastering", "Stems & audio mastering", "voice_audio", r"mastering|stem split|vocal isolation|loudness|mixing console", "/mirrorforge")
_s("avatar_performance", "Avatar performance & talk scenes", "image", r"talking avatar|lip sync|avatar video|presenter avatar|digital presenter", "/mirrorforge")
_s("storyboard_direction", "Storyboard & shot direction", "video", r"storyboard|shot list|camera direction|scene breakdown|animatic", "/mirrorforge")
_s("virtual_world_quests", "Virtual worlds & quests", "games", r"virtual world|metaverse|quest world|avatar world|online world|game planet", "/starquest")
# Million-planet expansion skills (Dec 23, 2026 v27 — James: "Add
# more AI apps features and skills"): original taxonomy labels for
# capability patterns across AI apps/worlds, similar-not-exact.
_s("world_building", "World & planet building", "games", r"world build|planet build|world generat|terrain generat|biome|level editor", "/my-galaxy")
_s("quest_design", "Quest & mini-game design", "games", r"quest design|mini[- ]game|boss fight|reward system|game quest", "/starquest")
_s("citizen_brain_design", "Citizen & character brain design", "companions", r"npc brain|character brain|personality design|citizen ai|agent persona", "/haven")
_s("live_presence_social", "Live presence & social worlds", "companions", r"live presence|multiplayer|social world|party chat|guild|proximity chat", "/network")
_s("creator_marketplace", "Creator marketplace & publishing", "business", r"marketplace|sell creations|creator payout|publish and sell|one[- ]of[- ]one", "/creator-commission")
_s("deep_research_reports", "Deep research reports", "chat_llm", r"deep research|research report|literature review|evidence synthesis", "/search")
_s("media_restoration", "Media restoration & cleanup", "image", r"photo restor|media restor|denoise|deblur|old photo|image cleanup", "/media-editor")
_s("voice_acting", "Voice acting & character voices", "voice_audio", r"voice act|character voice|voice performance|dubbing|voice cast", "/voice")
_s("interactive_story", "Interactive stories & choices", "writing", r"interactive story|choice story|branching narrative|choose your own|visual novel", "/stories")
_s("data_storytelling", "Data storytelling & dashboards", "data_ml", r"data story|dashboard|data narrative|infographic|chart story", "/workbench")
_s("workflow_chaining", "Workflow chaining (Dreamweave)", "chat_llm", r"workflow chain|tool chain|pipeline builder|multi[- ]step ai|dreamweave", "/create")
_s("localization", "Multilingual localization", "writing", r"localization|localisation|multilingual|translate app|language pack", "/makers")
_s("safety_moderation", "Safety, moderation & trust", "utility", r"moderation|content safety|trust and safety|abuse detection|spam filter", "/real-tools")
_s("planet_economy", "Planet economy & credits design", "business", r"virtual economy|credit system|token economy|market design|pricing design", "/pricing")

CATEGORY_DEFAULT_SKILLS = {
    "image": ["text_to_image", "image_editing"],
    "video": ["text_to_video", "video_editing"],
    "voice_audio": ["text_to_speech", "music_generation"],
    "chat_llm": ["chat_assistant", "workflow_chaining"],
    "coding": ["code_generation"],
    "writing": ["writing"],
    "3d": ["model_3d"],
    "data_ml": ["data_analysis", "machine_learning"],
    "design": ["ui_design", "logo_branding"],
    "learning": ["tutoring_study"],
    "business": ["marketing_seo", "productivity"],
    "games": ["game_dev", "quest_design"],
    "utility": ["productivity"],
}

# Natural-language need -> skill ("I need to remove a background")
_NEED_PATTERNS = [
    (r"remove.*background|background.*remov|transparent", "background_removal"),
    (r"upscal|make.*(image|photo).*(bigger|sharper|hd)", "image_upscaling"),
    (r"clone.*voice|voice.*clone", "voice_cloning"),
    (r"transcri|speech to text|audio to text", "transcription"),
    (r"text to speech|read.*aloud|ai voice", "text_to_speech"),
    (r"summar", "summarization"),
    (r"translat", "translation"),
    (r"logo", "logo_branding"),
    (r"resume|cv\b", "resume_career"),
    (r"hashtag|social.*post", "social_media"),
    (r"subtitle|caption.*video", "captions_subtitles"),
    (r"3d model|make.*3d", "model_3d"),
    (r"make.*(song|music|beat)", "music_generation"),
    (r"make.*video|text to video", "text_to_video"),
    (r"make.*image|draw|picture of", "text_to_image"),
    (r"write.*code|code for|debug|fix.*bug", "code_generation"),
    (r"build.*(app|website|site)", "app_builder"),
    (r"research|find out|search the web", "research_search"),
    (r"flashcard|study|quiz", "tutoring_study"),
    (r"chat with.*(pdf|document)|knowledge base", "rag_knowledge"),
    (r"agent|automat", "agents_automation"),
    (r"grammar|proofread|rewrite", "grammar_editing"),
    (r"prompt", "prompt_engineering"),
    (r"qr code", "qr_codes"),
    (r"password|passphrase", "security_privacy"),
    (r"workout|fitness|diet", "health_fitness"),
    (r"email", "email_communication"),
    (r"presentation|slides", "presentation"),
    (r"podcast", "podcast"),
    (r"game", "game_dev"),
    (r"stock|crypto|trad", "finance_trading"),
    (r"companion|ai friend|character to talk", "companion_care"),
    (r"habit|journal|life plan|daily routine|my goals", "life_planning"),
    (r"meeting notes|action items", "meeting_intelligence"),
    (r"second brain|my notes|knowledge base of mine", "personal_knowledge"),
    (r"trip|travel|itinerary|vacation", "travel_local"),
    (r"kids|children|bedtime story|family", "family_safe"),
    (r"what if|simulate|simulation|scenario", "simulation_whatif"),
    (r"accessib|alt text|contrast|screen reader", "accessibility_tools"),
]


def tag_entry(name: str, keywords: str, category: str) -> list[str]:
    """Skill ids for one tool: keyword-signal matches first, then
    category defaults so coverage is 100% (honest: defaults are the
    category's core skills). Max 6 tags."""
    hay = f"{name} {keywords or ''}".lower()
    hits = [sid for sid, sk in SKILLS.items() if sk["pattern"].search(hay)]
    for sid in CATEGORY_DEFAULT_SKILLS.get(category, ["productivity"]):
        if sid not in hits:
            hits.append(sid)
    return hits[:6]


def skill_label(sid: str) -> str:
    sk = SKILLS.get(sid)
    return sk["label"] if sk else sid


def public_taxonomy() -> list[dict]:
    return [{"id": sk["id"], "label": sk["label"], "group": sk["group"],
             "in_app_surface": sk["in_app_surface"]}
            for sk in SKILLS.values()]


def skills_for_need(text: str) -> list[str]:
    """Route a plain-language need to skill ids (Gody/search/planner)."""
    t = (text or "").lower()
    out: list[str] = []
    for pattern, sid in _NEED_PATTERNS:
        if re.search(pattern, t) and sid not in out:
            out.append(sid)
    if not out:
        for sid, sk in SKILLS.items():
            if sk["pattern"].search(t):
                out.append(sid)
    return out[:4]


def valid_skill_ids(ids) -> list[str]:
    """Filter user/agent-supplied skill ids to the taxonomy (max 12)."""
    out = []
    for sid in ids or []:
        sid = str(sid).strip()
        if sid in SKILLS and sid not in out:
            out.append(sid)
    return out[:12]
