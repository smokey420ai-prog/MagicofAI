"""Brain Core (id ``brain``, #1) — the single front door for all app AI.

ONE BIG AI BRAIN — ninety-six numbered subsystems, one entry point, one
shared state (canon graph + knowledge base + NEXUS jobs + cost ledger +
KeyForge status, read/written through this module, no per-core state
stores), one shared verification rule (no code is "working" without a
passing test run; no artifact is "generated" without a real provider
call or an honestly labelled template build behind it).

THE MOTHERBOARD (core/motherboard.py) sits at the center: the shared
substrate (model gateway + smart routing, RAG + canon graph, long-term
memory, NEXUS jobs, KeyForge status, cost ledger, rules engine, the
2-hour cycle) holding the best free AI technology researched Dec 8,
2026. Every core below is its own self-contained module in
core/brain_cores/<core_id>.py, registered in the motherboard registry,
each with its own run() and its own code-building build_code().

ROSTER
 1  brain                  front door + router (this module)
 2  template               Template / Scaffold Synthesis engine (zero-key)
 3  multiagent             Multi-Agent Coding Pipeline engine (Gemini-gated)
 4  tdd_repair             Test-Driven Self-Repair Loop engine
 5  research               Research Core
 6  integration            Integration Core
 7  upgrade                Upgrade Core
 8  self_improvement       Self-Improvement Core
 9  self_evolving_healing  Self-Evolving + Self-Healing Core
10  universal_generation   Universal Generation Core
11  key_detector           Key Detector Core
12  code_gap_detector      Code Gap Detector Core
13  dependency_detector    Dependency Detector Core
14  performance_detector   Performance Detector Core
15  security_health_detector  Security + Health Detector Core
16  financial              Financial Core
17  business               Business Core
18  promoting              Promoting Core
19  tax                    Tax Core
20  paperwork_documents    Paperwork + Documents Core
21  crypto                 Crypto Core
22  speed                  Speed Core (Gemini free)
23  long_context           Long-Context Core (Gemini free)
24  local_models           Cloud Models Core (cloud network, no device)
25  openrouter             OpenRouter Core (free :free models)
26  voice                  Voice Core (browser speech / Kokoro / Edge TTS; Chatterbox retired)
27  vision                 Vision Core (Gemini cloud vision)
28  image_media            Image + Media Core (Pollinations / AI Horde / browser CPU WebM)
29  search_knowledge       Search + Knowledge Core (Tavily / local RAG)
30  automation_offline     Automation + Offline Core (zero-key)
31  payment                Payment Core (Stripe-only checkout, honest stub until keys)
32  withdrawal             Withdrawal Core (owner payouts, explicit approval per withdrawal)
33  speech_to_speech       Speech-to-Speech Core (faster-whisper / Kokoro / Edge TTS)
34  avatar_maker           AI Avatar Maker Core
35  character_maker        Character Maker Core (full sheets, 14-effect library)
36  model_3d_maker         3D Model Maker Core (procedural Three.js / fal.ai)
37  cartoon_maker          Cartoon Maker Core (Pollinations frames + browser CPU WebM)
38  voice_maker            Voice Maker Core (browser speech / Kokoro / Edge TTS)
39  app_website_maker      App + Website Maker Core (scaffolds + proof pipeline)
40  tv_movie_maker         TV Show + Movie Maker Core (17-stage pipeline)
41  episode_maker          Episode Maker Core (episodes / scenes tables)
42  audiobook_maker        Audiobook Maker Core (Kokoro / Edge TTS narration)
43  comic_audiobook_maker  Comic Audiobook Maker Core (panels + narration)
44  moving_picture_book_maker  Moving Picture Book Maker Core (pages + Ken Burns + audio)
45  novel_builder          Novel Builder Core (Gemini + RAG/canon)
46  api_maker              API Maker Core (routers + generated tests, run)
47  ui_maker               UI Maker Core (Galaxy theme)
48  companion_maker        Companion Maker Core (personality + voice + memory)
49  combiner               Combiner Core (any tool/core/feature/media + any other)
50  world_building         World Building Core (geography, factions, timeline, canon)
51  security_copyright     Security + Copyright Core (locks down + watermarks + licenses)
52  social_media           Social Media Core (in-app page + linked-platform shares)
53  publishing             Publishing Core (draft → review → publish, approval-gated external)
54  app_connector          App Connector Core (discovers / proposes / links apps via KeyForge)
55  universal_creation     Universal Creation Orchestration Core (GOD AI multi-department plans)
56  gpu_cloud_catalog      CPU Compute Core (CPU-first, no GPU required; legacy id kept)
57  quality_assurance        Quality Assurance Core
58  data_analytics           Data & Analytics Core
59  seo_discovery            SEO & Discovery Core
60  accessibility            Accessibility Core
61  localization             Localization Core
62  game_maker               Game Maker Core
63  music_maker              Music Maker Core
64  knowledge_graph          Knowledge Graph Core
65  agent_orchestration      Agent Orchestration Core
66  tool_graph               Tool Graph Core (250,153 app/tool planets: 200,614 inside + 49,539 launch)
67  search_synthesis         Search Synthesis Core
68  workflow_composition     Workflow Composition Core
69  provider_health_quota    Provider Health & Quota Core
70  learning_eval            Learning & Eval Core (privacy-safe)
71  quality_safety_filter    Quality & Safety Filter Core
72  recommendation           Recommendation Core
73  vr_presence              VR Presence Core (bounded)
74  locomotion_comfort       Locomotion & Comfort Core (bounded)
75  avatar_embodiment        Avatar Embodiment Core (bounded)
76  companion_orchestration  Companion Orchestration Core (bounded)
77  planet_walkthrough       Planet Walk-Through Core (bounded)
78  royale_arena             Magic Royale Arena Core (bounded)
79  spatial_audio            Spatial Audio Core (bounded)
80  haptics_feedback         Haptics & Feedback Core (bounded)
81  first_person_camera      First-Person Camera Core (bounded)
82  block_safety             Block & Safety Core (bounded)
83  onboarding_guide         Onboarding Guide Core (bounded)
84  owner_menu               Owner Menu Core (bounded)
85  phone_controls           Phone Controls Core (bounded)
86  living_face_expression   Living Face & Expression Core (bounded)
87  wardrobe_outfit          Wardrobe & Outfit Core (bounded)
88  citizen_life             Citizen Life Core (bounded)
89  quest_moons_arc          Quest & Three Hidden Moons Core (bounded)
90  wrist_starphone          Wrist Starphone Core (bounded)
91  sector_map_navigation    Sector Map & Navigation Core (bounded)
92  ship_garage_travel       Ship & Garage Travel Core (bounded)
93  hud_vitals               HUD & Vitals Core (bounded)
94  world_weather_daynight   World Weather & Day-Night Core (bounded)
95  cloud_cpu_orchestration  Cloud CPU Orchestration Core (bounded)
96  database_systems_orchestration  Database & Systems Orchestration Core (bounded)

v45 (Dec 28, 2026): cores 73-96 are real_bounded — deterministic
checklist/report cores; their live surfaces execute in the web client
/ existing services and are never claimed as backend execution. The
96 subsystems partition across four motherboards (Perception/
Embodiment, World/Planets, Agents/Social, Economy/Ops; 24 each, see
core/motherboard.py MOTHERBOARDS) under this one Brain Core,
orchestrating existing cloud free/keyless CPU servers, Neon database
and systems — no GPU, no new server/database, owner-only internals,
Sovereign unchanged. Honest counts: 60 real_function + 36
real_bounded = 96 (see core/brain_knowledge.py core_registry_truth).

WHAT IT CAN DO WITH ZERO KEYS: templates, rules, planning, local
intelligence, RAG, paper trading, offline automation, Pollinations
images, local calculators/converters, the 2-hour self-update cycle's
detection half.

WHAT EACH KEY UNLOCKS (free tiers researched Dec 8–10, 2026 — see
docs/INTELLIGENCE-SOURCES.md §17/§20; limits are quoted as published and
re-checked at runtime, never hard-coded as permanent):
- Gemini (free, no card): real text generation — the speed path — plus
  long context (up to 1M tokens) + vision. (Dec 10, 2026: Groq dropped
  entirely per owner direction. Routing is non-Google/keyless first
  — Cloudflare/OpenRouter, then Kilo/Pollinations/browser CPU — with
  Gemini last and labelled, never the default or sole brain.)
  Catch: free-tier prompts may be used to improve Google products.
- Tavily (1,000 free credits/mo): live web research.
- Cloud Network only: all models run in the cloud; no device needs to be connected.
- OpenRouter (free :free models, 20/min, 50/day): model variety. The
  1,000/day level costs a one-time $10 top-up — NOT spent by this build.
- fal.ai / ElevenLabs (paid-only): image/video/3D and voice.

WHEN SOMETHING IS UNAVAILABLE the brain says so clearly and offers the
next setup step — it NEVER fakes a result.

HONEST LIMIT: the 2-hour self-update cycle runs only while the app is
running — it cannot run while the app is off, because the app is local
and not deployed.
"""
from __future__ import annotations

