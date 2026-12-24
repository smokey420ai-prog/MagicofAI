"""Canonical subscription tiers + entitlements (Dec 7 override, §5.2).

The two-tier split — implemented identically on the web side — is:

- ``starter`` $5/mo (partial features)
- ``creator`` $10/mo (everything)
- ``pro`` $20/mo (Creator + much higher caps, priority, early access)
- ``studio`` $50/mo (Pro + studio-scale caps, team/API entitlements)
- ``universe`` $70/mo (EVERYTHING in the app + website — every non-owner
  feature flag, highest caps; owner-only internals stay owner-only)
- ``owner`` (``smokey420ai@gmail.com`` only): free forever, everything unlocked
- trial: 7-day free trial with EVERYTHING (same as Universe $70), then pick $5/$10/$20/$50/$70
  (owner direction Dec 19, 2026: add $20 + $50, keep $5/$10/trial/owner;
  Dec 21, 2026: add $70 Universe = all features; Multiverse $100 = all features + most credits/lowest costs/highest caps, keep the rest unchanged)

TIER LADDER (owner direction Dec 21, 2026 — more money, more you get):
designs, features and skills split by tier, each tier keeping everything
below it and adding its own pack (see TIER_LADDER + the designs_*/skills_*
flags): Starter = core designs/skills, Creator = full effects + all maker
styles + companion/TV/movie/crypto skills, Pro = Pro design/skill pack +
early access + commercial license, Studio = Studio design/skill pack +
team/API/bulk, Universe $70 = EVERY design pack, feature and skill in the
app + website (incl. future ones day one) at the highest caps. Owner-only
internals are never sold at any tier.

This module is the single source of truth for the split. Routers enforce it
server-side via :func:`require_feature`; the gateway enforces job-type gates.

STANDING ENTITLEMENT RULE (owner decision Dec 7, 2026): the owner gets
everything free forever — every current feature AND every future feature
flag, no payment method, no paywall, ever. It is encoded in
:func:`has_feature` as an owner short-circuit: for the owner, ANY feature
check returns True, including flags added later. New features/upgrades
(including agent-built ones) are therefore included for the owner by
default. The $5 Starter / $10 Creator tiers are unchanged; Pro $20 / Studio $50 were added Dec 19, 2026 and Universe $70 (everything) Dec 21, 2026.
"""

from __future__ import annotations

import datetime as dt

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

import db_models as m

from .config import settings

OWNER_EMAIL = "smokey420ai@gmail.com"

TRIAL_DAYS = 7
STARTER_PRICE_CENTS = 500
CREATOR_PRICE_CENTS = 1000
PRO_PRICE_CENTS = 2000
STUDIO_PRICE_CENTS = 5000
UNIVERSE_PRICE_CENTS = 7000
MULTIVERSE_PRICE_CENTS = 10000  # Dec 23, 2026: sixth tier, James-approved
PURCHASABLE_PLAN_IDS = ("starter", "creator", "pro", "studio", "universe", "multiverse")

#: Tier ladder (Dec 21, 2026): designs / features / skills split by tier —
#: more money, more you get. Each tier keeps everything below it and adds
#: its own design + skill pack; Universe ($70) gets EVERYTHING. Exposed on
#: /subscriptions/plans + /billing/plans (plan_out) and entitlements so the
#: website/app render the same ladder the server enforces (designs_*/
#: skills_* flags above).
TIER_LADDER: dict[str, dict] = {
    "starter": {
        "rank": 1,
        "designs": "Core designs — Galaxy themes, basic avatar, core signature effects, preset + custom backgrounds (capped)",
        "features": "Essentials — home/command center, Character Forge (5), Story/Image/Music/Voice/Comic studios (capped), talk-to-talk",
        "skills": "Core skills — 154 AI makers in core styles (capped), learning companions, basic RAG/search/planning, Agent Maker (3 agents) + Assistant Maker (3 assistants)",
    },
    "creator": {
        "rank": 2,
        "designs": "Creator designs — full 14-effect signature library, all maker styles, full Avatar Universe, all wallpaper sizes",
        "features": "Everything in Starter uncapped (fair use) + 3D/2D companions, TV/Movie/Cartoon/Video/Audiobook/CGI/Game/App Builder, crypto agents (paper)",
        "skills": "Creator skills — voice cloning, priority queue, full RAG/search/analytics, Agent Maker (20 agents) + Assistant Maker (20 assistants)",
    },
    "pro": {
        "rank": 3,
        "designs": "Pro design pack — Creator designs + early-access designs/styles, 150 backgrounds/wallpapers a day",
        "features": "Everything in Creator with much higher caps + priority queue ahead of Creator",
        "skills": "Pro skill pack — early access to new makers + all future makers day one, commercial-use license, Agent Maker (50 agents) + Assistant Maker (50 assistants)",
    },
    "studio": {
        "rank": 4,
        "designs": "Studio design pack — Pro designs + team/bulk/API design workflows, 500 backgrounds/wallpapers a day",
        "features": "Everything in Pro at studio-scale caps + team workspace, bulk generation, API access",
        "skills": "Studio skill pack — team/API/bulk skills, Agent Maker (200 agents) + Assistant Maker (200 assistants) · 2,000 personal agent runs/day, priority ahead of Pro",
    },
    "universe": {
        "rank": 5,
        "designs": "EVERY design — all design packs incl. future designs day one, 1,000 backgrounds/wallpapers a day",
        "features": "ALL features in the app + website — every maker, studio, companion & feature, Universe caps",
        "skills": "EVERY skill — all skill packs incl. future skills day one, Agent Maker (500 agents) + Assistant Maker (500 assistants) · 5,000 personal agent runs/day, Universe priority queue (Multiverse is higher)",
    },
    "multiverse": {
        "rank": 6,
        "designs": "EVERY design — all design packs incl. future designs day one, 2,000 backgrounds/wallpapers a day",
        "features": "ALL features in the app + website (same everything-access as Universe) + most credits (30,000/mo), lowest per-action credit costs (15% of base, min 1), highest directory/workflow limits, fastest priority lanes where routing supports it",
        "skills": "EVERY skill — all skill packs incl. future skills day one, Agent Maker (1,000 agents) + Assistant Maker (1,000 assistants) · 10,000 personal agent runs/day, highest priority queue",
    },
    "trial": {
        "rank": 5,
        "designs": "EVERY design for 7 days (same as Universe $70)",
        "features": "EVERYTHING for 7 days (same as Universe $70); after trial the account locks until a subscription is paid",
        "skills": "EVERY skill for 7 days (same as Universe $70)",
    },
    "locked": {
        "rank": 0, "designs": "Locked — trial ended",
        "features": "Account locked until a subscription ($5-$100) is paid; unlocks immediately on payment",
        "skills": "Locked — subscribe to unlock",
    },
    "owner": {
        "rank": 7,
        "designs": "Everything, free forever (incl. owner-only internals)",
        "features": "Everything, free forever, uncapped",
        "skills": "Everything, free forever",
    },
    "free": {
        "rank": 0,
        "designs": "Preset backgrounds + Phone Studio theme packs, 1 AI background/day",
        "features": "Home, account, support, creator tools, daily idea",
        "skills": "—",
    },
}