import datetime as dt
import re
import uuid

import db_models as m
from core import agent_factory, agents as workforce
from core import brain_automation, brain_business, brain_crypto, brain_cycle
from core import brain_engines, brain_financial
from core.config import env_or_setting
from core.brain_cores import META as _CORE_MODULE_META
from core.brain_cores import MODULES as _BRAIN_CORE_MODULES
from core import brain_generation, brain_healing, brain_image_media
from core import brain_integration, brain_local_models, brain_long_context
from core import brain_openrouter, brain_paperwork, brain_payment, brain_promoting
from core import brain_research, brain_search_knowledge, brain_self_improvement
from core import brain_speed, brain_tax, brain_upgrade, brain_vision, brain_voice
from core import brain_withdrawal
from core import gateway, keyforge, motherboard, nexus, rd_agents
from core import upgrade_proposals as up
from sqlalchemy.orm import Session

# --------------------------------------------------------------------------
# Roster registries
# --------------------------------------------------------------------------

ENGINE_META = {
    "template": {"number": 2, "name": "Template / Scaffold Synthesis",
                 "method": "deterministic parameterized generation from verified templates",
                 "key_required": None},
    "multiagent": {"number": 3, "name": "Multi-Agent Coding Pipeline",
                   "method": "planner → architect → coder → reviewer → tester over the model gateway",
                   "key_required": "gemini"},
    "tdd_repair": {"number": 4, "name": "Test-Driven Self-Repair Loop",
                   "method": "generate → test → diagnose → patch → re-test until green or the 5-iteration cap",
                   "key_required": None},
}

CORE_META = {
    "research": (5, "Research Core", "researches web / codebase / libraries, then codes from what it learned", "tavily (optional)", None),
    "integration": (6, "Integration Core", "works on the app, coordinates the other cores, resolves conflicts", None, None),
    "upgrade": (7, "Upgrade Core", "updates and upgrades the app, the other cores, and itself", None, None),
    "self_improvement": (8, "Self-Improvement Core", "better prompts, routing, evals, code via R&D + Evolution", None, None),
    "self_evolving_healing": (9, "Self-Evolving + Self-Healing Core", "evolves capabilities, heals breakage via Self-Repair", None, None),
    "universal_generation": (10, "Universal Generation Core", "generates anything and everything via the model gateway", "gemini (optional)", None),
    "key_detector": (11, "Key Detector Core", "finds missing/unhealthy API keys and integrations", None, None),
    "code_gap_detector": (12, "Code Gap Detector Core", "finds missing, broken, or incomplete code", None, None),
    "dependency_detector": (13, "Dependency Detector Core", "finds outdated dependencies and safe upgrades", None, None),
    "performance_detector": (14, "Performance Detector Core", "finds slow real-time paths with measurements", None, None),
    "security_health_detector": (15, "Security + Health Detector Core", "finds security and health gaps", None, None),
    "financial": (16, "Financial Core", "revenue, ledger, costs, budgets, payouts, reports (no refunds — all sales final)", None, None),
    "business": (17, "Business Core", "business services, customers, orders, fulfillment", None, None),
    "promoting": (18, "Promoting Core", "promotion drafts, campaigns, calendar, social content", None, None),
    "tax": (19, "Tax Core", "tax summaries, estimates, deductions, prepared filings", None, None),
    "paperwork_documents": (20, "Paperwork + Documents Core", "generates, fills, and signs routine paperwork", None, None),
    "crypto": (21, "Crypto Core", "paper trading, cloud-mining scaffolding, pools, tracking, investing research", None, None),
    "speed": (22, "Speed Core", "fastest free inference via Gemini Flash + response caching", "gemini",
              {"provider": "gemini", "limit": "Gemini free tier (Flash): fast, no card; limits per project in AI Studio (published Dec 2026 — re-check; limits change)"}),
    "long_context": (23, "Long-Context Core", "Gemini free tier: Flash/Flash-Lite, up to 1M-token context", "google_ai",
                     {"provider": "google_ai", "limit": "Flash / Flash-Lite, up to 1M-token context, per-model quotas, no card (published Dec 2026 — re-check; limits change)",
                      "catch": "Free-tier prompts may be used by Google to improve its products."}),
    "local_models": (24, "Cloud Models Core", "cloud open models via OpenRouter/Cloudflare/Gemini — no device connected", None,
                     {"provider": "cloud_network", "limit": "Cloud free tiers; no local server or device required."}),
    "openrouter": (25, "OpenRouter Core", "free-model variety: one key for many :free models", "openrouter",
                   {"provider": "openrouter", "limit": "Free models (:free): 20 req/min, 50 req/day. 1,000/day only after a one-time $10 top-up — NOT spent by this build (published Dec 2026 — re-check; limits change)."}),
    "voice": (26, "Voice Core", "free voice: browser speech + Kokoro + faster-whisper + Edge TTS (Chatterbox retired Aug 2026)", None,
              {"provider": "browser_speech/kokoro/edge_tts", "limit": "Browser speech: keyless, on-device TTS. Kokoro: offline, commercial-safe. Edge TTS: free, no key, 400+ voices, commercial status uncertain. Chatterbox retired — do not build on it."}),
    "vision": (27, "Vision Core", "free cloud vision: Gemini free-tier", "google_ai",
               {"provider": "google_ai", "limit": "Gemini free tier: 2.5 Flash vision, per-model quotas (published Dec 2026 — re-check; limits change)."}),
    "image_media": (28, "Image + Media Core", "free media: Pollinations + AI Horde + browser CPU Canvas/WebM motion + CC audio sources", None,
                    {"provider": "pollinations", "limit": "Free image generation, no key, no account (published Dec 2026 — re-check; limits change)."}),
    "search_knowledge": (29, "Search + Knowledge Core", "free research: Tavily free credits + local RAG", "tavily",
                         {"provider": "tavily", "limit": "1,000 free credits/month, no card (published Dec 2026 — re-check; limits change)."}),
    "automation_offline": (30, "Automation + Offline Core", "zero-key non-AI intelligence: rules, planning, calculators, offline PWA", None,
                           {"provider": "none", "limit": "Zero keys, no connection — always available."}),
    "payment": (31, "Payment Core", "subscription checkout ($5 Starter / $10 Creator / $20 Pro / $50 Studio / $70 Universe (all features) / $100 Multiverse (all features + most credits/lowest costs/highest caps), 7-day trial), billing, receipts, failed-payment retries", "stripe",
                {"provider": "stripe", "limit": "Stripe: pay-per-transaction fees; no free tier for charges. Honest stub until real keys are supplied."}),
    "withdrawal": (32, "Withdrawal Core", "owner withdraws earnings via the Stripe business account / business debit card — explicit approval per withdrawal, queued until credentials exist", "stripe",
                   {"provider": "stripe", "limit": "Payouts via Stripe only (business account daily settlement + debit card); queued until real payout credentials exist."}),
}