# --------------------------------------------------------------------- plans
PLANS: dict[str, dict] = {
    "starter": {
        "id": "starter",
        "name": "Starter",
        "price_cents": STARTER_PRICE_CENTS,
        "currency": "usd",
        "interval": "month",
        "trial_days": TRIAL_DAYS,
        "features": [
            "Core designs + core skills — the essentials tier (more money, more designs/features/skills)",
            "Home + AI command center (GOD AI, standard tier, daily task cap)",
            "Character Forge (up to 5 characters)",
            "Avatar Maker (basic)",
            "World Maker (1 world)",
            "Story Studio",
            "Image Studio (capped generations)",
            "Music Studio (capped)",
            "Voice Studio (basic TTS, no cloning)",
            "Talk-to-talk voice everywhere — speech-to-speech with Gody",
            "Comic Studio",
            "Learning Companions",
            "Project Library (up to 10 projects)",
            "Social Network (post / react / follow)",
            "Account, Settings & Support",
            "RAG memory search — basic (top 3 results)",
            "Proof pipeline (story → character → image → project) — 3 runs/day",
            "Voice Studio (basic TTS, no cloning) — 10/day",
            "Full-text search — basic (top 5 results)",
            "Recommendations — up to 3",
            "Planning — up to 3 active plans",
            "Analytics — own usage, last 30 days",
            "Creator tools — calculators, converters, reference data",
            "AI backgrounds — preset gallery + custom AI backgrounds (5 generations/day)",
            "AI Wallpaper Maker — 9:16 phone wallpapers + download (5 generations/day)",
            "AI Makers — logo, sticker, profile picture & meme makers (5 image generations/day)",
            "AI Thumbnail + Book Cover Makers — title baked in, ready to post or publish",
            "AI Ringtone Maker — your phrase in a real AI voice, MP3 download",
            "AI Caption + Hashtag Generator & Story Idea Generator (10 generations/day)",
            "AI Name Generator & Prompt Enhancer — names with meanings, stronger prompts",
            "AI Coloring Page, Flyer & Business Card Makers — printable pages, invites, cards",
            "AI Poem + Song Lyrics Maker & AI Recipe Maker (10 generations/day)",
            "AI Greeting Card, Tattoo, Interior & Pet Portrait Makers — cards, flash designs, rooms, pets",
            "AI Workout Plan Maker & AI Resume Helper (10 generations/day)",
            "AI Network — see connected AIs, smart routing & agent collaboration (capped)",
            "Agent Maker — build up to 3 of your own AI agents from 18 templates (10 credits to create, 5 per chat run)",
            "Assistant Maker — build up to 3 of your own AI assistants from 12 templates (10 credits to create, 2 per chat)",
            "Personal Memory — pin, search, export & control what Gody remembers",
            "Learning Studio — AI flashcards & quizzes with scored practice",
            "Phone Studio — Galaxy theme packs + AI icon pack maker",
            "AI Phone Launcher Theme Maker — exportable home-screen theme pack (wallpaper + icons + widget styling)",
        ],
    },
    "creator": {
        "id": "creator",
        "name": "Creator",
        "price_cents": CREATOR_PRICE_CENTS,
        "currency": "usd",
        "interval": "month",
        "trial_days": TRIAL_DAYS,
        "features": [
            "Everything in Starter, uncapped (fair use) + Creator design & skill packs",
            "AI 3D Companions — interactive 3D companions with memory, chat & voice",
            "Talk-to-talk voice everywhere — speech-to-speech with Gody & companions",
            "TV Show Maker — seasons, episodes, script, storyboard, voiceover & trailer",
            "Movie Maker — acts, scenes, script, storyboard, voiceover & trailer",
            "Cartoon & Anime Maker",
            "Video Studio",
            "Audiobook Studio",
            "CGI & 3D Studio",
            "Game Maker",
            "AI App Builder",
            "Social Media Maker + publishing",
            "Business Services",
            "Trading Intelligence (research + paper trading)",
            "Crypto Investment & Trading Agents — live prices, signals, paper trading, watchlist & alerts",
            "CloudMine dashboard",
            "Full Avatar Universe (21 characters, advanced customization, rigging/animation)",
            "Full signature effects library (all 14 character effects)",
            "Priority generation queue",
            "RAG memory search — full (up to 10 results)",
            "Proof pipeline — uncapped (fair use)",
            "Voice cloning + full TTS",
            "Full-text search — full (up to 20 results)",
            "Recommendations — full (up to 10)",
            "Planning — unlimited plans, all templates",
            "Analytics — full, 90 days + earnings projections",
            "AI Wallpaper Maker — all sizes (9:16, 9:19.5, 16:9), custom prompts, 50 generations/day",
            "AI Makers — all styles, 50 image + 100 text generations/day",
            "AI Thumbnail, Book Cover & Ringtone Makers — all styles, higher caps",
            "AI Coloring Page, Flyer & Business Card Makers — all styles, higher caps",
            "AI Poem + Song Lyrics & Recipe Makers — every form and diet, higher caps",
            "AI Greeting Card, Tattoo, Interior & Pet Portrait Makers — all styles, higher caps",
            "AI Workout Plan & Resume Makers — advanced plans, creative resumes, higher caps",
            "AI Network — full collaboration patterns, higher caps",
            "Agent Maker — up to 20 personal agents, higher run caps",
            "Assistant Maker — up to 20 personal assistants, higher run caps",
            "Learning Studio — unlimited sets (fair use)",
        ],
    },
    "pro": {
        "id": "pro", "name": "Pro", "price_cents": PRO_PRICE_CENTS,
        "currency": "usd", "interval": "month", "trial_days": TRIAL_DAYS,
        "features": [
            "Everything in Creator, with much higher caps + Pro design & skill packs",
            "150 AI image + 300 AI text maker generations/day",
            "Agent Maker — up to 50 personal AI agents · 500 personal agent runs/day",
            "Assistant Maker — up to 50 personal AI assistants",
            "Priority cloud queue ahead of Creator",
            "Early access to new makers + all future makers day one",
            "Commercial-use license for your generated assets",
            "150 AI background/wallpaper generations/day",
            "5,000 personal memory items",
        ],
    },
    "studio": {
        "id": "studio", "name": "Studio", "price_cents": STUDIO_PRICE_CENTS,
        "currency": "usd", "interval": "month", "trial_days": TRIAL_DAYS,
        "features": [
            "Everything in Pro at studio-scale caps + Studio design & skill packs (team/API/bulk)",
            "AI 3D Companions — interactive 3D companions with memory, chat & voice",
            "Talk-to-talk voice everywhere — speech-to-speech with Gody & companions",
            "TV Show Maker — seasons, episodes, script, storyboard, voiceover & trailer",
            "Movie Maker — acts, scenes, script, storyboard, voiceover & trailer — studio-scale caps",
            "Crypto Investment & Trading Agents — live prices, signals, paper trading, watchlist & alerts (paper only)",
            "500 AI image + 1,000 AI text maker generations/day",
            "Agent Maker — up to 200 personal AI agents · 2,000 personal agent runs/day",
            "Assistant Maker — up to 200 personal AI assistants",
            "Priority cloud queue ahead of Pro",
            "Team workspace + bulk generation",
            "API access for your own apps",
            "500 AI background/wallpaper generations/day",
            "20,000 personal memory items",
        ],
    },
    "universe": {
        "id": "universe", "name": "Universe", "price_cents": UNIVERSE_PRICE_CENTS,
        "currency": "usd", "interval": "month", "trial_days": TRIAL_DAYS,
        "features": [
            "ALL features in Magic of AI — every design pack, feature & skill in the app and on the website (Multiverse adds more credits, lower costs, higher caps)",
            "15,000 free credits every month",
            "AI 3D + 2D Companions — interactive companions with memory, chat & talk-to-talk voice",
            "Talk-to-talk voice everywhere — speech-to-speech with Gody & companions",
            "TV Show Maker + Movie Maker — seasons, episodes, acts, scenes, scripts, storyboards, voiceover & trailers, highest caps",
            "Crypto Investment & Trading Agents — live prices, signals, paper trading, watchlist & alerts (paper only), highest caps",
            "1,000 AI image + 2,000 AI text maker generations/day",
            "Agent Maker — up to 500 personal AI agents · 5,000 personal agent runs/day",
            "Assistant Maker — up to 500 personal AI assistants",
            "Highest priority cloud queue — ahead of Studio",
            "Team workspace + bulk generation + API access for your own apps",
            "Commercial-use license for your generated assets",
            "1,000 AI background/wallpaper generations/day",
            "50,000 personal memory items",
            "Every future maker & feature included day one (owner-only internals stay owner-only)",
        ],
    },
    "multiverse": {
        "id": "multiverse", "name": "Multiverse", "price_cents": MULTIVERSE_PRICE_CENTS,
        "currency": "usd", "interval": "month", "trial_days": TRIAL_DAYS,
        "features": [
            "ALL features in Magic of AI — same everything-access as Universe, every design pack, feature & skill in the app and on the website",
            "30,000 free credits every month — the most of any plan",
            "Lowest per-action credit costs — 15% of base cost (minimum 1 credit on 1-credit actions; owner-only internals stay owner-only)",
            "Agent Maker — up to 1,000 personal AI agents · 10,000 personal agent runs/day",
            "Assistant Maker — up to 1,000 personal AI assistants",
            "Highest priority queue / fastest lanes where routing supports it — ahead of Universe",
            "Highest directory/workflow limits — skills, compare, collections and workflow planning at Multiverse caps",
            "2,000 AI image + 4,000 AI text maker generations/day",
            "Team workspace + bulk generation + API access for your own apps",
            "Commercial-use license for your generated assets",
            "2,000 AI background/wallpaper generations/day",
            "100,000 personal memory items",
            "Every future maker & feature included day one (owner-only brain/workforce/financials stay James-only, never in any tier)",
        ],
    },
}


# Dec 23, 2026 subscription upgrade: every purchasable tier covers the
# new one-version features (caps/discounts scale by tier; 90/10 creator
# commission is the same 10% on every tier). No promised benefit removed.
_DEC23_SHARED_FEATURES = [
    "50,153-tool universe — 614 run inside (428 ours + 186 embedded-verified), 49,539 launch to official free sites; open-inside/launch/download handoff 1 credit, browsing free, external tool free at its official site",
    "80 skills across all tools — skill search/filter, compare, alternatives, collections, favorites/recent/personal library (caps scale by tier)",
    "My Realm — your own AI assistant + Avatar/companion + agent team with approvals inbox, trust levels and scheduled goals; direct tools equally powerful",
    "Workflow planner — plan 2 base credits, steps charge on success, brain fallback reroutes failures",
    "Creator publishing/monetization — keep 90%, Magic of AI 10% commission (same on every tier; Stripe fees/tax shown separately)",
    "Brain fallback — if a tool/provider/embed fails, alternate lane/equivalent/alternative is offered; failed attempts free, charge once on success",
]
for _pid in PURCHASABLE_PLAN_IDS:
    for _line in _DEC23_SHARED_FEATURES:
        if _line not in PLANS[_pid]["features"]:
            PLANS[_pid]["features"].append(_line)

# -------------------------------------------------------------- feature flags
#: Features included in Starter ($5/mo, partial).
STARTER_FEATURES: frozenset[str] = frozenset({
    "designs_core",  # tier ladder: core Galaxy designs/themes/effects
    "skills_core",  # tier ladder: core maker/studio skills (capped)
    "home",
    "command_center",  # GOD AI, standard tier, daily task cap
    "character_forge",  # <= 5 characters (see limits)
    "avatar_maker_basic",
    "world_maker",  # 1 world
    "story_studio",
    "image_studio",  # capped generations
    "music_studio",  # capped generations
    "voice_studio_basic",  # basic TTS only — no cloning
    "speech_to_speech",  # talk-to-talk voice loop everywhere (Dec 19, 2026)
    "comic_studio",
    "learning_companions",
    "project_library",  # <= 10 projects
    "social_network",
    "account_settings",
    "support",
    # --- intelligence (Dec 7 build): Starter gets capped/basic versions ---
    "rag_basic",  # local RAG search, top 3 results
    "proof_pipeline_basic",  # story -> character sheet -> image -> project, capped runs/day
    "voice_tts_basic",  # basic TTS (same scope as voice_studio_basic)
    # --- non-AI intelligence (Dec 7 build): Starter gets capped/basic ---
    "search_basic",  # full-text search across own data, top 5 results
    "recommendations_basic",  # up to 3 recommendations
    "planning_basic",  # up to 3 active plans, basic templates
    "analytics_basic",  # own usage dashboard, last 30 days
    "creator_tools",  # calculators, converters, reference data (actions cost credits, owner free)
    "tool_directory",  # 50,153 tools, launcher/skills/compare/collections (Dec 23)
    "my_realm",  # own assistant/avatar/agent team, approvals, schedules (Dec 23)
    "creator_commission",  # publish/monetize creations, 90/10 split (Dec 23)
    "creator_launch_kit",  # Cycle 5: QR + palette + promo timing + CC media kit
    # --- AI backgrounds + Wallpaper Maker (Dec 11 build) ---
    "backgrounds",  # preset gallery + reset + set own wallpaper (all users, incl. free)
    "backgrounds_ai",  # AI-generate a custom app background (daily cap)
    "wallpaper_maker",  # AI Wallpaper Maker, 9:16 (daily cap)
    # --- AI Makers (Dec 11 continue-build 5) ---
    "logo_maker",  # AI Logo Maker (daily cap, core styles)
    "sticker_maker",  # AI Sticker Maker (daily cap, core styles)
    "profile_pic_maker",  # AI Profile Picture Maker + set as profile picture
    "meme_maker",  # AI Meme Maker (daily cap, core styles)
    "caption_generator",  # AI Caption + Hashtag Generator (daily cap)
    "story_ideas",  # AI Story Idea Generator + start story (daily cap)
    # --- AI Makers round 2 (Dec 11 continue-build 6) ---
    "thumbnail_maker",  # AI Thumbnail Maker 16:9, title baked in (daily cap)
    "book_cover_maker",  # AI Book Cover Maker, title + author baked in (daily cap)
    "ringtone_maker",  # AI Ringtone Maker, real voice MP3 (daily cap)
    "name_generator",  # AI Name Generator (daily cap)
    "prompt_enhancer",  # AI Prompt Enhancer (daily cap)
    # --- AI Makers round 3 (Dec 11 continue-build 7) ---
    "coloring_page_maker",  # AI Coloring Page Maker, printable line art (daily cap)
    "flyer_maker",  # AI Flyer + Invitation Maker, headline baked in (daily cap)
    "business_card_maker",  # AI Business Card Maker, name + contact baked in (daily cap)
    "poem_maker",  # AI Poem + Song Lyrics Maker (daily cap)
    "recipe_maker",  # AI Recipe Maker (daily cap)
    # --- AI Makers round 4 (Dec 11 continue-build 8) ---
    "greeting_card_maker",  # AI Greeting Card Maker, message baked in (daily cap)
    "tattoo_design_maker",  # AI Tattoo Design Maker (daily cap)
    "interior_design_maker",  # AI Interior Design Visualizer (daily cap)
    "pet_portrait_maker",  # AI Pet Portrait Maker (daily cap)
    "workout_plan_maker",  # AI Workout Plan Maker (daily cap)
    "resume_helper",  # AI Resume Helper (daily cap)
    # --- V11.0 systems (Dec 13 continue-build 9) ---
    "ai_network",  # AI Network registry/routing/broker/collaboration (capped)
    "member_agents",  # Agent Maker: own personal agents (tier cap)
    "assistant_maker",  # Assistant Maker: own personal assistants (tier cap)
    "personal_memory",  # personal memory controls (pin/search/export/delete)
    "learning_sets",  # AI flashcards + quizzes (daily cap)
    "phone_themes",  # Phone Studio theme packs (all packs, no extra charge)
    "icon_pack_maker",  # AI Icon Pack Maker (image daily cap)
    # --- MAGICOFAAI-7 (Dec 14 continue-build 10) ---
    "launcher_theme_maker",  # AI Phone Launcher Theme Maker, exportable pack (image daily cap)
    # --- AI Makers round 5 (Dec 15 continue-build 11) ---
    "outfit_maker",  # AI Outfit Maker, portrait designs (image daily cap)
    "translator_maker",  # AI Translator + localization (text daily cap)
    "brand_kit_maker",  # AI Brand Kit Maker, logo -> exportable ZIP (image daily cap)
    "daily_idea_feed",  # Daily AI Idea, 1/day for every tier incl. free
    # --- AI Makers round 6 (Dec 15 continue-build 12) ---
    "dream_journal_maker",  # AI Dream Journal Interpreter (text daily cap)
    "presentation_maker",  # AI Presentation Maker, slides + notes (text daily cap)
    "social_calendar_maker",  # AI Social Calendar drafts, no publishing (text daily cap)
    "comic_page_maker",  # AI Comic Page Maker, story-to-comic (image daily cap)
    # --- AI Makers round 7 (Dec 15 continue-build 13) ---
    "meal_planner_maker",  # AI Meal Planner + grocery list (text daily cap)
    "travel_plan_maker",  # AI Travel Itinerary Maker, ideas only (text daily cap)
    "gift_ideas_maker",  # AI Gift Idea Maker, ideas only (text daily cap)
    "bedtime_story_maker",  # AI Bedtime Story Maker, read-aloud text (text daily cap)
    # --- AI Makers round 8 (Dec 15 continue-build 14) ---
    "affirmation_maker",  # AI Affirmation + Motivation Maker (text daily cap)
    "joke_maker",  # AI Joke Maker, clean jokes (text daily cap)
    "cosmic_reading_maker",  # AI Cosmic Reading, entertainment only (text daily cap)
    "movie_poster_maker",  # AI Movie Poster Maker, title baked in (image daily cap)
    "album_cover_maker",  # AI Album Cover Maker, artist/title baked in (image daily cap)
    # --- AI Makers round 9 (Dec 15 continue-build 15) ---
    "quiz_trivia_maker",  # AI Quiz + Trivia Maker, answer key included (text daily cap)
    "riddle_maker",  # AI Riddle Maker, answers at the end (text daily cap)
    "speech_writer_maker",  # AI Speech + Toast Writer (text daily cap)
    "product_description_maker",  # AI Product Description Maker, draft copy only (text daily cap)
    "voice_lines_maker",  # AI Character Voice Lines, real voice MP3 (text daily cap)
    # --- AI Makers round 10 (Dec 15 continue-build 16) ---
    "cover_letter_maker",  # AI Cover Letter Maker, draft only (text daily cap)
    "email_writer_maker",  # AI Email Writer, draft only, never sent (text daily cap)
    "story_blurb_maker",  # AI Story Title + Blurb Maker (text daily cap)
    "workout_playlist_maker",  # AI Workout Playlist ideas only (text daily cap)
    "trading_card_maker",  # AI Trading Card Maker, name/power baked in (image daily cap)
    # --- AI Makers round 11 (Dec 15 continue-build 17) ---
    "thank_you_note_maker",  # AI Thank-You Note Writer, draft only (text daily cap)
    "invitation_maker",  # AI Invitation Wording Maker, draft only (text daily cap)
    "social_bio_maker",  # AI Social Bio Maker, draft only, nothing posted (text daily cap)
    "username_gen_maker",  # AI Username Generator, ideas only, availability unchecked (text daily cap)
    "chapter_outline_maker",  # AI Chapter Outline Maker (text daily cap)
    "dialogue_scene_maker",  # AI Character Dialogue Scene Maker (text daily cap)
    # --- AI Makers round 12 (Dec 15 continue-build 18) ---
    "apology_letter_maker",  # AI Apology Letter Writer, draft only (text daily cap)
    "congrats_message_maker",  # AI Congratulations Message Maker, draft only (text daily cap)
    "welcome_message_maker",  # AI Welcome Message Maker, draft only (text daily cap)
    "event_description_maker",  # AI Event Description Maker, draft only (text daily cap)
    "character_backstory_maker",  # AI Character Backstory Maker (text daily cap)
    "world_lore_maker",  # AI World Lore Entry Maker (text daily cap)
    # --- AI Makers round 13 (Dec 15 continue-build 19) ---
    "farewell_message_maker",  # AI Farewell / Goodbye Message Maker, draft only (text daily cap)
    "get_well_message_maker",  # AI Get-Well Message Maker, draft only (text daily cap)
    "holiday_greeting_maker",  # AI Holiday Greeting Writer, draft only (text daily cap)
    "review_helper_maker",  # AI Review Writer Helper, draft only, own experience (text daily cap)
    "faq_generator_maker",  # AI FAQ Generator, draft only (text daily cap)
    "mission_statement_maker",  # AI Mission Statement Maker, draft only (text daily cap)
    # --- AI Makers round 14 (Dec 15 continue-build 20) ---
    "slogan_tagline_maker",  # AI Slogan + Tagline Maker, draft only (text daily cap)
    "birthday_message_maker",  # AI Birthday Message Maker, draft only (text daily cap)
    "study_flashcards_maker",  # AI Study Flashcards Maker, study aid (text daily cap)
    "packing_list_maker",  # AI Packing List Maker, draft only (text daily cap)
    "habit_plan_maker",  # AI Habit Plan Maker, not medical advice (text daily cap)
    "newsletter_draft_maker",  # AI Newsletter Draft Maker, draft only (text daily cap)
    # --- AI Makers round 15 (Dec 15 continue-build 21) ---
    "interview_prep_maker",  # AI Interview Prep Maker, practice only (text daily cap)
    "pros_cons_maker",  # AI Pros + Cons Maker, thinking aid (text daily cap)
    "movie_picker_maker",  # AI Movie Night Picker, availability unchecked (text daily cap)
    "meeting_agenda_maker",  # AI Meeting Agenda Maker, draft only (text daily cap)
    "elevator_pitch_maker",  # AI Elevator Pitch Maker, draft only (text daily cap)
    "icebreaker_maker",  # AI Icebreaker Questions Maker (text daily cap)
    # --- AI Makers round 16 (Dec 15 continue-build 22) ---
    "book_picker_maker",  # AI Book Picker, availability unchecked (text daily cap)
    "study_plan_maker",  # AI Study Plan Maker, study aid (text daily cap)
    "date_ideas_maker",  # AI Date Ideas Maker, hours/prices unchecked (text daily cap)
    "scavenger_hunt_maker",  # AI Scavenger Hunt Maker, safe areas only (text daily cap)
    "magic_spell_maker",  # AI Magic Spell Maker, fictional only (text daily cap)
    "ad_copy_maker",  # AI Ad Copy Maker, draft only (text daily cap)
    # --- AI Makers round 17 (Dec 15 continue-build 23) ---
    "magic_item_maker",  # AI Magic Item Maker, fictional only (text daily cap)
    "video_script_maker",  # AI Video Script Maker, draft only (text daily cap)
    "podcast_outline_maker",  # AI Podcast Outline Maker, draft only (text daily cap)
    "journal_prompts_maker",  # AI Journal Prompts Maker, not therapy (text daily cap)
    "lesson_plan_maker",  # AI Lesson Plan Maker, teaching aid (text daily cap)
    "quest_maker_maker",  # AI Quest Maker, fictional only (text daily cap)
    # --- AI Makers round 18 (Dec 15 continue-build 24) ---
    "press_release_maker",  # AI Press Release Maker, draft only (text daily cap)
    "debate_prep_maker",  # AI Debate Prep Maker, practice aid (text daily cap)
    "wedding_vows_maker",  # AI Wedding Vows Maker, draft only (text daily cap)
    "garden_plan_maker",  # AI Garden Plan Maker, ideas only (text daily cap)
    "comic_script_maker",  # AI Comic Script Maker, fictional only (text daily cap)
    "vocabulary_builder_maker",  # AI Vocabulary Builder, study aid (text daily cap)
    # --- AI Makers round 19 (Dec 15 continue-build 25) ---
    "grant_proposal_maker",  # AI Grant Proposal Maker, draft only (text daily cap)
    "book_club_maker",  # AI Book Club Maker, discussion draft (text daily cap)
    "pet_care_plan_maker",  # AI Pet Care Plan Maker, not vet advice (text daily cap)
    "puzzle_maker_maker",  # AI Puzzle Maker, check answers (text daily cap)
    "tongue_twister_maker",  # AI Tongue Twister Maker, clean practice (text daily cap)
    "time_capsule_maker",  # AI Time Capsule Maker, draft list only (text daily cap)
    # --- AI Makers round 20 (Dec 15 continue-build 26) ---
    "bucket_list_maker",  # AI Bucket List Maker, draft only (text daily cap)
    "meditation_maker",  # AI Guided Meditation Maker, relaxation only (text daily cap)
    "magic_trick_maker",  # AI Magic Trick Maker, safe props (text daily cap)
    "board_game_maker",  # AI Board Game Maker, draft rules (text daily cap)
    "hashtag_gen_maker",  # AI Hashtag Maker, draft only (text daily cap)
    "fundraiser_maker",  # AI Fundraiser Maker, draft only (text daily cap)
    # --- AI Makers round 21 (Dec 15 continue-build 27) ---
    "business_plan_maker",  # AI Business Plan Maker, draft only (text daily cap)
    "coding_challenge_maker",  # AI Coding Challenge Maker, practice draft (text daily cap)
    "phrasebook_maker",  # AI Phrasebook Maker, draft only (text daily cap)
    "science_experiment_maker",  # AI Science Experiment Maker, supervised (text daily cap)
    "art_challenge_maker",  # AI Art Challenge Maker, draft prompts (text daily cap)
    "dance_routine_maker",  # AI Dance Routine Maker, draft routine (text daily cap)
    # --- AI Makers round 22 (Dec 15 continue-build 28) ---
    "craft_project_maker",  # AI Craft Project Maker, draft ideas (text daily cap)
    "superhero_maker",  # AI Superhero Maker, original hero (text daily cap)
    "mocktail_maker",  # AI Mocktail Maker, alcohol-free (text daily cap)
    "fortune_cookie_maker",  # AI Fortune Cookie Maker, for fun (text daily cap)
    "camping_guide_maker",  # AI Camping Guide Maker, draft guide (text daily cap)
    "compliment_maker",  # AI Compliment Maker, draft wording (text daily cap)
    # --- AI Makers round 23 (Dec 15 continue-build 29) ---
    "picnic_plan_maker",  # AI Picnic Plan Maker, draft only (text daily cap)
    "stargazing_maker",  # AI Stargazing Maker, draft guide (text daily cap)
    "photo_challenge_maker",  # AI Photo Challenge Maker, draft prompts (text daily cap)
    "kindness_challenge_maker",  # AI Kindness Challenge Maker, draft acts (text daily cap)
    "karaoke_night_maker",  # AI Karaoke Night Maker, no lyrics (text daily cap)
    "puppet_show_maker",  # AI Puppet Show Maker, original draft (text daily cap)
    # --- AI Makers round 24 (Dec 15 continue-build 30) ---
    "party_plan_maker",  # AI Party Plan Maker, draft only (text daily cap)
    "campfire_story_maker",  # AI Campfire Story Maker, original draft (text daily cap)
    "treasure_map_maker",  # AI Treasure Map Maker, draft clues (text daily cap)
    "robot_design_maker",  # AI Robot Design Maker, fictional draft (text daily cap)
    "game_night_maker",  # AI Game Night Maker, draft plan (text daily cap)
    "lullaby_maker",  # AI Lullaby Maker, original draft (text daily cap)
    # --- AI Makers round 25 (Dec 15 continue-build 31) ---
    "talent_show_maker",  # AI Talent Show Maker, draft only (text daily cap)
    "sleepover_plan_maker",  # AI Sleepover Plan Maker, draft only (text daily cap)
    "snow_day_plan_maker",  # AI Snow Day Plan Maker, draft only (text daily cap)
    "treehouse_design_maker",  # AI Treehouse Design Maker, draft only (text daily cap)
    "secret_handshake_maker",  # AI Secret Handshake Maker, draft only (text daily cap)
    "parade_plan_maker",  # AI Parade Plan Maker, draft only (text daily cap)
    # --- AI Makers round 26 (Dec 15 continue-build 32) ---
    "beach_day_plan_maker",  # AI Beach Day Plan Maker, draft only (text daily cap)
    "blanket_fort_maker",  # AI Blanket Fort Maker, draft only (text daily cap)
    "lemonade_stand_maker",  # AI Lemonade Stand Maker, draft only (text daily cap)
    "kite_design_maker",  # AI Kite Design Maker, draft only (text daily cap)
    "rain_day_plan_maker",  # AI Rain Day Plan Maker, draft only (text daily cap)
    "club_rules_maker",  # AI Club Rules Maker, draft only (text daily cap)
    # --- AI Makers round 27 (Dec 16 continue-build 33) ---
    "snow_globe_maker",  # AI Snow Globe Maker, draft only (text daily cap)
    "paper_airplane_maker",  # AI Paper Airplane Maker, draft only (text daily cap)
    "fortune_teller_maker",  # AI Fortune Teller Maker, draft only (text daily cap)
    "magic_potion_maker",  # AI Magic Potion Maker, draft only (text daily cap)
    "dragon_egg_maker",  # AI Dragon Egg Maker, draft only (text daily cap)
    "secret_code_maker",  # AI Secret Code Maker, draft only (text daily cap)
})