# Cores 33-96: metadata comes from each core's own module (the
# motherboard registry) so the roster can never drift from the modules.
for _cid in ("speech_to_speech", "avatar_maker", "character_maker", "model_3d_maker",
             "cartoon_maker", "voice_maker", "app_website_maker", "tv_movie_maker",
             "episode_maker", "audiobook_maker", "comic_audiobook_maker",
             "moving_picture_book_maker", "novel_builder", "api_maker", "ui_maker",
             "companion_maker", "combiner", "world_building", "security_copyright",
             "social_media", "publishing", "app_connector", "universal_creation", "gpu_cloud_catalog",
             "quality_assurance", "data_analytics", "seo_discovery", "accessibility", "localization", "game_maker", "music_maker", "knowledge_graph", "agent_orchestration",
             "tool_graph", "search_synthesis", "workflow_composition", "provider_health_quota", "learning_eval", "quality_safety_filter", "recommendation",
             "vr_presence", "locomotion_comfort", "avatar_embodiment", "companion_orchestration", "planet_walkthrough", "royale_arena", "spatial_audio", "haptics_feedback", "first_person_camera", "block_safety", "onboarding_guide", "owner_menu", "phone_controls", "living_face_expression", "wardrobe_outfit", "citizen_life", "quest_moons_arc", "wrist_starphone", "sector_map_navigation", "ship_garage_travel", "hud_vitals", "world_weather_daynight", "cloud_cpu_orchestration", "database_systems_orchestration"):
    _mm = _CORE_MODULE_META[_cid]
    CORE_META[_cid] = (_mm["number"], _mm["name"], _mm["method"],
                       _mm["key_required"], _mm.get("free_tier"))

CORE_RUNNERS = {core_id: mod.run for core_id, mod in _BRAIN_CORE_MODULES.items()}

# kind (task) -> core id. "paperwork" routes to paperwork_documents; "self_healing" to self_evolving_healing; "generation" to universal_generation.
KIND_TO_CORE = {core_id: core_id for core_id in _BRAIN_CORE_MODULES}
KIND_TO_CORE.update({"self_healing": "self_evolving_healing",
                     "generation": "universal_generation",
                     "paperwork": "paperwork_documents"})

# Chain stages, in order: research -> generation -> code -> integration -> upgrade.
_CHAIN_WORDS = (
    ("research", ("research", "find out", "investigate", "look up")),
    ("universal_generation", ("generate", "make a", "create a story", "create an image", "create a video")),
    ("template", ("build", "code", "api route", "page", "component", "model", "scaffold")),
    ("integration", ("integrate", "connect", "wire", "hook up")),
    ("upgrade", ("upgrade", "update the app", "improve the app")),
)

_NUMBER_WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
                 "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10}
_CHILD_CAP_PER_TASK = 3


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


# --------------------------------------------------------------------------
# classify / plan / route
# --------------------------------------------------------------------------