#: Extra features Creator ($10/mo) adds on top of Starter.
CREATOR_ONLY_FEATURES: frozenset[str] = frozenset({
    "designs_creator",  # tier ladder: full effects library + all maker styles
    "skills_creator",  # tier ladder: companions/TV/movie/crypto/app-builder skills
    "tv_movie_studio",
    "cartoon_anime_maker",
    "video_studio",
    "audiobook_studio",
    "cgi_3d_studio",
    "game_maker",
    "ai_app_builder",
    "social_media_maker",  # + publishing
    "business_services",
    "trading_intelligence",
    "crypto_agents",  # Crypto Investment & Trading Agents, paper only (Dec 19, 2026)
    "cloudmine",
    "avatar_universe_full",  # 21 characters, advanced customization
    "avatar_effects_full",  # full 14-effect signature effects library
    "avatar_rigging_animation",
    "priority_queue",
    "voice_cloning",
    "ai_3d_companions",  # AI 3D Companions full (Dec 19, 2026)
    # --- intelligence (Dec 7 build): full versions ---
    "rag_full",  # RAG search, up to 10 results
    "proof_pipeline_full",  # proof pipeline, uncapped (fair use)
    # --- non-AI intelligence (Dec 7 build): full versions ---
    "search_full",  # full-text search, up to 20 results, all types
    "recommendations_full",  # up to 10 recommendations, all sources
    "planning_full",  # unlimited plans, all decomposition templates
    "analytics_full",  # own analytics, 90 days + earnings projections
    # --- AI backgrounds + Wallpaper Maker (Dec 11 build) ---
    "wallpaper_maker_full",  # all wallpaper sizes (9:19.5, 16:9) + higher daily cap
    # --- AI Makers (Dec 11 continue-build 5) ---
    "makers_full",  # all maker styles + higher daily caps
})

#: Features only the owner account has (never on a paid plan).
OWNER_ONLY_FEATURES: frozenset[str] = frozenset({
    "rules_engine",  # automation rules CRUD + evaluation (owner-configured)
    "analytics_platform",  # platform-wide analytics (all users)
    "agent_workforce",  # owner-only Agent Workforce — never sold/invisible to users
    "agent_runs_basic",  # owner-only workforce runs (legacy flag, owner-only)
})

CREATOR_FEATURES: frozenset[str] = STARTER_FEATURES | CREATOR_ONLY_FEATURES

#: Extra entitlements Pro ($20/mo) adds on top of Creator (Dec 19, 2026).
PRO_ONLY_FEATURES: frozenset[str] = frozenset({
    "priority_queue_pro", "early_access_makers", "commercial_license",
    "designs_pro",  # tier ladder: Pro design pack (early-access designs/styles)
    "skills_pro",  # tier ladder: Pro skill pack (early makers, commercial use)
})
PRO_FEATURES: frozenset[str] = CREATOR_FEATURES | PRO_ONLY_FEATURES

#: Extra entitlements Studio ($50/mo) adds on top of Pro (Dec 19, 2026).
STUDIO_ONLY_FEATURES: frozenset[str] = frozenset({
    "priority_queue_studio", "team_workspace", "bulk_generation", "api_access",
    "designs_studio",  # tier ladder: Studio design pack (team/bulk/API design workflows)
    "skills_studio",  # tier ladder: Studio skill pack (team/API/bulk skills)
})
STUDIO_FEATURES: frozenset[str] = PRO_FEATURES | STUDIO_ONLY_FEATURES

OWNER_FEATURES: frozenset[str] = STUDIO_FEATURES | OWNER_ONLY_FEATURES

#: Minimal feature set for a user with no trial and no paid plan.
#: ``backgrounds`` (preset gallery + reset) is included for every
#: signed-in user — cosmetic, zero-cost, owner direction Dec 11, 2026
#: ("AI can make backgrounds for all the users"). AI generation itself
#: is a paid feature (``backgrounds_ai`` / ``wallpaper_maker``).
FREE_FEATURES: frozenset[str] = frozenset({
    "home", "account_settings", "support", "creator_tools", "backgrounds",
    # MAGICOFAAI-7 (Dec 14, 2026): background control for ALL users —
    # AI-generated custom backgrounds (1/day, see LIMITS) and Phone
    # Studio theme packs are open to the free tier. Paid tiers keep
    # higher caps, all wallpaper sizes, and the Wallpaper Maker.
    "backgrounds_ai", "phone_themes",
    # Continue-build 11 (Dec 15, 2026): one Daily AI Idea per day
    # for every signed-in user, free tier included (its own 1/day
    # cache cap; paid tiers keep the full maker suite + higher caps).
    "daily_idea_feed",
})

#: Extra entitlement Universe ($70/mo) adds on top of Studio (Dec 21, 2026).
UNIVERSE_ONLY_FEATURES: frozenset[str] = frozenset({
    "priority_queue_universe",
    "designs_universe",  # tier ladder: EVERY design pack, incl. future designs day one
    "skills_universe",  # tier ladder: EVERY skill, incl. future skills day one
})

#: Universe = EVERYTHING in the app + website: every Studio feature plus
#: the free-tier features, at the highest caps. Owner-only internals
#: (brain/agents/controls/financials, OWNER_ONLY_FEATURES) are NOT
#: included — they stay owner-only on every paid plan, Universe included.
UNIVERSE_FEATURES: frozenset[str] = (
    STUDIO_FEATURES | FREE_FEATURES | UNIVERSE_ONLY_FEATURES
)

#: Multiverse ($100/mo, Dec 23, 2026) = same everything-access as
#: Universe + priority marker; the extra value is credits/costs/caps.
#: Owner-only internals are never included.
MULTIVERSE_ONLY_FEATURES: frozenset[str] = frozenset({
    "priority_queue_multiverse", "designs_multiverse", "skills_multiverse",
})
MULTIVERSE_FEATURES: frozenset[str] = UNIVERSE_FEATURES | MULTIVERSE_ONLY_FEATURES

#: Owner = Universe + owner-only internals (and, via has_feature's
#: short-circuit, every future flag too), free forever.
OWNER_FEATURES = MULTIVERSE_FEATURES | OWNER_ONLY_FEATURES  # type: ignore[no-redef]

ALL_FEATURES: list[str] = sorted(OWNER_FEATURES | FREE_FEATURES)