def classify(prompt: str, kind_hint: str | None = None) -> dict:
    """Classify a request: kind, confidence, intent, department."""
    if kind_hint:
        return {"kind": kind_hint, "confidence": 1.0, "intent": kind_hint, "department": "code"}
    lowered = prompt.lower()
    if re.search(r"\bcreate\b.*\bagent", lowered) or "build-agent" in lowered or "build an agent" in lowered:
        return {"kind": "build-agent", "confidence": 0.95, "intent": "build-agent", "department": "code"}
    if any(w in lowered for w in ("research", "find out", "investigate", "look up", "what is", "compare")):
        return {"kind": "research", "confidence": 0.8, "intent": "research", "department": "research"}
    if any(w in lowered for w in ("upgrade", "update the app", "keep current")):
        return {"kind": "upgrade", "confidence": 0.85, "intent": "upgrade", "department": "code"}
    if any(w in lowered for w in ("integrate", "connect", "wire")):
        return {"kind": "integration", "confidence": 0.8, "intent": "integration", "department": "code"}
    if any(w in lowered for w in ("withdraw", "withdrawal")):
        return {"kind": "withdrawal", "confidence": 0.9, "intent": "withdrawal", "department": "finance"}
    if any(w in lowered for w in ("payout", "refund", "revenue", "ledger", "budget", "financial", "money")):
        return {"kind": "financial", "confidence": 0.85, "intent": "financial", "department": "finance"}
    if any(w in lowered for w in ("checkout", "subscribe", "subscription", "billing", "receipt", "proration", "cancel subscription")):
        return {"kind": "payment", "confidence": 0.85, "intent": "payment", "department": "finance"}
    if any(w in lowered for w in ("order", "fulfill", "service", "customer")):
        return {"kind": "business", "confidence": 0.8, "intent": "business", "department": "business"}
    if any(w in lowered for w in ("promot", "campaign", "social post", "advertis")):
        return {"kind": "promoting", "confidence": 0.85, "intent": "promoting", "department": "marketing"}
    if any(w in lowered for w in ("tax", "deduction")):
        return {"kind": "tax", "confidence": 0.85, "intent": "tax", "department": "finance"}
    if any(w in lowered for w in ("sign", "paperwork", "document", "sheet")):
        return {"kind": "paperwork", "confidence": 0.8, "intent": "paperwork", "department": "operations"}
    if any(w in lowered for w in ("crypto", "bitcoin", "btc", "toshi", "mining", "paper trade", "pool")):
        return {"kind": "crypto", "confidence": 0.85, "intent": "crypto", "department": "finance"}
    # Maker cores 33-54 (kind == core id). Checked before the generic
    # speed/voice/image branches so a specific maker wins over a generic one.
    if any(w in lowered for w in ("speech-to-speech", "speech to speech", "talk to me like a human")):
        return {"kind": "speech_to_speech", "confidence": 0.85, "intent": "speech_to_speech", "department": "media"}
    if "avatar" in lowered:
        return {"kind": "avatar_maker", "confidence": 0.85, "intent": "avatar_maker", "department": "media"}
    if any(w in lowered for w in ("character", "character sheet")):
        return {"kind": "character_maker", "confidence": 0.85, "intent": "character_maker", "department": "media"}
    if any(w in lowered for w in ("3d model", "three.js", "threejs", "3d")):
        return {"kind": "model_3d_maker", "confidence": 0.85, "intent": "model_3d_maker", "department": "media"}
    if "cartoon" in lowered:
        return {"kind": "cartoon_maker", "confidence": 0.85, "intent": "cartoon_maker", "department": "media"}
    if any(w in lowered for w in ("voice maker", "make a voice", "create a voice", "build a voice", "character voice")):
        return {"kind": "voice_maker", "confidence": 0.85, "intent": "voice_maker", "department": "media"}
    if any(w in lowered for w in ("app maker", "website maker", "build an app", "build a website", "make an app", "make a website")):
        return {"kind": "app_website_maker", "confidence": 0.85, "intent": "app_website_maker", "department": "code"}
    if any(w in lowered for w in ("tv show", "movie maker", "make a movie", "make a tv show", "film")):
        return {"kind": "tv_movie_maker", "confidence": 0.85, "intent": "tv_movie_maker", "department": "media"}
    if "episode" in lowered:
        return {"kind": "episode_maker", "confidence": 0.85, "intent": "episode_maker", "department": "media"}
    if "audiobook" in lowered:
        return {"kind": "audiobook_maker", "confidence": 0.85, "intent": "audiobook_maker", "department": "media"}
    if any(w in lowered for w in ("comic audiobook", "comic book")):
        return {"kind": "comic_audiobook_maker", "confidence": 0.85, "intent": "comic_audiobook_maker", "department": "media"}
    if any(w in lowered for w in ("picture book", "moving picture")):
        return {"kind": "moving_picture_book_maker", "confidence": 0.85, "intent": "moving_picture_book_maker", "department": "media"}
    if "novel" in lowered:
        return {"kind": "novel_builder", "confidence": 0.85, "intent": "novel_builder", "department": "media"}
    if any(w in lowered for w in ("api maker", "build an api", "make an api", "create an api", "api route")):
        return {"kind": "api_maker", "confidence": 0.85, "intent": "api_maker", "department": "code"}
    if any(w in lowered for w in ("ui maker", "build a ui", "user interface", "make a ui")):
        return {"kind": "ui_maker", "confidence": 0.85, "intent": "ui_maker", "department": "code"}
    if "companion" in lowered:
        return {"kind": "companion_maker", "confidence": 0.85, "intent": "companion_maker", "department": "media"}
    if any(w in lowered for w in ("combine", "combined", "merge")):
        return {"kind": "combiner", "confidence": 0.8, "intent": "combiner", "department": "code"}
    if any(w in lowered for w in ("world building", "build a world", "create a world", "make a world")):
        return {"kind": "world_building", "confidence": 0.85, "intent": "world_building", "department": "media"}
    if any(w in lowered for w in ("copyright", "watermark", "protect from copying", "security copyright")):
        return {"kind": "security_copyright", "confidence": 0.85, "intent": "security_copyright", "department": "operations"}
    if any(w in lowered for w in ("social media", "make a post", "post to", "share to", "follow")):
        return {"kind": "social_media", "confidence": 0.85, "intent": "social_media", "department": "media"}
    if "publish" in lowered:
        return {"kind": "publishing", "confidence": 0.85, "intent": "publishing", "department": "media"}
    if any(w in lowered for w in ("app connector", "connect an app", "link an app", "connect apps", "link apps")):
        return {"kind": "app_connector", "confidence": 0.85, "intent": "app_connector", "department": "operations"}
    if any(w in lowered for w in ("fast", "speed", "latency", "quick")):
        return {"kind": "speed", "confidence": 0.7, "intent": "speed", "department": "code"}
    if any(w in lowered for w in ("long document", "long context", "1m context", "big document")):
        return {"kind": "long_context", "confidence": 0.75, "intent": "long_context", "department": "research"}
    if any(w in lowered for w in ("ollama", "local model", "cloud model", "cloud network")):
        return {"kind": "local_models", "confidence": 0.9, "intent": "local_models", "department": "code"}
    if "openrouter" in lowered:
        return {"kind": "openrouter", "confidence": 0.9, "intent": "openrouter", "department": "code"}
    if any(w in lowered for w in ("voice", "speak", "narrat", "transcrib", "tts", "stt")):
        return {"kind": "voice", "confidence": 0.8, "intent": "voice", "department": "media"}
    if any(w in lowered for w in ("vision", "analyse image", "analyze image", "ocr", "screenshot")):
        return {"kind": "vision", "confidence": 0.8, "intent": "vision", "department": "media"}
    if any(w in lowered for w in ("image", "picture", "video", "media", "poster")):
        return {"kind": "image_media", "confidence": 0.8, "intent": "image_media", "department": "media"}
    if any(w in lowered for w in ("search", "knowledge", "citation")):
        return {"kind": "search_knowledge", "confidence": 0.75, "intent": "search_knowledge", "department": "research"}
    if any(w in lowered for w in ("calculate", "convert", "offline", "automate", "rule")):
        return {"kind": "automation_offline", "confidence": 0.75, "intent": "automation_offline", "department": "operations"}
    if any(w in lowered for w in ("improve yourself", "self-improv", "better prompt", "better routing")):
        return {"kind": "self_improvement", "confidence": 0.8, "intent": "self_improvement", "department": "code"}
    if any(w in lowered for w in ("heal", "broken", "failing job", "repair")):
        return {"kind": "self_healing", "confidence": 0.8, "intent": "self_healing", "department": "code"}
    if any(w in lowered for w in ("generate", "story", "episode", "game", "character", "world")):
        return {"kind": "generation", "confidence": 0.75, "intent": "generation", "department": "media"}
    if any(w in lowered for w in ("build", "create", "code", "api", "route", "page", "component", "fix")):
        return {"kind": "code", "confidence": 0.8, "intent": "code", "department": "code"}
    if "?" in prompt or any(w in lowered for w in ("help", "how", "what", "why")):
        return {"kind": "help", "confidence": 0.6, "intent": "help", "department": "general"}
    return {"kind": "other", "confidence": 0.4, "intent": "other", "department": "general"}