# ------------------------------------------------------------- per-tier limits
#: Daily caps enforced by the gateway. ``None`` = unlimited (owner).
LIMITS: dict[str, dict[str, int | None]] = {
    "starter": {
        "characters": 5,
        "worlds": 1,
        "projects": 10,
        "daily_jobs": 25,
        "daily_cost_cents": 500,  # $5/day of would-be provider cost
        "image_generations_per_day": 25,
        "music_generations_per_day": 25,
        # --- intelligence caps (Dec 7 build) ---
        "rag_top_k": 3,
        "agent_runs_per_day": 0,  # owner-only workforce; 0 on every non-owner tier
        "pipeline_runs_per_day": 3,
        "voice_tts_per_day": 10,
        # --- non-AI intelligence caps (Dec 7 build) ---
        "search_top_k": 5,
        "recommendations_limit": 3,
        "plans_limit": 3,
        "wallpaper_generations_per_day": 5,  # AI background + wallpaper generations (Dec 11 build)
        "maker_image_generations_per_day": 5,  # AI Makers image generations (Dec 11 build 5)
        "maker_text_generations_per_day": 10,  # AI Makers text generations (Dec 11 build 5)
        "member_agents_limit": 3, "member_assistants_limit": 3,  # V11 Agent Maker cap
        "member_agent_runs_per_day": 20,
        "ai_network_collaborations_per_day": 5,
        "learning_sets_per_day": 5,
        "memory_items_limit": 100,
    },
    "creator": {  # fair use
        "characters": 21,
        "worlds": None,
        "projects": None,
        "daily_jobs": 200,
        "daily_cost_cents": 1000,
        "image_generations_per_day": 200,
        "music_generations_per_day": 200,
        # --- intelligence caps (Dec 7 build) ---
        "rag_top_k": 10,
        "agent_runs_per_day": 0,  # owner-only workforce; 0 on every non-owner tier
        "pipeline_runs_per_day": 50,
        "voice_tts_per_day": 200,
        # --- non-AI intelligence caps (Dec 7 build) ---
        "search_top_k": 20,
        "recommendations_limit": 10,
        "plans_limit": None,
        "wallpaper_generations_per_day": 50,  # AI background + wallpaper generations (Dec 11 build)
        "maker_image_generations_per_day": 50,  # AI Makers image generations (Dec 11 build 5)
        "maker_text_generations_per_day": 100,  # AI Makers text generations (Dec 11 build 5)
        "member_agents_limit": 20, "member_assistants_limit": 20,  # V11 Agent Maker cap
        "member_agent_runs_per_day": 200,
        "ai_network_collaborations_per_day": 50,
        "learning_sets_per_day": 50,
        "memory_items_limit": 1000,
    },
    "pro": {
        "characters": 50, "worlds": None, "projects": None,
        "daily_jobs": 500, "daily_cost_cents": 2000,
        "image_generations_per_day": 500, "music_generations_per_day": 500,
        "rag_top_k": 20, "agent_runs_per_day": 0, "pipeline_runs_per_day": 100,
        "voice_tts_per_day": 500, "search_top_k": 50, "recommendations_limit": 20,
        "plans_limit": None, "wallpaper_generations_per_day": 150,
        "maker_image_generations_per_day": 150, "maker_text_generations_per_day": 300,
        "member_agents_limit": 50, "member_assistants_limit": 50, "member_agent_runs_per_day": 500,
        "ai_network_collaborations_per_day": 150, "learning_sets_per_day": 150,
        "memory_items_limit": 5000,
    },
    "studio": {
        "characters": 100, "worlds": None, "projects": None,
        "daily_jobs": 1500, "daily_cost_cents": 5000,
        "image_generations_per_day": 1500, "music_generations_per_day": 1500,
        "rag_top_k": 50, "agent_runs_per_day": 0, "pipeline_runs_per_day": 300,
        "voice_tts_per_day": 1500, "search_top_k": 100, "recommendations_limit": 50,
        "plans_limit": None, "wallpaper_generations_per_day": 500,
        "maker_image_generations_per_day": 500, "maker_text_generations_per_day": 1000,
        "member_agents_limit": 200, "member_assistants_limit": 200, "member_agent_runs_per_day": 2000,
        "ai_network_collaborations_per_day": 500, "learning_sets_per_day": 500,
        "memory_items_limit": 20000,
    },
    "universe": {  # $70/mo: everything, highest caps (Dec 21, 2026)
        "characters": 200, "worlds": None, "projects": None,
        "daily_jobs": 3000, "daily_cost_cents": 7000,
        "image_generations_per_day": 3000, "music_generations_per_day": 3000,
        "rag_top_k": 100, "agent_runs_per_day": 0, "pipeline_runs_per_day": 600,
        "voice_tts_per_day": 3000, "search_top_k": 200, "recommendations_limit": 100,
        "plans_limit": None, "wallpaper_generations_per_day": 1000,
        "maker_image_generations_per_day": 1000, "maker_text_generations_per_day": 2000,
        "member_agents_limit": 500, "member_assistants_limit": 500, "member_agent_runs_per_day": 5000,
        "ai_network_collaborations_per_day": 1000, "learning_sets_per_day": 1000,
        "memory_items_limit": 50000,
        "directory_page_size_max": 60, "workflow_steps_max": 16,
        "compare_tools_max": 4, "saved_collections_max": 50,
    },
    "multiverse": {  # $100/mo: all features + most credits/lowest costs/highest caps
        "characters": 400, "worlds": None, "projects": None,
        "daily_jobs": 6000, "daily_cost_cents": 10000,
        "image_generations_per_day": 6000, "music_generations_per_day": 6000,
        "rag_top_k": 200, "agent_runs_per_day": 0, "pipeline_runs_per_day": 1200,
        "voice_tts_per_day": 6000, "search_top_k": 400, "recommendations_limit": 200,
        "plans_limit": None, "wallpaper_generations_per_day": 2000,
        "maker_image_generations_per_day": 2000, "maker_text_generations_per_day": 4000,
        "member_agents_limit": 1000, "member_assistants_limit": 1000, "member_agent_runs_per_day": 10000,
        "ai_network_collaborations_per_day": 2000, "learning_sets_per_day": 2000,
        "memory_items_limit": 100000,
        "directory_page_size_max": 60, "workflow_steps_max": 24,
        "compare_tools_max": 6, "saved_collections_max": 100,
    },
    # EVERYTHING (same as Universe $70) during the 7-day trial: identical caps.
    "trial": None,  # filled from "creator" below
    "owner": {
        "characters": None,
        "worlds": None,
        "projects": None,
        "daily_jobs": None,
        "daily_cost_cents": None,
        "image_generations_per_day": None,
        "music_generations_per_day": None,
        # --- intelligence caps (Dec 7 build): owner is uncapped ---
        "rag_top_k": None,
        "agent_runs_per_day": None,
        "pipeline_runs_per_day": None,
        "voice_tts_per_day": None,
        # --- non-AI intelligence caps (Dec 7 build): owner is uncapped ---
        "search_top_k": None,
        "recommendations_limit": None,
        "plans_limit": None,
        "wallpaper_generations_per_day": None,  # AI background + wallpaper generations (Dec 11 build)
        "maker_image_generations_per_day": None,  # AI Makers image generations (Dec 11 build 5)
        "maker_text_generations_per_day": None,  # AI Makers text generations (Dec 11 build 5)
        "member_agents_limit": None, "member_assistants_limit": None,  # V11 Agent Maker cap
        "member_agent_runs_per_day": None,
        "ai_network_collaborations_per_day": None,
        "learning_sets_per_day": None,
        "memory_items_limit": None,
    },
    "free": {
        "characters": 0,
        "worlds": 0,
        "projects": 0,
        "daily_jobs": 0,
        "daily_cost_cents": 0,
        "image_generations_per_day": 0,
        "music_generations_per_day": 0,
        # --- intelligence caps (Dec 7 build) ---
        "rag_top_k": 0,
        "agent_runs_per_day": 0,
        "pipeline_runs_per_day": 0,
        "voice_tts_per_day": 0,
        # --- non-AI intelligence caps (Dec 7 build) ---
        "search_top_k": 0,
        "recommendations_limit": 0,
        "plans_limit": 0,
        "wallpaper_generations_per_day": 1,  # free AI background generation (build 10; paid tiers 5/50)
        "maker_image_generations_per_day": 0,  # AI Makers image generations (Dec 11 build 5)
        "maker_text_generations_per_day": 0,  # AI Makers text generations (Dec 11 build 5)
        "member_agents_limit": 0, "member_assistants_limit": 0,  # V11 Agent Maker cap
        "member_agent_runs_per_day": 0,
        "ai_network_collaborations_per_day": 0,
        "learning_sets_per_day": 0,
        "memory_items_limit": 0,
    },
}

LIMITS["trial"] = dict(LIMITS["universe"])  # trial = Universe everything
LIMITS["locked"] = {k: (0 if v is not None else 0) for k, v in LIMITS["free"].items()}

#: Gateway job type -> required feature flag.
JOB_FEATURES: dict[str, str] = {
    "plan": "command_center",
    "chat": "command_center",
    "draft": "story_studio",
    "image": "image_studio",
    "video": "video_studio",
    "voice": "voice_studio_basic",
    "music": "music_studio",
    "3d": "cgi_3d_studio",
    "research": "command_center",
    "code": "ai_app_builder",
    "eval": "command_center",
}