def detect_chain(prompt: str) -> list[str]:
    """Ordered subsystem chain for a multi-core request, in stage order
    research → generation → code → integration → upgrade."""
    lowered = prompt.lower()
    chain: list[str] = []
    for stage, words in _CHAIN_WORDS:
        if any(w in lowered for w in words):
            chain.append(stage)
    return chain


def plan(db: Session, user: m.User, prompt: str) -> dict:
    """Plan a request with the SUPER AI planning contract (goal,
    requirements, tasks + dependencies, acceptance criteria, tools /
    permissions, risk class, budget estimate, approval checkpoints)."""
    plan_row = nexus.create_plan(db, user, prompt)
    return nexus.plan_out(plan_row)


def route(plan_dict: dict, kind: str, engine: str | None) -> dict:
    """Pick the subsystem for a planned task."""
    if kind in KIND_TO_CORE:
        return {"subsystem": KIND_TO_CORE[kind], "type": "core"}
    if kind == "code":
        return {"subsystem": engine or "auto", "type": "engine"}
    if kind == "create":
        return {"subsystem": "workforce", "type": "engine"}
    if kind == "build-agent":
        return {"subsystem": "agent_factory", "type": "engine"}
    if kind in ("help", "other"):
        return {"subsystem": "assistant", "type": "engine"}
    return {"subsystem": "assistant", "type": "engine"}


def ground(db: Session, user: m.User, message: str) -> dict:
    """Ground a chat message through the assistant brain (lazy import —
    avoids an import cycle with assistant_brain)."""
    from core import assistant_brain
    return assistant_brain.ground(db, user, message)


def verify(result: dict) -> str:
    """Check a run result against the shared verification rule."""
    verification = result.get("verification", "pending")
    if verification == "verified-green":
        return "verified-green"
    if verification in ("needs_setup", "unverified", "failed-with-details", "pending"):
        return verification
    return "unverified"


def report(task: m.BrainTask) -> dict:
    return task.report or {"summary": "", "done": [], "missing": []}

# --------------------------------------------------------------------------
# Task lifecycle
# --------------------------------------------------------------------------

def _progress(db: Session, job: m.NexusTask | None, message: str, status: str = "note") -> None:
    if job is None:
        return
    db.add(m.TaskEvent(task_id=job.id, event_type="progress", actor="brain", detail={"message": message, "status": status}))
    db.commit()


def _key_present_for_core(db: Session, core_id: str) -> bool:
    if core_id == "speed":
        # Provider-agnostic speed path (Dec 10, 2026): any one of Gemini,
        # Cloudflare Workers AI, or OpenRouter being configured is enough.
        from core import brain_speed as _speed
        return bool(_speed.speed_providers_ready(db))
    if core_id == "long_context":
        # Gemini free tier — reached through the motherboard, never a
        # direct adapter import (one brain, one provider registry).
        return motherboard.provider_configured(db, "gemini")
    if core_id == "local_models":  # Cloud Models Core (cloud network only)
        return any(motherboard.provider_configured(db, p)
                   for p in ("openrouter", "cloudflare_workers_ai", "gemini"))
    if core_id == "openrouter":
        return bool(env_or_setting("OPENROUTER_API_KEY")) or brain_engines.keyforge_available(db, "openrouter")
    if core_id == "research":
        return rd_agents.tavily_configured()
    if core_id == "search_knowledge":
        return rd_agents.tavily_configured()
    if core_id in ("voice", "vision"):
        from core import vision as vision_mod
        from core import voice as voice_mod
        if core_id == "voice":
            s = voice_mod.voice_status()
            return bool(s.get("tts_connected") or s.get("stt_connected"))
        return bool(vision_mod.vision_status().get("vision_connected"))
    if core_id == "universal_generation":
        return brain_engines.gemini_key_present(db)
    if core_id == "payment":
        from core import brain_payment
        return not brain_payment.payment_status(db)["stub"]
    if core_id == "withdrawal":
        from core import brain_withdrawal
        return brain_withdrawal.payout_credentials_available(db)["any"]
    return True


def _free_tier_for_core(core_id: str) -> dict | None:
    meta = CORE_META.get(core_id)
    if not meta:
        return None
    published = meta[4]
    if published is None:
        return None
    # Prefer the live KeyForge catalog pricing_terms when a provider maps.
    provider = published.get("provider")
    live = None
    if provider:
        for entry in keyforge.CATALOG:
            if entry.get("provider") == provider:
                live = entry.get("pricing_terms")
                break
    out = dict(published)
    if live:
        out["limit"] = live
    out["source"] = "KeyForge catalog / provider status at runtime; published limits change often — re-check provider docs."
    return out


def core_status(db: Session) -> list[dict]:
    # Dec 24, 2026 brain save/upgrade: every core carries its truth
    # label (real-function vs real-but-bounded, provider/approval
    # gated) with evidence — "available" alone never claims more than
    # the code does. See core/brain_knowledge.py core_truth().
    from core import brain_knowledge as _bk
    out: list[dict] = []
    for core_id, (number, name, method, key_required, _free) in CORE_META.items():
        present = _key_present_for_core(db, core_id)
        if key_required and not present:
            status = "needs_setup"
        else:
            status = "available"
        last = brain_engines.last_verification(db, "core", core_id)
        if last and last["result"] == "failed-with-details":
            status = "degraded"
        out.append({
            "id": core_id, "number": number, "name": name, "method": method,
            "status": status, "key_required": key_required, "key_present": present,
            "last_verification": last,
            "free_tier": _free_tier_for_core(core_id),
            "motherboard": motherboard.board_for_core(core_id),
            "truth": _bk.core_truth(core_id),
        })
    return out


def engines_status(db: Session) -> list[dict]:
    return brain_engines.engine_status(db)