# ------------------------------------------------- tier registry (build 10)
#: Data-driven tier definitions (Dec 14, 2026, MAGICOFAAI-7 "more
#: tiers"). This registry is the single place a tier is defined:
#: adding a tier is adding ONE entry here (feature set usually built
#: as ``STARTER_FEATURES | {...}``), one display entry in ``PLANS``,
#: and — only after explicit owner approval — a Stripe price. No
#: router changes: every gate resolves through this registry by
#: tier id. Prices: $5/$10 kept, Pro $20 / Studio $50 added Dec 19, 2026,
#: Universe $70 (everything) added Dec 21, 2026, owner
#: free forever; ``purchasable`` marks tiers checkout may sell.
TIER_DEFINITIONS: list[dict] = [
    {"id": "free", "name": "Free", "price_cents": 0, "purchasable": False,
     "features": FREE_FEATURES, "limits": LIMITS["free"]},
    {"id": "trial", "name": "Free trial", "price_cents": 0, "purchasable": False,
     "features": UNIVERSE_FEATURES, "limits": LIMITS["trial"]},
    {"id": "locked", "name": "Locked", "price_cents": 0, "purchasable": False,
     "features": frozenset({"account_settings", "support"}), "limits": LIMITS["locked"]},
    {"id": "starter", "name": "Starter", "price_cents": STARTER_PRICE_CENTS,
     "purchasable": True, "features": STARTER_FEATURES, "limits": LIMITS["starter"]},
    {"id": "creator", "name": "Creator", "price_cents": CREATOR_PRICE_CENTS,
     "purchasable": True, "features": CREATOR_FEATURES, "limits": LIMITS["creator"]},
    {"id": "pro", "name": "Pro", "price_cents": PRO_PRICE_CENTS,
     "purchasable": True, "features": PRO_FEATURES, "limits": LIMITS["pro"]},
    {"id": "studio", "name": "Studio", "price_cents": STUDIO_PRICE_CENTS,
     "purchasable": True, "features": STUDIO_FEATURES, "limits": LIMITS["studio"]},
    {"id": "universe", "name": "Universe", "price_cents": UNIVERSE_PRICE_CENTS,
     "purchasable": True, "features": UNIVERSE_FEATURES, "limits": LIMITS["universe"]},
    {"id": "multiverse", "name": "Multiverse", "price_cents": MULTIVERSE_PRICE_CENTS,
     "purchasable": True, "features": MULTIVERSE_FEATURES, "limits": LIMITS["multiverse"]},
    {"id": "owner", "name": "Owner", "price_cents": 0, "purchasable": False,
     "features": OWNER_FEATURES, "limits": LIMITS["owner"]},
]
TIERS_BY_ID: dict[str, dict] = {t["id"]: t for t in TIER_DEFINITIONS}


def tier_definition(tier: str) -> dict:
    """Registry entry for a tier id (falls back to free)."""
    return TIERS_BY_ID.get(tier, TIERS_BY_ID["free"])


#: Human-readable caps shown in-app (subscription details, build 10).
CAP_LABELS: dict[str, str] = {
    "maker_image_generations_per_day": "AI image maker generations/day",
    "maker_text_generations_per_day": "AI text maker generations/day",
    "wallpaper_generations_per_day": "AI background/wallpaper generations/day",
    "characters": "Characters",
    "worlds": "Worlds",
    "projects": "Projects",
    "member_agents_limit": "Personal AI agents",
    "member_assistants_limit": "Personal AI assistants",
    "member_agent_runs_per_day": "Personal agent runs/day",
    "ai_network_collaborations_per_day": "AI Network collaborations/day",
    "learning_sets_per_day": "Learning sets/day",
    "memory_items_limit": "Personal memory items",
    "agent_runs_per_day": "Agent workforce runs/day",
    "voice_tts_per_day": "Voice generations/day",
}


def caps_summary(tier: str) -> list[dict]:
    """[{key,label,value}] caps for display; value None = unlimited."""
    limits = tier_definition(tier)["limits"]
    return [{"key": k, "label": label, "value": limits.get(k)}
            for k, label in CAP_LABELS.items()
            if k in limits and (tier == "owner" or k != "agent_runs_per_day")]


# ------------------------------------------------------------------- helpers
def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _as_aware(value: dt.datetime | None) -> dt.datetime | None:
    """SQLite strips tzinfo on read, so datetimes come back naive; treat
    naive values as UTC so Python comparisons with aware datetimes work."""
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=dt.timezone.utc)
    return value


def is_owner(user: m.User) -> bool:
    """True for the designated owner account — role or email match."""
    return user.role == "owner" or user.email.lower() == OWNER_EMAIL.lower()


def latest_subscription(db: Session, user: m.User) -> m.Subscription | None:
    """Newest subscription row, whatever its status.

    WARNING (v40 abandoned-checkout fix): checkout inserts a newest
    ``incomplete`` row before payment, so the newest row is NOT
    necessarily the row that grants access. Tier/access resolution
    must use :func:`access_subscription` /
    :func:`effective_subscription`; this stays for literal-latest
    reads and as the fallback when nothing grants access."""
    return (
        db.query(m.Subscription)
        .filter(m.Subscription.user_id == user.id)
        .order_by(m.Subscription.created_at.desc())
        .first()
    )


def _subscriptions_newest_first(db: Session,
                                user: m.User) -> list[m.Subscription]:
    return (
        db.query(m.Subscription)
        .filter(m.Subscription.user_id == user.id)
        .order_by(m.Subscription.created_at.desc())
        .all()
    )


def _trial_ends_at(db: Session, user: m.User) -> dt.datetime | None:
    """Account trial end: the user row's 7-day trial, extended only
    by a genuinely trialing subscription row. An abandoned
    (incomplete/incomplete_expired/unpaid) checkout row copies
    ``user.trial_ends_at`` at creation and must neither shorten nor
    veto the trial (v40)."""
    candidates = [_as_aware(user.trial_ends_at)]
    for sub in _subscriptions_newest_first(db, user):
        if sub.status == "trialing" and sub.trial_ends_at:
            candidates.append(_as_aware(sub.trial_ends_at))
    known = [c for c in candidates if c is not None]
    return max(known) if known else None


def trial_active(db: Session, user: m.User) -> bool:
    """True while the user's 7-day trial is still running.

    The trial is account-level: an abandoned checkout on top of it
    (incomplete/incomplete_expired/unpaid newest row) leaves the
    trial running; incomplete never grants a paid tier by itself."""
    ends = _trial_ends_at(db, user)
    return bool(ends and ends > _utcnow())


def _trial_days_left(db: Session, user: m.User) -> int:
    if not trial_active(db, user):
        return 0
    ends = _trial_ends_at(db, user)
    if not ends:
        return 0
    import math
    return max(0, math.ceil((ends - _utcnow()).total_seconds() / 86400))


# --- Subscription lapse lockout (James, Dec 23, 2026 6:05 PM EST) ---
# Paid access runs through the end of the paid period. If the month
# ends without a successful renewal (canceled, unpaid, past-due past
# grace), the account AUTOMATICALLY LOCKS until they renew: no planet
# exploration/actions/generations/quests/building/publishing; data,
# creations, home galaxy and credits are preserved frozen, never
# deleted. Locked users can still sign in to renew, manage payment,
# view pricing/legal, export/delete own data, and get support.
# Trial expiry locks the same way. Owner James never locked.
# Paid-through is derived from the latest PAID invoice (no schema
# change): a monthly period is 32 days from payment (month + buffer
# for Stripe retry timing); past_due gets a 3-day grace after that.
PERIOD_DAYS = 32
PAST_DUE_GRACE_DAYS = 3


def paid_through(db: Session, user: m.User, sub) -> dt.datetime | None:
    """End of the current paid period, or None if never paid."""
    if sub is None:
        return None
    inv = (
        db.query(m.Invoice)
        .filter(m.Invoice.user_id == user.id, m.Invoice.status == "paid")
        .order_by(m.Invoice.issued_at.desc())
        .first()
    )
    base = _as_aware(inv.issued_at) if inv else _as_aware(sub.created_at)
    if base is None:
        return None
    return base + dt.timedelta(days=PERIOD_DAYS)


def subscription_access(db: Session, user: m.User, sub) -> tuple[bool, str]:
    """(has_access, reason) for a purchasable-plan subscription row."""
    if sub is None or sub.plan not in PURCHASABLE_PLAN_IDS:
        return False, "no_subscription"
    through = paid_through(db, user, sub)
    now = _utcnow()
    if sub.status in ("active", "trialing"):
        # Active rows still lock automatically once the paid period
        # ends without a renewal invoice (webhook-miss proof).
        if through is None or now <= through:
            return True, "active"
        return False, "period_ended_unpaid"
    if sub.status == "canceled":
        # Cancellation stops future billing; access to period end.
        if through is not None and now <= through:
            return True, "canceled_until_period_end"
        return False, "canceled_period_ended"
    if sub.status == "past_due":
        if through is not None and now <= through + dt.timedelta(days=PAST_DUE_GRACE_DAYS):
            return True, "past_due_grace"
        return False, "past_due_grace_ended"
    # unpaid / incomplete / incomplete_expired / paused / unknown
    return False, f"status_{sub.status}"


def access_subscription(db: Session,
                        user: m.User) -> m.Subscription | None:
    """Newest subscription row that actually GRANTS access (v40).

    Abandoned-checkout fix (James-approved): checkout creates the
    newest row as ``incomplete`` before payment, so a paying Creator
    who abandons a Multiverse checkout used to read as locked.
    Resolution now scans newest-first and picks the first row whose
    status/period grants access (active/trialing in period,
    canceled until period end, past_due inside grace), ignoring
    incomplete/incomplete_expired/unpaid rows whenever a granting
    row exists. Incomplete never grants a tier by itself."""
    for sub in _subscriptions_newest_first(db, user):
        access, _reason = subscription_access(db, user, sub)
        if access:
            return sub
    return None


def effective_subscription(db: Session,
                           user: m.User) -> m.Subscription | None:
    """The subscription that represents the account: the granting
    row when one exists, else the literal newest row (so lock
    reasons/messages and cancel/reactivate of a lone abandoned
    checkout keep their pre-v40 behavior)."""
    return access_subscription(db, user) or latest_subscription(db, user)