def overview(db: Session) -> dict:
    from core import brain_knowledge as _bk
    _truth = _bk.core_registry_truth()
    return {
        "brain": {"id": "brain", "number": 1, "name": "Brain Core",
                  "method": "front door + router: classifies, plans, routes, verifies, reports",
                  "status": "available", "key_required": None, "key_present": True,
                  "truth": _bk.core_truth("brain"),
                  "last_verification": brain_engines.last_verification(db, "core", "brain")},
        "engines": engines_status(db),
        "cores": core_status(db),
        # Brain save Dec 24, 2026: recorded current state + registry
        # truth counts (owner surface only — brain overview is
        # require_owner; Gody/users never see this block).
        "knowledge": _bk.summary(),
        "registry_truth": {
            "total_subsystems": _truth["total_subsystems"],
            "numbers_1_to_72_complete": _truth["numbers_1_to_72_complete"],
            "numbers_1_to_96_complete": _truth["numbers_1_to_96_complete"],
            "motherboard_count": len(motherboard.MOTHERBOARDS),
            "by_implementation": _truth["by_implementation"],
            "by_activation": _truth["by_activation"],
            "planned_dormant": _truth["planned_dormant"],
        },
        "motherboards": motherboard.motherboards_status(),
        "parallel": __import__("core.brain_parallel", fromlist=["status"]).status(),
    }


def task_out(task: m.BrainTask) -> dict:
    return {
        "id": str(task.id), "prompt": task.prompt, "kind": task.kind,
        "engine": task.engine, "status": task.status, "verification": task.verification,
        "created_at": task.created_at.isoformat() if task.created_at else None,
        "plan_id": str(task.plan_id) if task.plan_id else None,
        "nexus_job_id": str(task.nexus_job_id) if task.nexus_job_id else None,
    }


def _engine_run_out(run: m.BrainEngineRun, artifacts: list[dict]) -> dict:
    return {
        "engine": run.engine, "method": run.method, "iterations": run.iterations,
        "tests": run.tests or [], "verification": run.verification,
        "artifacts": artifacts, "status": run.status,
        "detail": run.detail or {},
        "started_at": run.started_at.isoformat() if run.started_at else None,
        "finished_at": run.finished_at.isoformat() if run.finished_at else None,
    }


def _core_run_out(run: m.BrainCoreRun) -> dict:
    return {
        "core": run.core, "method": run.method, "steps": run.steps or [],
        "iterations": run.iterations, "tests": run.tests or [],
        "verification": run.verification, "artifacts": (run.detail or {}).get("artifacts", []),
        "status": run.status, "detail": run.detail or {},
        "started_at": run.started_at.isoformat() if run.started_at else None,
        "finished_at": run.finished_at.isoformat() if run.finished_at else None,
    }


def task_detail_out(db: Session, task: m.BrainTask) -> dict:
    out = task_out(task)
    plan = db.get(m.SuperPlan, task.plan_id) if task.plan_id else None
    out["plan"] = nexus.plan_out(plan) if plan else None
    job = db.get(m.NexusTask, task.nexus_job_id) if task.nexus_job_id else None
    jobs = []
    if job is not None:
        events = (db.query(m.TaskEvent).filter(m.TaskEvent.task_id == job.id)
                  .order_by(m.TaskEvent.created_at).all())
        jobs.append({**nexus.task_out(job),
                     "progress_events": [{"event_type": e.event_type,
                                          "detail": e.detail,
                                          "created_at": e.created_at.isoformat() if e.created_at else None}
                                         for e in events]})
    out["jobs"] = jobs
    engine_runs = (db.query(m.BrainEngineRun).filter(m.BrainEngineRun.task_id == task.id)
                   .order_by(m.BrainEngineRun.started_at).all())
    out["engine_runs"] = []
    for run in engine_runs:
        # Nested template builds done inside a core are not top-level
        # engine stages — their artifacts live in the core's detail.
        if (run.detail or {}).get("nested"):
            continue
        artifacts = (db.query(m.BrainCodeArtifact).filter(m.BrainCodeArtifact.engine_run_id == run.id).all())
        out["engine_runs"].append(_engine_run_out(run, [
            {"path": a.path, "language": a.language, "verification": a.verification,
             "content": a.content} for a in artifacts]))
    core_runs = (db.query(m.BrainCoreRun).filter(m.BrainCoreRun.task_id == task.id)
                 .order_by(m.BrainCoreRun.started_at).all())
    out["core_runs"] = [_core_run_out(r) for r in core_runs]
    out["report"] = report(task)
    # Per-kind sections, merged from the latest core run detail.
    for run in core_runs:
        detail = run.detail or {}
        # Section keys derive from the registry (all core ids +
        # legacy aliases) so new cores can never drift out.
        for key in (*CORE_META, "self_healing", "generation",
                    "paperwork"):
            if key in detail:
                out[key] = detail[key]
        if "publishing" in detail:
            out["publishing"] = detail["publishing"]
    return out


def create_brain_task(db: Session, user: m.User, *, prompt: str, kind: str | None = None,
                      engine: str | None = None, scope: str = "project",
                      project_id: str | None = None,
                      idempotency_key: str | None = None) -> m.BrainTask:
    """Create a brain task: SUPER AI plan + durable NEXUS job + BrainTask
    (status ``queued``). Resubmits with the same idempotency key return
    the existing task — no duplicate execution."""
    if idempotency_key:
        existing = (db.query(m.BrainTask)
                    .filter(m.BrainTask.user_id == user.id,
                            m.BrainTask.idempotency_key == idempotency_key).first())
        if existing is not None:
            return existing
    classified = classify(prompt, kind_hint=kind)
    kind = kind or classified["kind"]
    engine = engine or "auto"
    chain = detect_chain(prompt)
    if not chain:
        routed = route({}, kind, engine)
        chain = [routed["subsystem"]]
    else:
        # An explicit kind names its core — the chain must include it.
        # (Without this, a prompt whose words trigger a chain stage
        # silently dropped the requested core, e.g. "connect" routing
        # an app_connector task to the Integration core only.)
        # Engine kinds are left to the chain words / route fallback.
        target = route({}, kind, engine)["subsystem"]
        if target in CORE_META and target not in chain:
            chain.append(target)
    if engine in ENGINE_META:
        # A pinned engine (e.g. POST /v1/brain/engines/{engine}/build)
        # is the engine stage of this task: replace any engine the
        # prompt words detected with the pinned one, keeping core
        # stages in order. (Without this, "Repair this code" pinned
        # to tdd_repair ran the template engine instead — "code" is a
        # template chain word.)
        chain = [engine] + [s for s in chain if s not in ENGINE_META]
    plan_row = nexus.create_plan(db, user, prompt)
    job = nexus.create_task(db, user, f"Brain: {prompt[:120]}", kind="brain",
                            plan_id=plan_row.id,
                            idempotency_key=idempotency_key or f"brain-{uuid.uuid4().hex}",
                            description=prompt[:2000],
                            verification_criteria="Acceptance criteria from the SUPER AI plan; verification rule: no code is 'working' without a passing test run.")
    task = m.BrainTask(user_id=user.id, prompt=prompt, kind=kind, engine=engine,
                       scope=scope, project_id=project_id, status="queued",
                       verification="pending", plan_id=plan_row.id, nexus_job_id=job.id,
                       chain=chain, idempotency_key=idempotency_key)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