def lock_reason(db: Session, user: m.User) -> str | None:
    """Why the account is locked (None = not locked / owner)."""
    if is_owner(user):
        return None
    sub = effective_subscription(db, user)
    access, reason = subscription_access(db, user, sub)
    if access or trial_active(db, user):
        return None
    if sub is not None and sub.plan in PURCHASABLE_PLAN_IDS:
        return reason
    return "trial_ended"


def lock_message(db: Session, user: m.User) -> str:
    reason = lock_reason(db, user) or "trial_ended"
    if reason == "trial_ended":
        head = "Your 7-day free trial ended and your account is locked."
    elif reason.startswith("past_due"):
        head = ("Your renewal payment failed and the grace period ended, "
                "so your account is locked.")
    elif reason.startswith("canceled"):
        head = ("Your subscription period ended without renewal, so your "
                "account is locked.")
    else:
        head = ("Your subscription month ended without a successful "
                "renewal payment, so your account is locked.")
    return (f"{head} Renew a subscription ($5-$100/mo) inside Magic of AI "
            "to unlock immediately when payment succeeds. Your creations, "
            "home galaxy, explored planets and credit balance are preserved "
            "frozen — nothing is deleted. All sales are final (no-refunds "
            "policy); unused credits/allowance have no cash value.")


def get_user_tier(db: Session, user: m.User) -> str:
    """Effective tier: owner|<plan>|trial|locked (lapse = locked)."""
    if is_owner(user):
        return "owner"
    sub = access_subscription(db, user)
    if sub is not None:
        return sub.plan
    if trial_active(db, user):
        return "trial"
    return "locked"  # trial/subscription ended unpaid: locked until renewal


def features_for_tier(tier: str) -> frozenset[str]:
    return tier_definition(tier)["features"]


def limits_for_tier(tier: str) -> dict[str, int | None]:
    return dict(tier_definition(tier)["limits"])


def entitlements_for(db: Session, user: m.User) -> dict:
    """Tier + feature-flag map + limits for the current user."""
    tier = get_user_tier(db, user)
    # Effective (granting) row, not an abandoned incomplete checkout
    # sitting on top of a paying subscription (v40).
    sub = effective_subscription(db, user)
    allowed = features_for_tier(tier)
    trial_ends = _trial_ends_at(db, user)
    from core import credits as _credits
    _c = _credits.ensure_grants(db, user)
    return {
        "credits": {"balance": _c["balance"], "monthly_allowance": _c["monthly_allowance"],
                    "unlimited": _c["unlimited"]},
        "tier": tier,
        "locked": tier == "locked",
        "lock_reason": lock_reason(db, user) if tier == "locked" else None,
        "paid_through": (paid_through(db, user, sub).isoformat()
                         if sub and paid_through(db, user, sub) else None),
        "unlock": (lock_message(db, user) if tier == "locked" else None),
        "tier_name": tier_definition(tier)["name"],
        "purchasable_tiers": [t["id"] for t in TIER_DEFINITIONS if t["purchasable"]],
        "caps": caps_summary(tier),
        "plan": "owner" if tier == "owner" else (sub.plan if sub and sub.status in ("active", "trialing") else tier),
        "status": sub.status if sub else ("active" if tier == "owner" else None),
        "trial_active": trial_active(db, user),
        "trial_days": TRIAL_DAYS,
        "trial_days_left": _trial_days_left(db, user),
        "trial_ends_at": trial_ends.isoformat() if trial_ends else None,
        "features": {name: name in allowed for name in ALL_FEATURES
                     if tier == "owner" or name not in OWNER_ONLY_FEATURES},
        "limits": {k: v for k, v in limits_for_tier(tier).items()
                   if tier == "owner" or k != "agent_runs_per_day"},
        "ladder": dict(TIER_LADDER.get(tier, {})),
    }


def has_feature(db: Session, user: m.User, feature: str) -> bool:
    """True when the user's tier includes ``feature``.

    Standing owner rule: the owner gets everything free forever, present
    AND future — any feature check returns True for the owner, including
    flags that do not exist yet (so a newly added feature is automatically
    included for the owner and never paywalled). Regular users are checked
    against their tier's feature set.
    """
    if is_owner(user):
        return True
    return feature in features_for_tier(get_user_tier(db, user))


#: Subscription rank for tier-gating AI tools (Dec 21, 2026):
#: more money, more tools. Trial = Universe (everything, 7 days),
#: owner above all (everything free forever), locked/free = none.
TIER_RANK: dict[str, int] = {"locked": 0, "free": 0, "starter": 1,
                             "creator": 2, "pro": 3, "studio": 4,
                             "universe": 5, "trial": 5, "multiverse": 6, "owner": 7}
TIER_PRICE_LABEL = {"starter": "Starter ($5/mo)", "creator": "Creator ($10/mo)",
                    "pro": "Pro ($20/mo)", "studio": "Studio ($50/mo)",
                    "universe": "Universe ($70/mo)",
                    "multiverse": "Multiverse ($100/mo)"}


def tier_rank(tier: str) -> int:
    return TIER_RANK.get(tier, 0)


def require_min_tier(db: Session, user: m.User, min_tier: str,
                     what: str = "This AI tool") -> None:
    """403 unless the user's subscription rank reaches ``min_tier``."""
    tier = get_user_tier(db, user)
    if tier_rank(tier) >= tier_rank(min_tier):
        return
    if tier == "locked":
        detail = lock_message(db, user)
    else:
        detail = (f"{what} requires the {TIER_PRICE_LABEL.get(min_tier, min_tier)} "
                  f"plan or higher (or the 7-day free trial, which includes "
                  f"everything). Your current plan: {tier}. Upgrade in "
                  f"Subscriptions — more money, more tools.")
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)


def require_feature(db: Session, user: m.User, feature: str) -> None:
    """Raise 403 unless the user's tier includes ``feature``.

    Used by routers and the gateway. The error names the tier that unlocks it.
    """
    if has_feature(db, user, feature):
        return
    if get_user_tier(db, user) == "locked":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail=lock_message(db, user))
    if feature in OWNER_ONLY_FEATURES:
        detail = f"Feature '{feature}' is available only to the platform owner."
    elif feature in MULTIVERSE_ONLY_FEATURES:
        detail = f"Feature '{feature}' requires the Multiverse plan ($100/mo)."
    elif feature in UNIVERSE_ONLY_FEATURES:
        detail = f"Feature '{feature}' requires the Universe plan ($70/mo) or Multiverse ($100/mo)."
    elif feature in STUDIO_ONLY_FEATURES:
        detail = f"Feature '{feature}' requires the Studio plan ($50/mo), Universe ($70/mo) or Multiverse ($100/mo)."
    elif feature in PRO_ONLY_FEATURES:
        detail = f"Feature '{feature}' requires the Pro plan ($20/mo), Studio ($50/mo), Universe ($70/mo) or Multiverse ($100/mo)."
    elif feature in CREATOR_ONLY_FEATURES:
        detail = f"Feature '{feature}' requires the Creator plan ($10/mo) or the 7-day free trial."
    else:
        detail = f"Feature '{feature}' is not included in your current plan."
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)


def plan_or_404(plan_id: str) -> dict:
    plan = PLANS.get(plan_id)
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"plan must be one of {sorted(PLANS)}",
        )
    return plan


def _checkout_available(plan_id: str) -> bool:
    try:
        from core import stripe_client as _stripe
        return _stripe.checkout_available(plan_id)
    except Exception:
        return False


def plan_out(plan_id: str) -> dict:
    """Public plan representation (used by /subscriptions/plans and /billing/plans)."""
    plan = PLANS[plan_id]
    from core import credits as _credits
    monthly = _credits.MONTHLY_CREDITS.get(plan_id, 0)
    return {
        "id": plan["id"],
        "name": plan["name"],
        "price_cents": plan["price_cents"],
        "currency": plan["currency"],
        "interval": plan["interval"],
        "trial_days": plan["trial_days"],
        "features": list(plan["features"]),
        "caps": caps_summary(plan_id),
        # Per-tier monthly credit allowance (Dec 19, 2026) + trial amount,
        # so pricing surfaces can show them without hard-coding.
        "credits": {"monthly": monthly, "monthly_allowance": monthly,
                    "trial": _credits.MONTHLY_CREDITS.get("trial", 0),
                    "trial_days": plan["trial_days"]},
        "purchasable": tier_definition(plan_id)["purchasable"],
        # Honest checkout state: live only when this deployment has
        # the plan's Stripe Price ID; Multiverse shows "activating"
        # until James pastes STRIPE_PRICE_MULTIVERSE into Vercel.
        "checkout_available": _checkout_available(plan_id),
        "checkout_state": "live" if _checkout_available(plan_id) else "activating",
        # Tier ladder split (designs/features/skills) for pricing UI.
        "ladder": dict(TIER_LADDER.get(plan_id, {})),
    }