def _cancel_check(db: Session, task: m.BrainTask) -> bool:
    db.refresh(task)
    return task.status == "cancelled"


def _run_engine_stage(db: Session, user: m.User, task: m.BrainTask, job: m.NexusTask,
                      engine_id: str, prompt: str, scope: str) -> dict:
    """Run one engine stage, recording a BrainEngineRun + artifacts."""
    started = _utcnow()
    run = m.BrainEngineRun(task_id=task.id, engine=engine_id,
                           method=ENGINE_META.get(engine_id, {}).get("method") or engine_id)
    db.add(run)
    db.commit()
    db.refresh(run)
    _progress(db, job, f"Engine {engine_id} started.")
    result: dict
    if engine_id == "template":
        result = brain_engines.run_template_engine(db, user, task, prompt, scope, run)
    elif engine_id == "multiagent":
        result = brain_engines.run_multiagent_engine(db, user, task, prompt, scope, run)
        if result.get("verification") == "needs_setup":
            _progress(db, job, "Multi-agent engine needs a Gemini key — falling back to the template engine.")
            result = brain_engines.run_template_engine(db, user, task, prompt, scope, run)
            result = {**result, "detail": {**(result.get("detail") or {}),
                                           "fallback_from": "multiagent",
                                           "fallback_reason": "no Gemini key configured"}}
    elif engine_id == "tdd_repair":
        result = brain_engines.run_tdd_repair_engine(db, user, task, prompt, scope, run)
    elif engine_id == "workforce":
        agent_result = workforce.run_agent_job(db, user, prompt, department="code")
        result = {"status": "completed", "verification": "verified-green" if not agent_result.get("eval_report", {}).get("stub") else "unverified",
                  "tests": [], "cost_cents": 0, "artifacts": [],
                  "detail": {"method": "LangGraph workforce planner → writer → critic → editor",
                             "eval_report": agent_result.get("eval_report")}}
    elif engine_id == "agent_factory":
        created, refused = spawn_agent_for_core(db, user, task, prompt)
        result = {"status": "completed", "verification": "verified-green" if created else "unverified",
                  "tests": [], "cost_cents": 0, "artifacts": [],
                  "detail": {"method": "Agent Factory (governance caps)", "agents_created": created,
                             "agents_refused": refused}}
    elif engine_id == "assistant":
        grounded = ground(db, user, prompt)
        result = {"status": "completed", "verification": "verified-green",
                  "tests": [], "cost_cents": 0, "artifacts": [],
                  "detail": {"method": "assistant grounded answer (RAG citations)",
                             "answer": grounded}}
    else:
        result = {"status": "failed", "verification": "failed-with-details", "tests": [],
                  "cost_cents": 0, "artifacts": [],
                  "detail": {"error": f"unknown engine: {engine_id}"}}
    # Engines report artifacts/tests but not always a done/missing list;
    # the task report needs one — synthesize it honestly from the run.
    result.setdefault(
        "done", [f"Built {a.get('path')} ({a.get('verification', 'unverified')})"
                 for a in result.get("artifacts", []) if a.get("path")])
    result.setdefault(
        "missing", [f"{t.get('name')}: {t.get('detail', '')}"[:300]
                    for t in result.get("tests", []) if not t.get("passed")])
    run.status = result.get("status", "completed")
    run.iterations = int(result.get("iterations", 0) or 0)
    run.tests = result.get("tests") or []
    run.verification = result.get("verification", "pending")
    run.cost_cents = int(result.get("cost_cents", 0) or 0)
    run.detail = result.get("detail") or {}
    run.finished_at = _utcnow()
    db.commit()
    for art in result.get("artifacts", []):
        db.add(m.BrainCodeArtifact(
            task_id=task.id, engine_run_id=run.id,
            path=art.get("path", ""), language=art.get("language", ""),
            content=art.get("content", ""), verification=art.get("verification", "unverified")))
    db.commit()
    brain_engines.record_verification(db, "engine", engine_id, run.verification,
                                      f"task {task.id} ({engine_id})")
    _progress(db, job, f"Engine {engine_id} finished: {run.verification}.")
    return {"engine": engine_id, "verification": run.verification, "result": result,
            "duration_ms": int((_utcnow() - started).total_seconds() * 1000)}


def _run_core_stage(db: Session, user: m.User, task: m.BrainTask, job: m.NexusTask,
                    core_id: str, prompt: str) -> dict:
    """Run one core stage, recording a BrainCoreRun."""
    started = _utcnow()
    meta = CORE_META.get(core_id, (0, core_id, "", None, None))
    run = m.BrainCoreRun(task_id=task.id, core=core_id, method=meta[2])
    db.add(run)
    db.commit()
    db.refresh(run)
    _progress(db, job, f"Core {core_id} started.")
    runner = CORE_RUNNERS.get(core_id)
    if runner is None:
        result = {"summary": f"Unknown core: {core_id}", "done": [], "missing": [f"Unknown core: {core_id}"],
                  "verification": "failed-with-details"}
    else:
        try:
            result = runner(db, user, task, prompt)
        except Exception as exc:  # noqa: BLE001 - a core failure fails the stage honestly, not the whole worker
            result = {"summary": f"Core {core_id} failed: {exc}", "done": [],
                      "missing": [f"Core {core_id} failed: {exc}"], "verification": "failed-with-details"}
    section_key = {"self_evolving_healing": "self_healing",
                   "universal_generation": "generation",
                   "paperwork_documents": "paperwork"}.get(core_id, core_id)
    detail = {section_key: result.get(section_key) or result.get("section") or result}
    if "publishing" in result:
        detail["publishing"] = result["publishing"]
    if core_id in ("research", "integration", "upgrade", "self_improvement",
                   "self_evolving_healing", "universal_generation"):
        detail["summary"] = result.get("summary")
    run.status = "completed" if result.get("verification") != "failed-with-details" else "failed"
    run.iterations = 1
    run.tests = []
    run.verification = result.get("verification", "pending")
    run.detail = detail
    run.finished_at = _utcnow()
    db.commit()
    brain_engines.record_verification(db, "core", core_id, run.verification,
                                      f"task {task.id} ({core_id})")
    _progress(db, job, f"Core {core_id} finished: {run.verification}.")
    return {"core": core_id, "verification": run.verification, "result": result,
            "duration_ms": int((_utcnow() - started).total_seconds() * 1000)}


def spawn_agent_for_core(db: Session, user: m.User, task: m.BrainTask, prompt: str) -> tuple[list[str], list[dict]]:
    """Core → Agent Factory path. Governance caps: no self-permission,
    no wildcard scopes, budget/concurrency caps, child cap 3 per task.
    ``create 4 agents`` → 3 created + 1 refused."""
    lowered = prompt.lower()
    requested = 1
    digit = re.search(r"create\s+(\d+)\s+agents?", lowered)
    if digit:
        requested = int(digit.group(1))
    else:
        for word, num in _NUMBER_WORDS.items():
            if re.search(rf"create\s+{word}\s+agents?", lowered):
                requested = num
                break
    created: list[str] = []
    refused: list[dict] = []
    for i in range(requested):
        if len(created) >= _CHILD_CAP_PER_TASK:
            refused.append({"index": i, "reason": f"child cap {_CHILD_CAP_PER_TASK} per task reached"})
            continue
        try:
            result = agent_factory.create_agent(
                db, user, name=f"Brain agent {i + 1} for task {str(task.id)[:8]}",
                role="brain_child", instructions=f"Child agent for brain task: {prompt[:500]}",
                permissions=[], budget_cents=1000, runtime_seconds=600, concurrency=1,
                parent_agent_id=None, risk_class="low")
            agent = result.get("agent") or {}
            created.append(str(agent.get("id") or result.get("agent_id") or result.get("id")))
        except Exception as exc:  # noqa: BLE001 - governance refusal is a refusal, not a crash
            refused.append({"index": i, "reason": str(exc)})
    return created, refused


def run_brain_task(db: Session, user: m.User, task_id: uuid.UUID) -> m.BrainTask:
    """Background worker: run one brain task through its chain, with
    progress events + timings, then verify + report. Only
    ``verified-green`` work succeeds: scope=app goes to
    ``awaiting_approval`` with a staged R&D proposal, scope=project
    goes straight to ``succeeded``. ``needs_setup`` / ``unverified``
    (P0 Dec 20, 2026) keep that exact status — never ``succeeded`` —
    so setup/verification gaps stay visible and re-runnable."""
    task = db.get(m.BrainTask, task_id)
    if task is None:
        raise ValueError(f"brain task not found: {task_id}")
    job = db.get(m.NexusTask, task.nexus_job_id) if task.nexus_job_id else None
    if task.status in ("succeeded", "failed", "cancelled"):
        return task
    task.status = "running"
    db.commit()
    if job is not None:
        try:
            nexus.start_task(db, job, actor="brain")
        except Exception:
            pass
    _progress(db, job, f"Brain task started (kind {task.kind}, chain {task.chain}).")
    done: list[str] = []
    missing: list[str] = []
    verifications: list[str] = []
    stage_results: list[dict] = []
    try:
        chain = task.chain or [task.kind]
        for stage in chain:
            if _cancel_check(db, task):
                break
            if stage in ENGINE_META or stage in ("workforce", "agent_factory", "assistant"):
                stage_result = _run_engine_stage(db, user, task, job, stage, task.prompt, task.scope)
            elif stage in CORE_META:
                stage_result = _run_core_stage(db, user, task, job, stage, task.prompt)
            else:
                stage_result = _run_core_stage(db, user, task, job, KIND_TO_CORE.get(stage, stage), task.prompt)
            stage_results.append(stage_result)
            verifications.append(stage_result["verification"])
            result = stage_result["result"]
            done.extend(result.get("done", []))
            missing.extend(result.get("missing", []))
            if stage_result["verification"] == "failed-with-details":
                break
        if _cancel_check(db, task):
            task.status = "cancelled"
            if job is not None:
                nexus.complete_task(db, job, outcome="cancelled", actor="brain")
        else:
            # No stages / pending / unknown labels are unverified,
            # never verified-green by default.
            worst = "verified-green" if verifications else "unverified"
            for v in verifications:
                if v == "failed-with-details":
                    worst = "failed-with-details"
                    break
                if v == "needs_setup" and worst != "failed-with-details":
                    worst = "needs_setup"
                elif v != "verified-green" and worst == "verified-green":
                    worst = "unverified"
            task.verification = worst
            task.report = {"summary": "; ".join(done) if done else "Brain task completed with no steps recorded.",
                           "done": done, "missing": missing}
            if worst == "failed-with-details":
                task.status = "failed"
                task.error_detail = "; ".join(missing)[:2000]
                if job is not None:
                    nexus.complete_task(db, job, outcome="failed", error_detail=task.error_detail, actor="brain")
            elif worst in ("needs_setup", "unverified", "pending"):
                # P0 Dec 20, 2026: not verified-green != succeeded.
                # Status mirrors the verification label (pending is
                # reported unverified); the nexus attempt is failed,
                # and the brain task stays re-runnable after setup /
                # verification instead of being closed as a success.
                task.status = "unverified" if worst == "pending" else worst
                task.verification = task.status
                task.error_detail = ("; ".join(missing)[:2000]
                                     or f"verification is {task.status}, not verified-green")
                if job is not None:
                    try:
                        nexus.complete_task(db, job, outcome="failed",
                                            error_detail=task.error_detail,
                                            evidence={"verification": task.status},
                                            actor="brain")
                    except ValueError:
                        pass  # nexus attempt already terminal (re-run)
            elif task.scope == "app":
                # App code goes through Code Factory staging + owner approval.
                _stage_app_proposal(db, user, task)
                task.status = "awaiting_approval"
                if job is not None:
                    nexus.complete_task(db, job, outcome="succeeded",
                                        evidence={"awaiting_approval": True}, actor="brain")
            else:
                task.status = "succeeded"
                if job is not None:
                    nexus.complete_task(db, job, outcome="succeeded", actor="brain")
        db.commit()
    except Exception as exc:  # noqa: BLE001 - worker failure is recorded honestly on the task
        task.status = "failed"
        task.verification = "failed-with-details"
        task.error_detail = str(exc)[:2000]
        task.report = {"summary": f"Brain task failed: {exc}", "done": done, "missing": missing + [str(exc)]}
        if job is not None:
            try:
                nexus.complete_task(db, job, outcome="failed", error_detail=str(exc), actor="brain")
            except Exception:
                pass
        db.commit()
    db.refresh(task)
    return task


def _stage_app_proposal(db: Session, user: m.User, task: m.BrainTask) -> None:
    """Stage app-scope artifacts as an R&D proposal (Code Factory
    staging + test gate). Never auto-applies — the approval flow decides.
    Failures to stage are recorded on the task report, not hidden."""
    artifacts = (db.query(m.BrainCodeArtifact).filter(m.BrainCodeArtifact.task_id == task.id).all())
    files = [{"action": "create", "path": a.path, "content": a.content or ""}
             for a in artifacts if a.content]
    if not files:
        return
    try:
        proposal = up.create_proposal(
            db, user,
            title=f"Brain task {str(task.id)[:8]}: {task.prompt[:80]}",
            summary="Code staged by the Brain Core from a task. Test-gated; owner approval required.",
            category="brain", sources=[{"title": "Brain Core task", "kind": "task", "task_id": str(task.id)}],
            files=files, section="brain")
        task.report = {**(task.report or {}),
                       "proposal_id": str(proposal.id),
                       "proposal_status": proposal.status}
    except Exception as exc:  # noqa: BLE001
        task.report = {**(task.report or {}), "proposal_error": str(exc)}
