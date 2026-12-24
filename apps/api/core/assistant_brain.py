"""Wizard brain — the assistant that feels brilliant (AI DEPTH worker).

Every answer is built the same way, whether or not a real model is
connected:

1. **Grounded in the user's own stuff first** — RAG retrieval over their
   ingested documents, canon-graph entities matching the request, and
   their recent projects. Every hit becomes a citation the UI shows.
2. **Conversation memory** — short-term (recent turns in this
   conversation) + long-term (the RAG / canon hits above).
3. **Multi-step planning** — the request is broken into visible plan
   steps, executed via the agent workforce (planner → writer → critic →
   editor) for creation requests or the model gateway for answers, and
   narrated step by step.
4. **Explanation** — the wizard says what he did and why, in the
   ``explanation`` list returned with every reply.

With no provider configured the gateway returns honestly-labelled stub
output and the brain says so plainly — it never presents a stub as a
real answer. With a key set (Gemini's free tier is the default hosted
route) the same pipeline lights up with real generation.
"""

from __future__ import annotations

import re

from sqlalchemy.orm import Session

import db_models as m

from . import agents, gateway, makers, plans, providers, rag, wallpapers
from .ids import as_uuid

WIZARD_NAME = "Gody"

#: Fast mode provider priority (Dec 10, 2026: Groq was dropped entirely
#: per owner direction — "Don't use Groq no more"). Gemini Flash is the
#: primary fast free route (generous free tier, fast, and the user's
#: Google AI key is the priority key); OpenRouter :free models and
#: Cloudflare Workers AI are the fallbacks (both live Dec 10, 2026);
#: NVIDIA NIM is prototyping-only; local Ollama is last.
# P0 Dec 20, 2026: Fast mode serves regular users, so Cohere (trial /
# non-commercial) and Cerebras (card-required lane) are not fast
# routes; NVIDIA NIM (prototyping only) stays out too.
# v35 (Dec 24, 2026): non-Google + keyless first, Gemini labelled
# last fallback only (James: other AI besides Google, no new keys).
FAST_PROVIDERS: tuple[str, ...] = ("cloudflare_workers_ai", "openrouter", "kilo", "pollinations", "gemini")  # cloud network only
FAST_MODELS: dict[str, str] = {
    "gemini": "gemini-3.5-flash-lite",
    "openrouter": "openrouter/free",  # Dec 23, 2026: GLM 429ed, router is default; GLM fallback
    "cloudflare_workers_ai": "@cf/qwen/qwen2.5-coder-32b-instruct",
    "nvidia-nim": "nvidia/nemotron-3.5-lightning-30b-a3b",
    "cohere": "command-a-03-2025",
    "pollinations": "openai",
    "cerebras": "gpt-oss-120b",
}


def fast_provider() -> str | None:
    """First configured Fast-mode provider in priority order, or None.

    Provider-agnostic: no single vendor is hard-coded as the fast route.
    """
    configured = providers.configured_adapters()
    for name in FAST_PROVIDERS:
        if name in configured:
            return name
    return None

#: Creation keywords -> agent workforce department.
CREATE_DEPARTMENTS: dict[str, str] = {
    "story": "story", "poem": "story", "poetry": "story", "tale": "story",
    "novel": "story", "chapter": "story", "script": "story", "screenplay": "story",
    "song": "music", "lyrics": "music", "music": "music", "melody": "music",
    "comic": "comic", "manga": "comic",
    "character": "character", "hero": "character", "villain": "character",
    "world": "world", "setting": "world", "kingdom": "world", "map": "world",
    "code": "code", "app": "code", "website": "code", "function": "code",
    "lesson": "learning", "course": "learning", "teach": "learning",
    "business": "business", "marketing": "business", "pitch": "business",
}

CREATE_VERBS = ("write", "draft", "create", "make", "compose", "generate",
                "brainstorm", "invent", "plan", "outline", "design")

#: AI Maker requests Gody can execute directly from chat
#: (continue-build 5): keyword -> maker kind. "wallpaper" and
#: "background" route to the Wallpaper Maker core; the rest to the
#: AI Makers core. Checked before the generic image_request intent so
#: "make me a logo" generates a logo instead of pointing at a studio.
MAKER_KEYWORDS: tuple[tuple[str, str], ...] = (
    # Continue-build 33 first: "paper airplane"
    # contains the pricing words pay/plan, "secret
    # code" must beat the code department, "fortune
    # teller" must beat fortune cookies, rest
    # unambiguous.
    ("snow globes", "snow_globe"),
    ("snow globe", "snow_globe"),
    ("paper airplanes", "paper_airplane"),
    ("paper airplane", "paper_airplane"),
    ("paper planes", "paper_airplane"),
    ("paper plane", "paper_airplane"),
    ("fortune tellers", "fortune_teller"),
    ("fortune teller", "fortune_teller"),
    ("cootie catcher", "fortune_teller"),
    ("magic potions", "magic_potion"),
    ("magic potion", "magic_potion"),
    ("potion recipe", "magic_potion"),
    ("dragon eggs", "dragon_egg"),
    ("dragon egg", "dragon_egg"),
    ("secret codes", "secret_code"),
    ("secret code", "secret_code"),
    ("secret cipher", "secret_code"),
    # Continue-build 32 first: "beach/rain day plan"
    # must beat the pricing word plan, "lemonade
    # stand" and "club rules" must beat pricing and
    # book-club words, rest unambiguous.
    ("beach day plan", "beach_day_plan"),
    ("beach day ideas", "beach_day_plan"),
    ("beach day", "beach_day_plan"),
    ("blanket fort", "blanket_fort"),
    ("lemonade stand", "lemonade_stand"),
    ("lemonade", "lemonade_stand"),
    ("kite design", "kite_design"),
    ("kite", "kite_design"),
    ("rain day plan", "rain_day_plan"),
    ("rain day ideas", "rain_day_plan"),
    ("rain day", "rain_day_plan"),
    ("clubhouse rules", "club_rules"),
    ("club rules", "club_rules"),
    # Continue-build 31 first: "sleepover/snow day/
    # parade plan" must beat the pricing word plan,
    # "talent show" must beat the story/script
    # department, and "treehouse/handshake" are
    # unambiguous.
    ("talent show", "talent_show"),
    ("sleepover plan", "sleepover_plan"),
    ("sleepover ideas", "sleepover_plan"),
    ("sleepover", "sleepover_plan"),
    ("snow day plan", "snow_day_plan"),
    ("snow day ideas", "snow_day_plan"),
    ("snow day", "snow_day_plan"),
    ("treehouse design", "treehouse_design"),
    ("tree house design", "treehouse_design"),
    ("treehouse", "treehouse_design"),
    ("tree house", "treehouse_design"),
    ("secret handshake", "secret_handshake"),
    ("handshake", "secret_handshake"),
    ("parade plan", "parade_plan"),
    ("parade ideas", "parade_plan"),
    ("parade", "parade_plan"),
    # Continue-build 30 first: "party plan" must beat
    # the pricing word plan, "campfire story" must beat
    # the story department, "treasure map" must beat the
    # world/map department, "robot" and "lullaby" must
    # beat the music/character departments, and "game
    # night" must beat the board-game/trivia makers.
    ("party plan", "party_plan"),
    ("party ideas", "party_plan"),
    ("campfire stories", "campfire_story"),
    ("campfire story", "campfire_story"),
    ("campfire tale", "campfire_story"),
    ("treasure hunt map", "treasure_map"),
    ("treasure map", "treasure_map"),
    ("robot design", "robot_design"),
    ("robot maker", "robot_design"),
    ("robot", "robot_design"),
    ("game night", "game_night"),
    ("lullabies", "lullaby"),
    ("lullaby", "lullaby"),
    # Continue-build 29 first: "picnic plan" must beat
    # the pricing word plan, "photo challenge" must beat
    # the generic image/photo request, "karaoke" must
    # beat the music department, and "puppet show" must
    # beat the story/script department.
    ("picnic plan", "picnic_plan"),
    ("picnic ideas", "picnic_plan"),
    ("picnic", "picnic_plan"),
    ("stargazing guide", "stargazing"),
    ("star gazing", "stargazing"),
    ("stargazing", "stargazing"),
    ("photo challenges", "photo_challenge"),
    ("photo challenge", "photo_challenge"),
    ("photography challenge", "photo_challenge"),
    ("kindness challenge", "kindness_challenge"),
    ("kindness ideas", "kindness_challenge"),
    ("karaoke night", "karaoke_night"),
    ("karaoke setlist", "karaoke_night"),
    ("karaoke", "karaoke_night"),
    ("puppet show", "puppet_show"),
    ("puppet script", "puppet_show"),
    # Continue-build 28 first: all six phrases are
    # unambiguous; "superhero" must beat the character
    # department/action, "camping guide/tips" must beat
    # packing/travel, and the rest must beat the pricing
    # words plan/pay/cost when they appear alongside.
    ("craft projects", "craft_project"),
    ("craft project", "craft_project"),
    ("craft ideas", "craft_project"),
    ("superhero", "superhero"),
    ("super hero", "superhero"),
    ("mocktail recipes", "mocktail"),
    ("mocktails", "mocktail"),
    ("mocktail", "mocktail"),
    ("fortune cookies", "fortune_cookie"),
    ("fortune cookie", "fortune_cookie"),
    ("camping guide", "camping_guide"),
    ("camping tips", "camping_guide"),
    ("camping checklist", "camping_guide"),
    ("compliment ideas", "compliment"),
    ("compliments", "compliment"),
    ("compliment", "compliment"),
    # Continue-build 27: "business plan" must beat
    # the pricing words plan/pay/cost and the business
    # department; "coding challenge" / "science
    # experiment" / "art challenge" / "dance routine" /
    # "phrasebook" are unambiguous phrases.
    ("business plan", "business_plan"),
    ("plan for my business", "business_plan"),
    ("coding challenges", "coding_challenge"),
    ("coding challenge", "coding_challenge"),
    ("programming challenges", "coding_challenge"),
    ("code challenges", "coding_challenge"),
    ("phrasebook", "phrasebook"),
    ("travel phrases", "phrasebook"),
    ("useful phrases", "phrasebook"),
    ("science experiments", "science_experiment"),
    ("science experiment", "science_experiment"),
    ("art challenges", "art_challenge"),
    ("art challenge", "art_challenge"),
    ("drawing challenges", "art_challenge"),
    ("drawing challenge", "art_challenge"),
    ("dance routine", "dance_routine"),
    ("dance steps", "dance_routine"),
    # Continue-build 26 first: "magic trick" must beat
    # magic spell/item; "fundraiser" / "bucket list" must
    # beat the pricing words plan/pay/cost; the rest are
    # unambiguous phrases.
    ("bucket list", "bucket_list"),
    ("guided meditation", "meditation"),
    ("meditation script", "meditation"),
    ("meditation for", "meditation"),
    ("magic tricks", "magic_trick"),
    ("magic trick", "magic_trick"),
    ("board game", "board_game"),
    ("hashtag ideas", "hashtag_gen"),
    ("hashtags for", "hashtag_gen"),
    ("hashtags", "hashtag_gen"),
    ("fundraiser ideas", "fundraiser"),
    ("fundraising ideas", "fundraiser"),
    ("fundraiser", "fundraiser"),
    ("fundraising", "fundraiser"),
    # Continue-build 25 first: "grant proposal" / "pet care
    # plan" must beat the pricing words plan/cost; "book
    # club" must beat book picks/cover; the rest are
    # unambiguous phrases.
    ("grant proposal", "grant_proposal"),
    ("proposal for a grant", "grant_proposal"),
    ("book club questions", "book_club"),
    ("book club discussion", "book_club"),
    ("questions for my book club", "book_club"),
    ("book club", "book_club"),
    ("pet care plan", "pet_care_plan"),
    ("care plan for my pet", "pet_care_plan"),
    ("care plan for my dog", "pet_care_plan"),
    ("care plan for my cat", "pet_care_plan"),
    ("word puzzles", "puzzle_maker"),
    ("logic puzzles", "puzzle_maker"),
    ("make puzzles", "puzzle_maker"),
    ("puzzles about", "puzzle_maker"),
    ("tongue twisters", "tongue_twister"),
    ("tongue twister", "tongue_twister"),
    ("time capsule", "time_capsule"),
    # Continue-build 24: "garden plan" / "press
    # release" must beat the pricing words plan/cost;
    # "comic script" must beat comic page / story script;
    # "wedding vows" must beat the wedding toast speech
    # keyword; the rest are unambiguous phrases.
    ("press release", "press_release"),
    ("debate prep", "debate_prep"),
    ("prepare for a debate", "debate_prep"),
    ("prepare for my debate", "debate_prep"),
    ("debate points", "debate_prep"),
    ("wedding vows", "wedding_vows"),
    ("vows for my wedding", "wedding_vows"),
    ("garden plan", "garden_plan"),
    ("plan my garden", "garden_plan"),
    ("plan a garden", "garden_plan"),
    ("comic script", "comic_script"),
    ("script for my comic", "comic_script"),
    ("vocabulary builder", "vocabulary_builder"),
    ("vocabulary words", "vocabulary_builder"),
    ("vocab words", "vocabulary_builder"),
    ("build my vocabulary", "vocabulary_builder"),
    # Continue-build 23 first: "lesson plan" / "video script"
    # must beat the pricing words plan/cost and the story
    # department ("script"); "magic item" must not fall
    # through to magic spell; the rest are unambiguous.
    ("magic items", "magic_item"),
    ("magic item", "magic_item"),
    ("video script", "video_script"),
    ("script for my video", "video_script"),
    ("podcast outline", "podcast_outline"),
    ("podcast episode outline", "podcast_outline"),
    ("outline for my podcast", "podcast_outline"),
    ("journal prompts", "journal_prompts"),
    ("journaling prompts", "journal_prompts"),
    ("lesson plan", "lesson_plan"),
    ("plan a lesson", "lesson_plan"),
    ("quest ideas", "quest_maker"),
    ("quests for", "quest_maker"),
    ("quest for my", "quest_maker"),
    ("make a quest", "quest_maker"),
    ("create a quest", "quest_maker"),
    # Continue-build 22 first: "study plan" / "date ideas" /
    # "ad copy" must beat the pricing words plan/cost and the
    # business department; "book picks" must not fall through
    # to book cover/blurb; the rest are unambiguous phrases.
    ("book recommendations", "book_picker"),
    ("book picks", "book_picker"),
    ("pick a book", "book_picker"),
    ("what book to read", "book_picker"),
    ("study plan", "study_plan"),
    ("study schedule", "study_plan"),
    ("date night ideas", "date_ideas"),
    ("date ideas", "date_ideas"),
    ("scavenger hunt", "scavenger_hunt"),
    ("magic spells", "magic_spell"),
    ("magic spell", "magic_spell"),
    ("spell for my character", "magic_spell"),
    ("ad copy", "ad_copy"),
    ("advertising copy", "ad_copy"),
    ("write an ad", "ad_copy"),
    ("make an ad", "ad_copy"),
    # Continue-build 21 first: "movie night picks" /
    # "movie recommendations" must beat the video_request
    # fallthrough; "elevator pitch" must beat the business
    # department; the rest are unambiguous phrases.
    ("interview prep", "interview_prep"),
    ("prepare for my interview", "interview_prep"),
    ("prepare for an interview", "interview_prep"),
    ("interview questions", "interview_prep"),
    ("practice interview", "interview_prep"),
    ("pros and cons", "pros_cons"),
    ("pros & cons", "pros_cons"),
    ("movie night picks", "movie_picker"),
    ("movie recommendations", "movie_picker"),
    ("movie picks", "movie_picker"),
    ("pick a movie", "movie_picker"),
    ("what movie to watch", "movie_picker"),
    ("meeting agenda", "meeting_agenda"),
    ("agenda for my meeting", "meeting_agenda"),
    ("agenda for the meeting", "meeting_agenda"),
    ("elevator pitch", "elevator_pitch"),
    ("icebreaker questions", "icebreaker"),
    ("icebreakers", "icebreaker"),
    ("icebreaker", "icebreaker"),
    ("ice breaker", "icebreaker"),
    # Continue-build 20 first: "study flashcards" must beat the
    # bare "flashcards" Learning Studio action below (maker
    # keywords are checked before actions); "birthday message"
    # must not fall through to greeting-card/speech keywords.
    ("slogan", "slogan_tagline"),
    ("tagline", "slogan_tagline"),
    ("birthday message", "birthday_message"),
    ("birthday wishes", "birthday_message"),
    ("study flashcards", "study_flashcards"),
    ("flashcards for studying", "study_flashcards"),
    ("packing list", "packing_list"),
    ("what to pack", "packing_list"),
    ("habit plan", "habit_plan"),
    ("build a habit", "habit_plan"),
    ("newsletter draft", "newsletter_draft"),
    ("newsletter", "newsletter_draft"),
    # Continue-build 19: "holiday greeting" must beat the
    # "greeting card" image keyword below; "write a review" /
    # "faq" / "mission statement" are unambiguous.
    ("farewell message", "farewell_message"),
    ("goodbye message", "farewell_message"),
    ("say goodbye to", "farewell_message"),
    ("farewell note", "farewell_message"),
    ("get well message", "get_well_message"),
    ("get-well message", "get_well_message"),
    ("feel better message", "get_well_message"),
    ("holiday greeting", "holiday_greeting"),
    ("holiday message", "holiday_greeting"),
    ("christmas greeting", "holiday_greeting"),
    ("new year greeting", "holiday_greeting"),
    ("review helper", "review_helper"),
    ("write a review", "review_helper"),
    ("help me write a review", "review_helper"),
    ("draft a review", "review_helper"),
    ("frequently asked questions", "faq_generator"),
    ("faq", "faq_generator"),
    ("mission statement", "mission_statement"),
    # Continue-build 18: "welcome message" / "event
    # description" / "backstory" / "world lore" are unambiguous;
    # apology/congratulations phrases must not fall through to
    # email/greeting-card keywords below.
    ("apology letter", "apology_letter"),
    ("apologize to", "apology_letter"),
    ("say sorry to", "apology_letter"),
    ("congratulations message", "congrats_message"),
    ("congrats message", "congrats_message"),
    ("congratulate", "congrats_message"),
    ("welcome message", "welcome_message"),
    ("welcome note", "welcome_message"),
    ("event description", "event_description"),
    ("describe my event", "event_description"),
    ("character backstory", "character_backstory"),
    ("backstory for", "character_backstory"),
    ("backstory", "character_backstory"),
    ("world lore", "world_lore"),
    ("lore entry", "world_lore"),
    ("lore for my world", "world_lore"),
    # Continue-build 17 first: invitation *wording* must beat the
    # bare "invitation" -> flyer (image) keyword below; the rest
    # are unambiguous.
    ("thank-you note", "thank_you_note"),
    ("thank you note", "thank_you_note"),
    ("invitation wording", "invitation"),
    ("words for my invitation", "invitation"),
    ("invitation text", "invitation"),
    ("write an invitation", "invitation"),
    ("write the invitation", "invitation"),
    ("social bio", "social_bio"),
    ("bio for my", "social_bio"),
    ("instagram bio", "social_bio"),
    ("tiktok bio", "social_bio"),
    ("profile bio", "social_bio"),
    ("username", "username_gen"),
    ("chapter outline", "chapter_outline"),
    ("outline my chapters", "chapter_outline"),
    ("outline the chapters", "chapter_outline"),
    ("dialogue scene", "dialogue_scene"),
    ("dialogue for", "dialogue_scene"),
    ("write dialogue", "dialogue_scene"),
    # Continue-build 16: "workout playlist" must beat the
    # bare "workout" keyword below; the rest are unambiguous.
    ("cover letter", "cover_letter"),
    ("an email", "email_writer"),
    ("email to my", "email_writer"),
    ("story blurb", "story_blurb"),
    ("book blurb", "story_blurb"),
    ("blurb for", "story_blurb"),
    ("title for my story", "story_blurb"),
    ("titles for my story", "story_blurb"),
    ("story title", "story_blurb"),
    ("workout playlist", "workout_playlist"),
    ("gym playlist", "workout_playlist"),
    ("playlist for my workout", "workout_playlist"),
    ("playlist ideas", "workout_playlist"),
    ("trading card", "trading_card"),
    ("collectible card", "trading_card"),
    ("profile picture", "profile_pic"),
    ("profile pic", "profile_pic"),
    ("pfp", "profile_pic"),
    ("book cover", "book_cover"),
    ("thumbnail", "thumbnail"),
    ("ringtone", "ringtone"),
    ("names for", "name_gen"),
    ("name ideas", "name_gen"),
    ("enhance this prompt", "prompt_enhance"),
    ("enhance my prompt", "prompt_enhance"),
    ("improve this prompt", "prompt_enhance"),
    ("improve my prompt", "prompt_enhance"),
    ("coloring page", "coloring_page"),
    ("business card", "business_card"),
    ("greeting card", "greeting_card"),
    ("tattoo", "tattoo_design"),
    ("interior design", "interior_design"),
    ("room design", "interior_design"),
    ("redesign my room", "interior_design"),
    ("design my room", "interior_design"),
    ("pet portrait", "pet_portrait"),
    ("portrait of my dog", "pet_portrait"),
    ("portrait of my cat", "pet_portrait"),
    ("portrait of my pet", "pet_portrait"),
    ("workout plan", "workout_plan"),
    ("exercise plan", "workout_plan"),
    ("workout", "workout_plan"),
    ("my resume", "resume"),
    ("a resume", "resume"),
    ("resume for", "resume"),
    ("flyer", "flyer"),
    ("invitation", "flyer"),
    ("song lyrics", "poem"),
    ("poem", "poem"),
    ("recipe", "recipe"),
    ("launcher theme", "launcher_theme"),
    ("home screen theme", "launcher_theme"),
    ("homescreen theme", "launcher_theme"),
    ("phone theme", "launcher_theme"),
    # Continue-build 12 (Dec 15, 2026):
    ("social calendar", "social_calendar"),
    ("content calendar", "social_calendar"),
    ("comic page", "comic_page"),
    ("dream journal", "dream_journal"),
    ("interpret my dream", "dream_journal"),
    ("presentation", "presentation"),
    ("slide deck", "presentation"),
    # Continue-build 13 (Dec 15, 2026):
    ("meal plan", "meal_planner"),
    ("meal planner", "meal_planner"),
    ("travel itinerary", "travel_plan"),
    ("trip itinerary", "travel_plan"),
    ("itinerary", "travel_plan"),
    ("gift ideas", "gift_ideas"),
    ("gift idea", "gift_ideas"),
    ("bedtime story", "bedtime_story"),
    # Continue-build 14 (Dec 15, 2026):
    ("movie poster", "movie_poster"),
    ("album cover", "album_cover"),
    ("cosmic reading", "cosmic_reading"),
    ("horoscope", "cosmic_reading"),
    ("affirmations", "affirmation"),
    ("affirmation", "affirmation"),
    ("jokes", "joke"),
    ("joke", "joke"),
    # Continue-build 15 (Dec 15, 2026): bare "quiz" stays the
    # Learning Studio study-quiz action; trivia is the party maker.
    ("trivia quiz", "quiz_trivia"),
    ("trivia game", "quiz_trivia"),
    ("trivia", "quiz_trivia"),
    ("riddles", "riddle"),
    ("riddle", "riddle"),
    ("product description", "product_description"),
    ("voice lines", "voice_lines"),
    ("wedding toast", "speech_writer"),
    ("a toast", "speech_writer"),
    ("speech", "speech_writer"),
    # Continue-build 11 (Dec 15, 2026):
    ("brand kit", "brand_kit"),
    ("idea of the day", "daily_idea"),
    ("daily idea", "daily_idea"),
    ("outfit", "outfit"),
    ("translate", "translate"),
    ("icon pack", "icon_pack"),
    ("app icons", "icon_pack"),
    ("wallpaper", "wallpaper"),
    ("background", "background"),
    ("logo", "logo"),
    ("sticker", "sticker"),
    ("meme", "meme"),
)
MAKER_VERBS = CREATE_VERBS + ("draw", "give me", "get me", "change my", "set my",
                              "enhance", "improve", "translate", "interpret",
                              "tell me")

#: Chat ACTIONS Gody executes directly (continue-build 8): phrase ->
#: action kind. Checked after maker keywords (so "make me a character
#: profile picture" still makes the picture) and before the generic
#: creation departments (so "create a character" creates a real
#: Character Forge character instead of a workforce draft).
ACTION_KEYWORDS: tuple[tuple[str, str], ...] = (
    ("start a story", "start_story"),
    ("start my story", "start_story"),
    ("begin a story", "start_story"),
    ("make me a character", "create_character"),
    ("create me a character", "create_character"),
    ("flashcards", "flashcards"),
    ("flash cards", "flashcards"),
    ("quiz me", "quiz"),
    ("make me a quiz", "quiz"),
    ("make me an agent", "create_agent"),
    ("create me an agent", "create_agent"),
    ("build me an agent", "create_agent"),
    ("create a character", "create_character"),
    ("make a character", "create_character"),
)

PRICE_WORDS = ("price", "plan", "pricing", "subscription", "billing", "trial", "cost", "pay")
GREETING_WORDS = ("hello", "hi", "hey", "good morning", "good afternoon", "good evening")

MAX_HISTORY_TURNS = 10


def _keywords(text: str) -> list[str]:
    words = re.findall(r"[a-z]{3,}", text.lower())
    seen: list[str] = []
    for w in words:
        if w not in seen:
            seen.append(w)
    return seen[:10]


def _top_k(db: Session, user: m.User) -> int:
    """RAG depth for this tier (Starter 3, Creator/trial 10, owner 10, free 0)."""
    tier = plans.get_user_tier(db, user)
    if tier == "free":
        return 0
    if tier == "owner":
        return 10
    return int(plans.limits_for_tier(tier).get("rag_top_k") or 0)


def _history(db: Session, user: m.User, conversation_id: str | None) -> list[dict]:
    if not conversation_id:
        return []
    try:
        cid = as_uuid(conversation_id)
    except ValueError:
        return []
    conv = (
        db.query(m.AssistantConversation)
        .filter(m.AssistantConversation.id == cid, m.AssistantConversation.user_id == user.id)
        .first()
    )
    if conv is None:
        return []
    msgs = (
        db.query(m.AssistantMessage)
        .filter(m.AssistantMessage.conversation_id == conv.id)
        .order_by(m.AssistantMessage.created_at.desc())
        .limit(MAX_HISTORY_TURNS)
        .all()
    )
    return [{"role": mm.role, "content": mm.content} for mm in reversed(msgs)]


def ground(db: Session, user: m.User, message: str) -> dict:
    """Retrieve everything the answer should be grounded in.

    Returns ``{"citations": [...], "projects": [...], "canon_count": int}``.
    Citations carry source + snippet + score; canon hits and projects are
    folded into the same citation list the UI renders.
    """
    citations: list[dict] = []
    top_k = _top_k(db, user)
    if top_k > 0:
        for hit in rag.search(db, user, message, top_k=top_k):
            # Bank hits (source "memory_bank") are the brain's learned
            # knowledge — cited as their own kind so the UI can show them.
            citations.append({
                "kind": "memory_bank" if hit["source"] == "memory_bank" else "memory",
                "source": hit["source"], "title": hit["title"],
                "snippet": hit["snippet"], "score": hit["score"],
                "document_id": hit["document_id"],
            })
    # Canon graph recall: entities whose name matches a keyword.
    keywords = _keywords(message)
    if keywords:
        entities = (
            db.query(m.CanonEntity)
            .filter(m.CanonEntity.name.ilike(f"%{keywords[0]}%"))
            .limit(5)
            .all()
        )
        for ent in entities:
            citations.append({
                "kind": "canon", "source": "canon", "title": ent.name,
                "snippet": f"{ent.entity_type}: {ent.name} ({ent.canonical_id})",
                "score": 1.0, "document_id": str(ent.id),
            })
    # Project recall: the user's recent projects whose title/brief matches.
    projects: list[dict] = []
    if keywords:
        rows = (
            db.query(m.Project)
            .filter(m.Project.user_id == user.id)
            .order_by(m.Project.created_at.desc())
            .limit(20)
            .all()
        )
        for proj in rows:
            hay = f"{proj.title} {proj.brief or ''}".lower()
            if any(k in hay for k in keywords):
                projects.append({"id": str(proj.id), "title": proj.title,
                                 "kind": proj.kind, "status": proj.status})
                citations.append({
                    "kind": "project", "source": "project", "title": proj.title,
                    "snippet": (proj.brief or proj.story_text or "")[:240],
                    "score": 1.0, "document_id": str(proj.id),
                })
    return {"citations": citations, "projects": projects,
            "canon_count": sum(1 for c in citations if c["kind"] == "canon")}


def classify(message: str) -> dict:
    """Intent classification for planning.

    Wired through the Brain Core: the assistant-specific intents
    (pricing, greeting, image/video requests, creation departments) keep
    their original rule-based results; everything else is classified by
    ``core.brain.classify`` (the single front door), which returns
    ``{kind, confidence, intent, department}``. ``kind == "code"`` maps
    back to ``intent == "create"`` so the workforce plan step below
    keeps working.
    """
    low = message.lower().strip()
    # "workout plan" / "exercise plan" / "meal plan" / "habit
    # plan" are maker requests, not pricing questions — the bare
    # word "plan" must not hijack them (nor "planets").
    if any(w in low for w in PRICE_WORDS) and "workout" not in low \
            and "exercise plan" not in low and "meal plan" not in low \
            and "meal planner" not in low and "habit plan" not in low \
            and "planet" not in low \
            and "interview prep" not in low and "pros and cons" not in low \
            and "movie night" not in low and "meeting agenda" not in low \
            and "elevator pitch" not in low and "icebreaker" not in low \
            and "book picks" not in low and "book recommendations" not in low \
            and "study plan" not in low and "study schedule" not in low \
            and "date ideas" not in low and "date night" not in low \
            and "scavenger hunt" not in low and "magic spell" not in low \
            and "ad copy" not in low \
            and "magic item" not in low and "video script" not in low \
            and "podcast outline" not in low \
            and "journal prompts" not in low \
            and "journaling prompts" not in low \
            and "lesson plan" not in low and "quest" not in low \
            and "press release" not in low \
            and "debate prep" not in low \
            and "wedding vows" not in low \
            and "garden plan" not in low \
            and "plan my garden" not in low \
            and "comic script" not in low \
            and "vocabulary" not in low \
            and "grant proposal" not in low \
            and "book club" not in low \
            and "pet care plan" not in low \
            and "care plan for my" not in low \
            and "puzzle" not in low \
            and "tongue twister" not in low \
            and "time capsule" not in low \
            and "bucket list" not in low \
            and "meditation" not in low \
            and "magic trick" not in low \
            and "board game" not in low \
            and "hashtag" not in low \
            and "fundraiser" not in low \
            and "fundraising" not in low \
            and "business plan" not in low \
            and "plan for my business" not in low \
            and "coding challenge" not in low \
            and "phrasebook" not in low \
            and "travel phrases" not in low \
            and "science experiment" not in low \
            and "art challenge" not in low \
            and "drawing challenge" not in low \
            and "dance routine" not in low \
            and "craft project" not in low \
            and "craft ideas" not in low \
            and "superhero" not in low \
            and "super hero" not in low \
            and "mocktail" not in low \
            and "fortune cookie" not in low \
            and "camping guide" not in low \
            and "camping tips" not in low \
            and "camping checklist" not in low \
            and "compliment" not in low \
            and "picnic" not in low \
            and "stargazing" not in low \
            and "star gazing" not in low \
            and "photo challenge" not in low \
            and "photography challenge" not in low \
            and "kindness challenge" not in low \
            and "kindness ideas" not in low \
            and "karaoke" not in low \
            and "puppet show" not in low \
            and "party plan" not in low \
            and "party ideas" not in low \
            and "campfire" not in low \
            and "treasure map" not in low \
            and "robot" not in low \
            and "game night" not in low \
            and "lullaby" not in low \
            and "lullabies" not in low \
            and "talent show" not in low \
            and "sleepover" not in low \
            and "snow day" not in low \
            and "treehouse" not in low \
            and "tree house" not in low \
            and "handshake" not in low \
            and "parade" not in low \
            and "beach day" not in low \
            and "blanket fort" not in low \
            and "lemonade" not in low \
            and "kite" not in low \
            and "rain day" not in low \
            and "club rules" not in low \
            and "clubhouse rules" not in low \
            and "snow globe" not in low \
            and "paper airplane" not in low \
            and "paper plane" not in low \
            and "fortune teller" not in low \
            and "cootie catcher" not in low \
            and "magic potion" not in low \
            and "potion recipe" not in low \
            and "dragon egg" not in low \
            and "secret code" not in low \
            and "secret cipher" not in low \
            and "puppet script" not in low:
        return {"intent": "pricing", "department": None}
    if any(low.startswith(g) or low == g for g in GREETING_WORDS):
        return {"intent": "greeting", "department": None}
    # AI Maker requests first: "make me a logo of a wizard" should
    # generate the logo, not fall into the generic image_request stub.
    if any(v in low for v in MAKER_VERBS):
        for keyword, kind in MAKER_KEYWORDS:
            if keyword in low:
                return {"intent": "maker", "department": kind}
    # Chat actions next: "start a story about…" / "make me a
    # character…" do the real thing in the app (continue-build 8).
    for phrase, kind in ACTION_KEYWORDS:
        if phrase in low:
            return {"intent": "action", "department": kind}
    if any(k in low for k in ("image", "picture", "draw", "paint", "generate art", "photo")):
        return {"intent": "image_request", "department": "image"}
    if any(k in low for k in ("video", "movie", "film", "clip", "trailer")):
        return {"intent": "video_request", "department": "video"}
    words = set(re.findall(r"[a-z]+", low))
    for keyword, department in CREATE_DEPARTMENTS.items():
        if keyword in words and any(v in low for v in CREATE_VERBS):
            return {"intent": "create", "department": department}
    if any(v in low for v in ("write", "draft", "create", "brainstorm", "outline", "plan")):
        return {"intent": "create", "department": "story"}
    from core import brain
    result = brain.classify(message)
    intent = result["intent"]
    if result["kind"] == "code":
        intent = "create"
    return {"intent": intent, "department": result.get("department"),
            "kind": result["kind"], "confidence": result["confidence"]}


def _step(step_id: str, title: str, detail: str, kind: str) -> dict:
    return {"id": step_id, "title": title, "detail": detail,
            "kind": kind, "status": "done"}


def _grounded_prompt(message: str, history: list[dict], citations: list[dict]) -> str:
    parts = [f"User request: {message}"]
    if history:
        parts.append("Recent conversation:\n" + "\n".join(
            f"- {h['role']}: {h['content'][:300]}" for h in history))
    if citations:
        parts.append("Grounding — the user's own memory, canon and projects "
                     "(use these facts; cite them by source):\n" + "\n".join(
            f"- [{c['source']}] {c['title']}: {c['snippet'][:300]}" for c in citations))
    parts.append(
        "Answer as Gody, the Magic of AI wizard: warm, direct, and specific. "
        "If the grounding above contradicts a general answer, trust the grounding.")
    return "\n\n".join(parts)


def _stub_reply(message: str, intent: dict, citations: list[dict], history_len: int) -> str:
    """Honest stub composer — used when no real model is connected.

    Answers pricing/greetings from local facts, summarizes real RAG hits,
    and always says plainly that no AI model is connected yet (with the
    free key that unlocks it). Never presents stub output as real."""
    if intent["intent"] == "pricing":
        return (
            "There are six plans: Starter at $5/month (500 credits), Creator at $10/month (1,500), "
            "Pro at $20/month (4,000), Studio at $50/month (10,000), Universe at $70/month "
            "(all features, 15,000 credits) and Multiverse at $100/month (all features + "
            "30,000 credits, lowest credit costs, highest caps), with a 7-day "
            "free trial that unlocks EVERYTHING (same as Universe $70, 15,000 credits). "
            "Everything inside Magic of AI costs credits (browsing free; launcher handoff "
            "1 credit — external tools are free at their official sites); ten credit packs "
            "run 500/$3 to 200,000/$300. Apps/websites creators publish/monetize "
            "through Magic of AI split 90% creator / 10% Magic of AI commission "
            "(fees/tax separate; external revenue must be reported and the 10% "
            "paid in-app; owner exempt). Everything runs in "
            "the cloud — no device needs to be connected. The owner account "
            "is free forever. "
            "You can manage it under Billing."
        )
    if intent["intent"] == "greeting":
        return (
            f"Hey, creator! I'm {WIZARD_NAME}, your wizard in the Magic of AI galaxy. "
            "Ask me to brainstorm a story, draft something, or make you a logo, "
            "sticker, meme, profile picture, wallpaper, or background right here in chat."
        )
    if intent["intent"] in ("image_request", "video_request"):
        studio = "Image Studio" if intent["intent"] == "image_request" else "Video Studio"
        return (
            f"I'd love to help with that visual! {studio} is where it happens — "
            "describe the scene, mood, and style there and I'll turn it into a "
            f"render job. For now, here's how I'd frame your prompt: “{message.strip()[:120]}”, "
            "cinematic lighting, galaxy palette."
        )
    if citations:
        lines = "\n".join(f"• [{c['source']}] {c['title']}: {c['snippet'][:200]}" for c in citations[:3])
        return (
            f"Here's what I found in your own memory about “{message.strip()[:80]}”:\n{lines}\n\n"
            "That's grounded in your stuff, not a guess. A real AI model isn't "
            "connected yet, so I can't draft or reason beyond your memory — add a "
            "free Gemini API key (GEMINI_API_KEY) and I'll answer with the real model."
            + (" We've been chatting for a while — want me to summarize our thread so far?"
               if history_len > 6 else "")
        )
    return (
        f"Got it — “{message.strip()[:160]}”. I searched your memory and projects "
        "and found nothing on this yet, and no AI model is connected right now, "
        "so I can't draft a real answer. Add a free Gemini API key (GEMINI_API_KEY) "
        "to unlock real generation, or tell me more about what you're making and "
        "I'll remember it for next time."
    )


def _gateway_answer(db: Session, user: m.User, message: str,
                    history: list[dict], citations: list[dict],
                    steps: list[dict], explanation: list[str],
                    fast: bool = False, fast_provider: str | None = None) -> dict:
    """Direct gateway chat answer (``answer`` intent, and the fallback when
    the workforce is unavailable or capped).

    ``fast`` prefers ``fast_provider`` (first configured Fast-mode provider,
    non-Google/keyless first, Gemini last) via the gateway's ``preferred_provider`` — when no fast
    provider is configured the order is unchanged and the caller reports
    Fast mode as unavailable.

    Returns ``{"reply", "stub", "provider", "model", "cost_cents"}``.
    """
    try:
        result = gateway.route_job(
            db, user, job_type="chat", tier="standard",
            prompt=_grounded_prompt(message, history, citations),
            preferred_provider=fast_provider if fast else None)
    except gateway.GatewayError as exc:
        steps.append(_step(
            "answer", "Model call blocked",
            f"The gateway refused the call: {exc}",
            "generate"))
        explanation.append(f"The model gateway refused the call ({exc}) — usually a quota or budget cap.")
        return {
            "reply": (f"I tried to answer, but the model gateway stopped me: {exc} "
                      "Check your plan's daily quota or add a provider key."),
            "stub": True, "provider": None, "model": None, "cost_cents": None,
        }
    if result.get("stub"):
        steps.append(_step(
            "answer", "Stub answer (no AI connected)",
            "No AI is configured yet, so this is a labelled stub answer.",
            "generate"))
        return {
            "reply": _stub_reply(message, classify(message), citations, len(history)),
            "stub": True, "provider": result.get("provider"), "model": result.get("model"),
            "cost_cents": result.get("cost_cents"),
        }
    steps.append(_step(
        "answer", f"Real answer via {result['provider']}",
        f"Model {result['model']} answered, grounded in {len(citations)} citation(s).",
        "generate"))
    return {
        "reply": result["output"], "stub": False,
        "provider": result.get("provider"), "model": result.get("model"),
        "cost_cents": result.get("cost_cents"),
    }


def _workforce_available(db: Session, user: m.User) -> bool:
    """Same daily cap the /agents router enforces."""
    if plans.has_feature(db, user, "agent_workforce"):
        return True
    if not plans.has_feature(db, user, "agent_runs_basic"):
        return False
    cap = plans.limits_for_tier(plans.get_user_tier(db, user)).get("agent_runs_per_day")
    return cap is None or agents.daily_run_count(db, user) < cap


_MAKER_SCAFFOLD = re.compile(
    r"^\s*(please\s+)?(can you\s+|could you\s+)?"
    r"(make|create|generate|design|draw|write|start|begin|give me|get me|"
    r"change my|set my|enhance|improve|translate|interpret|tell me)\s+"
    r"(me\s+)?(a|an|the|my|this)?\b\s*"
    r"(snow globes|snow globe|paper airplanes|paper airplane|paper planes|paper plane|fortune tellers|fortune teller|cootie catcher|magic potions|magic potion|potion recipe|dragon eggs|dragon egg|secret codes|secret code|secret cipher|"
    r"beach day plan|beach day ideas|beach day|blanket fort|"
    r"lemonade stand|lemonade|kite design|kite|rain day plan|"
    r"rain day ideas|rain day|clubhouse rules|club rules|"
    r"talent show|sleepover plan|sleepover ideas|sleepover|"
    r"snow day plan|snow day ideas|snow day|treehouse design|"
    r"tree house design|treehouse|tree house|secret handshake|"
    r"handshake|parade plan|parade ideas|parade|"
    r"party plan|party ideas|campfire stories|campfire story|"
    r"campfire tale|treasure hunt map|treasure map|"
    r"robot design|robot maker|robot|game night|lullabies|lullaby|"
    r"picnic plan|picnic ideas|picnic|stargazing guide|"
    r"star gazing|stargazing|photo challenges|photo challenge|"
    r"photography challenge|kindness challenge|kindness ideas|"
    r"karaoke night|karaoke setlist|karaoke|puppet show|"
    r"puppet script|"
    r"craft projects|craft project|craft ideas|"
    r"superhero|super hero|mocktail recipes|mocktails|mocktail|"
    r"fortune cookies|fortune cookie|camping guide|camping tips|"
    r"camping checklist|compliment ideas|compliments|compliment|"
    r"business plan|coding challenges|coding challenge|"
    r"programming challenges|code challenges|phrasebook|"
    r"travel phrases|useful phrases|science experiments|"
    r"science experiment|art challenges|art challenge|"
    r"drawing challenges|drawing challenge|dance routine|"
    r"dance steps|"
    r"bucket list|guided meditation|meditation script|meditation|"
    r"magic tricks|magic trick|board game|hashtag ideas|hashtags|hashtag|"
    r"fundraiser ideas|fundraising ideas|fundraiser|fundraising|"
    r"press release|debate prep|wedding vows|garden plan|"
    r"comic script|vocabulary builder|vocabulary words|vocab words|"
    r"magic items|magic item|video script|podcast episode outline|"
    r"podcast outline|journal prompts|journaling prompts|lesson plan|"
    r"quest ideas|quests|quest|"
    r"book recommendations|book picks|study plan|study schedule|"
    r"date night ideas|date ideas|scavenger hunt|magic spells|magic spell|"
    r"ad copy|advertising copy|"
    r"interview prep|interview questions|pros and cons|"
    r"movie night picks|movie recommendations|movie picks|"
    r"meeting agenda|elevator pitch|icebreaker questions|"
    r"icebreakers|icebreaker|"
    r"slogan|tagline|birthday message|birthday wishes|"
    r"study flashcards|packing list|habit plan|newsletter draft|newsletter|"
    r"farewell message|goodbye message|farewell note|"
    r"get well message|get-well message|feel better message|"
    r"holiday greeting|holiday message|christmas greeting|"
    r"new year greeting|review|frequently asked questions|faq|"
    r"mission statement|"
    r"profile picture|profile pic|pfp|book cover|thumbnail|ringtone|"
    r"coloring page|business card|greeting card|tattoo design|tattoo|"
    r"interior design|room design|pet portrait|workout plan|workout|"
    r"resume|flyer|invitation|song lyrics|poem|recipe|story|character|"
    r"brand kit|outfit|idea of the day|daily idea|"
    r"social calendar|content calendar|comic page|dream journal|"
    r"presentation|slide deck|dream|"
    r"meal planner|meal plan|travel itinerary|trip itinerary|itinerary|"
    r"gift ideas|gift idea|bedtime story|"
    r"movie poster|album cover|cosmic reading|horoscope|"
    r"affirmations|affirmation|jokes|joke|"
    r"trivia quiz|trivia game|trivia|riddles|riddle|"
    r"product description|voice lines|wedding toast|toast|speech|"
    r"cover letter|email|story blurb|book blurb|blurb|"
    r"workout playlist|gym playlist|playlist|trading card|"
    r"names|name ideas|prompt|launcher theme|home screen theme|phone theme|wallpaper|background|logo|sticker|meme)?\s*"
    r"(of|for|showing|with|to|about|that shows|that says|using|:)?\s*",
    re.IGNORECASE,
)


def _maker_prompt(message: str) -> str:
    """Strip request scaffolding: 'make me a logo of a wizard' -> 'a wizard'."""
    text = _MAKER_SCAFFOLD.sub("", message.strip(), count=1)
    text = re.sub(r"\s+(for my phone|please)\s*$", "", text, flags=re.IGNORECASE).strip(" .!")
    return text if len(text) >= 3 else message.strip()


_MAKER_LABELS = {
    "logo": "logo", "sticker": "sticker", "profile_pic": "profile picture",
    "meme": "meme", "wallpaper": "wallpaper", "background": "background",
    "thumbnail": "thumbnail", "book_cover": "book cover",
    "ringtone": "ringtone", "name_gen": "names",
    "prompt_enhance": "enhanced prompt",
    "coloring_page": "coloring page", "flyer": "flyer",
    "business_card": "business card", "poem": "poem", "recipe": "recipe",
    "greeting_card": "greeting card", "tattoo_design": "tattoo design",
    "interior_design": "room design", "pet_portrait": "pet portrait",
    "workout_plan": "workout plan", "resume": "resume",
    "icon_pack": "icon pack", "launcher_theme": "launcher theme pack",
    "outfit": "outfit", "translate": "translation",
    "brand_kit": "brand kit", "daily_idea": "idea of the day",
    "dream_journal": "dream interpretation", "presentation": "presentation",
    "social_calendar": "social calendar", "comic_page": "comic page",
    "meal_planner": "meal plan", "travel_plan": "travel itinerary",
    "gift_ideas": "gift ideas", "bedtime_story": "bedtime story",
    "affirmation": "affirmations", "joke": "jokes",
    "cosmic_reading": "cosmic reading", "movie_poster": "movie poster",
    "album_cover": "album cover",
    "quiz_trivia": "trivia quiz", "riddle": "riddles",
    "speech_writer": "speech", "product_description": "product description",
    "voice_lines": "voice lines",
    "cover_letter": "cover letter", "email_writer": "email draft",
    "story_blurb": "story title and blurb",
    "workout_playlist": "workout playlist",
    "trading_card": "trading card",
    "thank_you_note": "thank-you note",
    "invitation": "invitation wording",
    "social_bio": "social bio",
    "username_gen": "username ideas",
    "chapter_outline": "chapter outline",
    "dialogue_scene": "dialogue scene",
    "apology_letter": "apology letter",
    "congrats_message": "congratulations message",
    "welcome_message": "welcome message",
    "event_description": "event description",
    "character_backstory": "character backstory",
    "world_lore": "world lore entry",
    "farewell_message": "farewell message",
    "get_well_message": "get-well message",
    "holiday_greeting": "holiday greeting",
    "review_helper": "review draft",
    "faq_generator": "FAQ",
    "mission_statement": "mission statement",
    "slogan_tagline": "slogan options",
    "birthday_message": "birthday message",
    "study_flashcards": "study flashcards",
    "packing_list": "packing list",
    "habit_plan": "habit plan",
    "newsletter_draft": "newsletter draft",
    "interview_prep": "interview prep questions",
    "pros_cons": "pros and cons list",
    "movie_picker": "movie night picks",
    "meeting_agenda": "meeting agenda",
    "elevator_pitch": "elevator pitch",
    "icebreaker": "icebreaker questions",
    "book_picker": "book picks",
    "study_plan": "study plan",
    "date_ideas": "date ideas",
    "scavenger_hunt": "scavenger hunt",
    "magic_spell": "magic spells",
    "ad_copy": "ad copy options",
    "magic_item": "magic items",
    "video_script": "video script",
    "podcast_outline": "podcast outline",
    "journal_prompts": "journal prompts",
    "lesson_plan": "lesson plan",
    "quest_maker": "quests",
    "press_release": "press release",
    "debate_prep": "debate prep points",
    "wedding_vows": "wedding vows",
    "garden_plan": "garden plan",
    "comic_script": "comic script",
    "vocabulary_builder": "vocabulary words",
    "grant_proposal": "grant proposal draft",
    "book_club": "book club questions",
    "pet_care_plan": "pet care plan",
    "puzzle_maker": "puzzles",
    "tongue_twister": "tongue twisters",
    "time_capsule": "time capsule list",
    "bucket_list": "bucket list",
    "meditation": "guided meditation",
    "magic_trick": "magic tricks",
    "board_game": "board game",
    "hashtag_gen": "hashtags",
    "fundraiser": "fundraiser plan",
    "business_plan": "business plan",
    "coding_challenge": "coding challenges",
    "phrasebook": "phrasebook",
    "science_experiment": "science experiments",
    "art_challenge": "art challenges",
    "dance_routine": "dance routine",
    "craft_project": "craft projects",
    "superhero": "superhero",
    "mocktail": "mocktails",
    "fortune_cookie": "fortune cookies",
    "camping_guide": "camping guide",
    "compliment": "compliments",
    "picnic_plan": "picnic plan",
    "stargazing": "stargazing guide",
    "photo_challenge": "photo challenge",
    "kindness_challenge": "kindness challenge",
    "karaoke_night": "karaoke night plan",
    "puppet_show": "puppet show",
    "party_plan": "party plan",
    "campfire_story": "campfire story",
    "treasure_map": "treasure map",
    "robot_design": "robot design",
    "game_night": "game night plan",
    "lullaby": "lullaby",
    "talent_show": "talent show",
    "sleepover_plan": "sleepover plan",
    "snow_day_plan": "snow day plan",
    "treehouse_design": "treehouse design",
    "secret_handshake": "secret handshake",
    "parade_plan": "parade plan",
    "beach_day_plan": "beach day plan",
    "blanket_fort": "blanket fort",
    "lemonade_stand": "lemonade stand",
    "kite_design": "kite design",
    "rain_day_plan": "rain day plan",
    "club_rules": "club rules",
    "snow_globe": "snow globe",
    "paper_airplane": "paper airplane",
    "fortune_teller": "fortune teller",
    "magic_potion": "magic potion",
    "dragon_egg": "dragon egg",
    "secret_code": "secret code",
}


def _workout_options(message: str) -> tuple[str, str, int, str]:
    """Light option parsing for chat workout requests (defaults safe)."""
    low = message.lower()
    if any(w in low for w in ("muscle", "bulk", "bigger")):
        goal = "build_muscle"
    elif any(w in low for w in ("lose weight", "weight loss", "fat", "slim")):
        goal = "lose_weight"
    elif any(w in low for w in ("strong", "strength", "powerlifting")):
        goal = "strength"
    elif any(w in low for w in ("endurance", "stamina", "run", "cardio")):
        goal = "endurance"
    else:
        goal = "get_fit"
    level = "advanced" if "advanced" in low else (
        "intermediate" if "intermediate" in low else "beginner")
    days = 3
    match = re.search(r"(\d)\s*(?:days?|x)\s*(?:a|per)?\s*week", low)
    if match:
        days = max(2, min(6, int(match.group(1))))
    equipment = "full_gym" if "gym" in low else (
        "dumbbells" if "dumbbell" in low else "none")
    return goal, level, days, equipment


def _translate_options(message: str) -> tuple[str, str]:
    """Parse 'translate hello friend to Spanish' -> (text, language code).

    Defaults to Spanish when no known language is named; the reply
    names the language used so the user can correct it."""
    from core import makers as _mk

    text = _maker_prompt(message)
    low = text.lower()
    for code, label in _mk.TRANSLATE_LANGUAGES.items():
        for name in {code, label.lower().split(" (")[0]}:
            for sep in (f" to {name}", f" in {name}", f" into {name}"):
                if low.endswith(sep):
                    return text[: -len(sep)].strip(" \"'") or text, code
    return text.strip(" \"'"), "spanish"


def _run_maker(db: Session, user: m.User, kind: str, message: str,
               steps: list[dict], explanation: list[str]) -> dict:
    """Actually generate the requested creation (continue-build 5).

    Tier feature + daily cap are enforced by the maker cores; any
    refusal (plan, cap, provider down) becomes an honest reply with
    no creation — never a fake image. Reply/step text avoids
    background-internal vocabulary so non-owners see the full story.
    """
    from fastapi import HTTPException

    label = _MAKER_LABELS.get(kind, kind)
    prompt = _maker_prompt(message)
    reply_override: str | None = None
    try:
        if kind == "wallpaper":
            plans.require_feature(db, user, "wallpaper_maker")
            row = wallpapers.generate(db, user, prompt=prompt, style=None,
                                      aspect="9:16", purpose="wallpaper")
            creation = {**wallpapers.wallpaper_out(row), "kind": "wallpaper"}
            where = "It's in your Wallpaper Maker gallery, ready to download to your phone."
        elif kind == "background":
            plans.require_feature(db, user, "backgrounds_ai")
            row = wallpapers.generate(db, user, prompt=prompt, style=None,
                                      aspect="16:9", purpose="background")
            wallpapers.set_background_choice(
                db, user, {"kind": "wallpaper", "wallpaper_id": str(row.id)})
            creation = {**wallpapers.wallpaper_out(row), "kind": "background"}
            where = "I've set it as your app background — look around, the whole app wears it now."
        elif kind == "meme":
            try:
                row = makers.generate_meme(db, user, prompt=prompt, ai_caption=True)
                caption_note = "I wrote the caption and baked it into the image."
            except HTTPException:
                # Caption writer unavailable (e.g. no text AI connected):
                # still make the meme image, honestly, without text.
                row = makers.generate_meme(db, user, prompt=prompt, ai_caption=False)
                caption_note = ("I couldn't write a caption this time, so the image "
                                "is text-free — add your words in the Meme Maker.")
            creation = makers.creation_out(row)
            where = f"{caption_note} It's saved in your AI Makers gallery."
        elif kind == "thumbnail":
            row = makers.generate_thumbnail(db, user, prompt=prompt, title_text=prompt)
            creation = makers.creation_out(row)
            where = "Your title is baked in — it's saved in your AI Makers gallery, ready to download."
        elif kind == "book_cover":
            author = (getattr(user, "display_name", None) or getattr(user, "name", None) or "")
            row = makers.generate_book_cover(
                db, user, prompt=prompt, title_text=prompt, author=str(author))
            creation = makers.creation_out(row)
            where = "Title and author are baked in — it's saved in your AI Makers gallery, ready to download."
        elif kind == "ringtone":
            row = makers.generate_ringtone(db, user, phrase=prompt)
            creation = makers.creation_out(row)
            where = "Press play to hear it, then download the MP3 for your phone."
        elif kind == "name_gen":
            row = makers.generate_names(db, user, category="business", vibe=prompt, count=10)
            creation = makers.creation_out(row)
            names = (row.meta or {}).get("names") or []
            listing = "\n".join(
                f"• {n['name']} — {n['meaning']}" for n in names[:10])
            reply_override = (
                f"Here are names for “{prompt[:100]}”:\n{listing}\n"
                "Saved in your AI Makers gallery — ask me for a different "
                "category (character, world, band, channel, pet) any time.")
            where = "Saved in your AI Makers gallery."
        elif kind == "prompt_enhance":
            row = makers.generate_prompt_enhance(db, user, prompt=prompt, target="image")
            creation = makers.creation_out(row)
            variants = (row.meta or {}).get("variants") or []
            listing = "\n".join(f"{i}. {v}" for i, v in enumerate(variants[:3], 1))
            reply_override = (
                f"Here are stronger versions of your prompt:\n{listing}\n"
                "Saved in your AI Makers gallery — paste one into any maker.")
            where = "Saved in your AI Makers gallery."
        elif kind == "coloring_page":
            row = makers.generate_coloring_page(db, user, prompt=prompt)
            creation = makers.creation_out(row)
            where = "Print it out and color it in — it's saved in your AI Makers gallery."
        elif kind == "flyer":
            row = makers.generate_flyer(db, user, prompt=prompt, headline=prompt)
            creation = makers.creation_out(row)
            where = "Your headline is baked in — add the date and place in the Flyer Maker, then download it."
        elif kind == "business_card":
            name = (getattr(user, "display_name", None) or getattr(user, "name", None) or "")
            row = makers.generate_business_card(
                db, user, prompt=prompt, name=str(name), role_line=prompt)
            creation = makers.creation_out(row)
            where = "Your name is baked in — add your contact details in the Business Card Maker, then download it."
        elif kind == "poem":
            form = "song_lyrics" if "lyric" in message.lower() else "free_verse"
            row = makers.generate_poem(db, user, topic=prompt, form=form)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your {'song' if form == 'song_lyrics' else 'poem'}:\n\n"
                f"{row.text_content}\n\nSaved in your AI Makers gallery.")
            where = "Saved in your AI Makers gallery."
        elif kind == "recipe":
            row = makers.generate_recipe(db, user, ingredients=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's a recipe for you:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — happy cooking!")
            where = "Saved in your AI Makers gallery."
        elif kind == "greeting_card":
            row = makers.generate_greeting_card(
                db, user, prompt=prompt, message=prompt)
            creation = makers.creation_out(row)
            where = ("Your message is baked in — add who it's from in the "
                     "Greeting Card Maker, then download and send it.")
        elif kind == "tattoo_design":
            row = makers.generate_tattoo_design(db, user, prompt=prompt)
            creation = makers.creation_out(row)
            where = "Saved in your AI Makers gallery — download it and show your artist."
        elif kind == "interior_design":
            row = makers.generate_interior_design(db, user, prompt=prompt)
            creation = makers.creation_out(row)
            where = "Saved in your AI Makers gallery — try another style any time."
        elif kind == "pet_portrait":
            row = makers.generate_pet_portrait(db, user, prompt=prompt)
            creation = makers.creation_out(row)
            where = "Saved in your AI Makers gallery, ready to download."
        elif kind == "launcher_theme":
            row = makers.generate_launcher_theme(db, user, prompt=prompt)
            creation = makers.creation_out(row)
            where = ("Download it from your AI Makers gallery — the ZIP has the "
                     "wallpaper, 12 matching icon tiles, and widget styling "
                     "for your home screen.")
        elif kind == "workout_plan":
            goal, level, days, equipment = _workout_options(message)
            row = makers.generate_workout_plan(
                db, user, goal=goal, level=level, days_per_week=days,
                equipment=equipment, focus=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your workout plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — adjust the days and "
                "equipment in the Workout Plan Maker any time.")
            where = "Saved in your AI Makers gallery."
        elif kind == "resume":
            row = makers.generate_resume(
                db, user, role=prompt[:120], experience=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's a resume draft for you:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — add more of your "
                "experience in the Resume Helper to make it stronger.")
            where = "Saved in your AI Makers gallery."
        elif kind == "outfit":
            row = makers.generate_outfit(db, user, prompt=prompt)
            creation = makers.creation_out(row)
            where = "Saved in your AI Makers gallery — try another style any time."
        elif kind == "brand_kit":
            row = makers.generate_brand_kit(db, user, prompt=prompt,
                                            brand_name=prompt[:80])
            creation = makers.creation_out(row)
            where = ("Download it from your AI Makers gallery — the ZIP has the "
                     "logo, social avatar, banner, favicons, color palette, "
                     "and brand guidelines.")
        elif kind == "translate":
            text, lang = _translate_options(message)
            row = makers.generate_translation(db, user, text=text,
                                              target_language=lang)
            creation = makers.creation_out(row)
            label_lang = makers.TRANSLATE_LANGUAGES[lang]
            reply_override = (
                f"Here's that in {label_lang}:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — ask me for another "
                "language or a different tone any time.")
            where = "Saved in your AI Makers gallery."
        elif kind == "daily_idea":
            row, cached = makers.daily_idea(db, user)
            creation = makers.creation_out(row)
            reply_override = (
                f"{'Here is your idea of the day' if not cached else 'Your idea of the day is already saved — here it is again'}:\n\n"
                f"{row.text_content}\n\n"
                "One fresh idea lands every day, free — find it in your "
                "AI Makers gallery.")
            where = "Saved in your AI Makers gallery."
        elif kind == "dream_journal":
            row = makers.generate_dream_journal(db, user, dream=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your dream interpretation:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — reflection for journaling, "
                "not medical advice. Download it there any time.")
            where = "Saved in your AI Makers gallery."
        elif kind == "presentation":
            row = makers.generate_presentation(db, user, topic=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your presentation:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — download the text file "
                "there and drop it into your slides.")
            where = "Saved in your AI Makers gallery."
        elif kind == "social_calendar":
            platform = next((pf for pf in makers.SOCIAL_PLATFORMS
                             if pf in message.lower()), "instagram")
            row = makers.generate_social_calendar(
                db, user, topic=prompt, platform=platform)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your draft social calendar:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — nothing was "
                "published; review, copy, and post each one yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "comic_page":
            row = makers.generate_comic_page(db, user, prompt=prompt)
            creation = makers.creation_out(row)
            where = ("Your 4-panel comic page is saved in your AI Makers "
                     "gallery, ready to download.")
        elif kind == "meal_planner":
            row = makers.generate_meal_planner(db, user, preferences=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your meal plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery with the grocery list — "
                "general planning help, not medical or nutrition advice.")
            where = "Saved in your AI Makers gallery."
        elif kind == "travel_plan":
            row = makers.generate_travel_plan(db, user, destination=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your travel itinerary:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as trip ideas — prices, "
                "hours, and availability weren't checked live and nothing "
                "was booked, so verify before you go.")
            where = "Saved in your AI Makers gallery."
        elif kind == "gift_ideas":
            row = makers.generate_gift_ideas(db, user, recipient=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are gift ideas:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — ideas only, nothing "
                "was bought or ordered.")
            where = "Saved in your AI Makers gallery."
        elif kind == "bedtime_story":
            row = makers.generate_bedtime_story(db, user, hero=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your bedtime story:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — download the text "
                "there to read aloud tonight. Sleep well!")
            where = "Saved in your AI Makers gallery."
        elif kind == "affirmation":
            row = makers.generate_affirmation(db, user, focus=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are your affirmations:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — motivational words for "
                "your day, not medical or therapy advice. You got this!")
            where = "Saved in your AI Makers gallery."
        elif kind == "joke":
            style = "knock_knock" if "knock" in message.lower() else (
                "puns" if "pun" in message.lower() else "dad")
            row = makers.generate_joke(db, user, topic=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are your jokes:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — clean and "
                "family-friendly, ready to tell.")
            where = "Saved in your AI Makers gallery."
        elif kind == "cosmic_reading":
            low_msg = message.lower()
            sign = next((s for s in makers.COSMIC_SIGNS if s in low_msg), "leo")
            timeframe = "this_week" if "week" in low_msg else "today"
            row = makers.generate_cosmic_reading(
                db, user, sign=sign, timeframe=timeframe, question=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your {sign.title()} cosmic reading:\n\n"
                f"{row.text_content}\n\n"
                "Saved in your AI Makers gallery — entertainment only, "
                "not a prediction and not advice for real decisions. "
                "Tell me your sign any time for a different reading.")
            where = "Saved in your AI Makers gallery."
        elif kind == "movie_poster":
            row = makers.generate_movie_poster(
                db, user, prompt=prompt, title_text=prompt)
            creation = makers.creation_out(row)
            where = ("Your title is baked in — add a tagline in the Movie "
                     "Poster Maker, then download it from your AI Makers gallery.")
        elif kind == "album_cover":
            row = makers.generate_album_cover(
                db, user, prompt=prompt, title_text=prompt)
            creation = makers.creation_out(row)
            where = ("Your album title is baked in — add your artist name "
                     "in the Album Cover Maker, then download it from your "
                     "AI Makers gallery.")
        elif kind == "quiz_trivia":
            low_msg = message.lower()
            difficulty = next((d for d in makers.QUIZ_DIFFICULTIES
                               if d in low_msg), "medium")
            row = makers.generate_quiz_trivia(
                db, user, topic=prompt, difficulty=difficulty)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your trivia quiz:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery with the answer key — "
                "double-check answers before a scored game night.")
            where = "Saved in your AI Makers gallery."
        elif kind == "riddle":
            row = makers.generate_riddle(db, user, topic=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are your riddles:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — answers are at the "
                "end, so ask them out loud first!")
            where = "Saved in your AI Makers gallery."
        elif kind == "speech_writer":
            low_msg = message.lower()
            occasion = "wedding_toast" if "toast" in low_msg or "wedding" in low_msg else next(
                (o for o in makers.SPEECH_OCCASIONS
                 if o.replace("_", " ") in low_msg), "birthday")
            row = makers.generate_speech(
                db, user, subject=prompt, occasion=occasion)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your speech:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — make it yours with "
                "your own memories before you deliver it.")
            where = "Saved in your AI Makers gallery."
        elif kind == "product_description":
            row = makers.generate_product_description(db, user, product=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your product description:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as draft copy — nothing "
                "was published or listed; review every claim before posting.")
            where = "Saved in your AI Makers gallery."
        elif kind == "voice_lines":
            low_msg = message.lower()
            mood = next((md for md in makers.VOICE_LINE_MOODS
                         if md in low_msg), "heroic")
            row = makers.generate_voice_lines(
                db, user, character=prompt, mood=mood)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are your voice lines:\n\n{row.text_content}\n\n"
                "The real AI voice spoke them into an MP3 — play or "
                "download it from your AI Makers gallery.")
            where = "Saved in your AI Makers gallery."
        elif kind == "cover_letter":
            row = makers.generate_cover_letter(db, user, job=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your cover letter draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — nothing "
                "was sent or submitted; review every claim and add "
                "your name before using it.")
            where = "Saved in your AI Makers gallery."
        elif kind == "email_writer":
            row = makers.generate_email_writer(db, user, purpose=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your email draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — nothing "
                "was sent; review it and send it yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "story_blurb":
            low_msg = message.lower()
            genre = next((g for g in makers.STORY_GENRES
                          if g in low_msg), "fantasy")
            row = makers.generate_story_blurb(
                db, user, summary=prompt, genre=genre)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are title ideas and a blurb for your story:\n\n"
                f"{row.text_content}\n\n"
                "Saved in your AI Makers gallery — pick a favorite "
                "title and make it yours.")
            where = "Saved in your AI Makers gallery."
        elif kind == "workout_playlist":
            low_msg = message.lower()
            genre = next((g for g in makers.PLAYLIST_GENRES
                          if g.replace("_", " ") in low_msg
                          or g.replace("_", "-") in low_msg), "mixed")
            energy = next((e for e in makers.PLAYLIST_ENERGIES
                           if e in low_msg), "high")
            if energy in makers.PLAYLIST_CREATOR_ENERGIES and not plans.has_feature(db, user, "makers_full"):
                energy = "high"
            if genre in makers.PLAYLIST_CREATOR_GENRES and not plans.has_feature(db, user, "makers_full"):
                genre = "mixed"
            row = makers.generate_workout_playlist(
                db, user, workout=prompt, genre=genre, energy=energy)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your workout playlist:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as playlist ideas — "
                "search each track in your music app; nothing was "
                "played or added anywhere.")
            where = "Saved in your AI Makers gallery."
        elif kind == "trading_card":
            row = makers.generate_trading_card(
                db, user, prompt=prompt, card_name=prompt[:60])
            creation = makers.creation_out(row)
            where = ("Your trading card is saved in your AI Makers "
                     "gallery — set the exact card name, power line, "
                     "and rarity in the Trading Card Maker, then "
                     "download it.")
        elif kind == "thank_you_note":
            row = makers.generate_thank_you_note(db, user, thanks=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your thank-you note draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — nothing "
                "was sent; add a personal detail and send it yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "invitation":
            low_msg = message.lower()
            occasion = next((o for o in makers.INVITE_OCCASIONS
                             if o.replace("_", " ") in low_msg), "party")
            style = next((st for st in makers.INVITE_STYLES
                          if st in low_msg), "classic")
            if style in makers.INVITE_CREATOR_STYLES and not plans.has_feature(db, user, "makers_full"):
                style = "classic"
            row = makers.generate_invitation(
                db, user, event=prompt, occasion=occasion, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are invitation wording options:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as draft wording — "
                "nothing was sent or printed; double-check the date, "
                "time, and place before you share it.")
            where = "Saved in your AI Makers gallery."
        elif kind == "social_bio":
            low_msg = message.lower()
            platform = next((pf for pf in makers.BIO_PLATFORMS
                             if pf in low_msg), "instagram")
            if platform in makers.BIO_CREATOR_PLATFORMS and not plans.has_feature(db, user, "makers_full"):
                platform = "general"
            tone = next((t for t in makers.BIO_TONES
                         if t in low_msg), "bold")
            row = makers.generate_social_bio(
                db, user, about=prompt, platform=platform, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are bio options for you:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — nothing "
                "was posted anywhere; check your platform's character "
                "limit before pasting one in.")
            where = "Saved in your AI Makers gallery."
        elif kind == "username_gen":
            low_msg = message.lower()
            style = next((st for st in makers.USERNAME_STYLES
                          if st in low_msg), "cool")
            if style in makers.USERNAME_CREATOR_STYLES and not plans.has_feature(db, user, "makers_full"):
                style = "cool"
            row = makers.generate_username_gen(
                db, user, vibe=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are username ideas:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as ideas — "
                "availability on any platform was not checked, so "
                "try your favorite and tweak it if it is taken.")
            where = "Saved in your AI Makers gallery."
        elif kind == "chapter_outline":
            low_msg = message.lower()
            genre = next((g for g in makers.STORY_GENRES
                          if g in low_msg), "fantasy")
            style = next((st for st in makers.OUTLINE_STYLES
                          if st.replace("_", " ") in low_msg
                          or st.replace("_", "-") in low_msg), "classic")
            if style in makers.OUTLINE_CREATOR_STYLES and not plans.has_feature(db, user, "makers_full"):
                style = "classic"
            row = makers.generate_chapter_outline(
                db, user, premise=prompt, genre=genre, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your chapter outline:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — rename chapters "
                "and move beats until it feels like your story.")
            where = "Saved in your AI Makers gallery."
        elif kind == "dialogue_scene":
            low_msg = message.lower()
            genre = next((g for g in makers.STORY_GENRES
                          if g in low_msg), "fantasy")
            mood = next((md for md in makers.DIALOGUE_MOODS
                         if md in low_msg), "heartfelt")
            if mood in makers.DIALOGUE_CREATOR_MOODS and not plans.has_feature(db, user, "makers_full"):
                mood = "heartfelt"
            row = makers.generate_dialogue_scene(
                db, user, scene=prompt, genre=genre, mood=mood)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your dialogue scene:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — read it aloud and "
                "tune each voice until it sounds like your characters.")
            where = "Saved in your AI Makers gallery."
        elif kind == "apology_letter":
            row = makers.generate_apology_letter(db, user, situation=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your apology letter draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — nothing "
                "was sent; put it in your own words and send it yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "congrats_message":
            low_msg = message.lower()
            occasion = next((o for o in makers.CONGRATS_OCCASIONS
                             if o.replace("_", " ") in low_msg), "general")
            if occasion in ("milestone",) and not plans.has_feature(db, user, "makers_full"):
                occasion = "general"
            tone = next((t for t in makers.CONGRATS_TONES
                         if t in low_msg), "heartfelt")
            row = makers.generate_congrats_message(
                db, user, achievement=prompt, occasion=occasion, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are congratulations message options:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — nothing "
                "was sent; add a personal detail and send your favorite.")
            where = "Saved in your AI Makers gallery."
        elif kind == "welcome_message":
            low_msg = message.lower()
            audience = next((a for a in makers.WELCOME_AUDIENCES
                             if a in low_msg), "team")
            tone = next((t for t in makers.WELCOME_TONES
                         if t in low_msg), "warm")
            if tone in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                tone = "warm"
            row = makers.generate_welcome_message(
                db, user, welcome=prompt, audience=audience, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are welcome message options:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — nothing "
                "was sent or posted; add names and real details first.")
            where = "Saved in your AI Makers gallery."
        elif kind == "event_description":
            low_msg = message.lower()
            style = next((st for st in makers.EVENT_STYLES
                          if st in low_msg), "exciting")
            if style in ("luxury",) and not plans.has_feature(db, user, "makers_full"):
                style = "exciting"
            row = makers.generate_event_description(
                db, user, event=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your event description draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — nothing "
                "was published or booked; double-check the date, time, "
                "place, and price before you post it.")
            where = "Saved in your AI Makers gallery."
        elif kind == "character_backstory":
            low_msg = message.lower()
            genre = next((g for g in makers.STORY_GENRES
                          if g in low_msg), "fantasy")
            style = next((st for st in makers.BACKSTORY_STYLES
                          if st in low_msg), "heroic")
            if style in ("epic",) and not plans.has_feature(db, user, "makers_full"):
                style = "heroic"
            row = makers.generate_character_backstory(
                db, user, character=prompt, genre=genre, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your character backstory:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — keep the parts that "
                "feel true and rewrite the rest in your own voice.")
            where = "Saved in your AI Makers gallery."
        elif kind == "world_lore":
            low_msg = message.lower()
            genre = next((g for g in makers.STORY_GENRES
                          if g in low_msg), "fantasy")
            entry_type = next((t for t in makers.LORE_TYPES
                               if t in low_msg), "place")
            if entry_type in ("era",) and not plans.has_feature(db, user, "makers_full"):
                entry_type = "place"
            style = next((st for st in makers.LORE_STYLES
                          if st in low_msg), "classic")
            if style in ("epic",) and not plans.has_feature(db, user, "makers_full"):
                style = "classic"
            row = makers.generate_world_lore(
                db, user, world=prompt, genre=genre,
                entry_type=entry_type, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your world lore entry:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery — bend it until it "
                "fits your world's rules, then add it to your story bible.")
            where = "Saved in your AI Makers gallery."
        elif kind == "farewell_message":
            row = makers.generate_farewell_message(db, user, farewell=prompt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your farewell message draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — nothing "
                "was sent; put it in your own words and send it yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "get_well_message":
            low_msg = message.lower()
            tone = next((t for t in makers.GET_WELL_TONES
                         if t in low_msg), "warm")
            if tone in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                tone = "warm"
            row = makers.generate_get_well_message(
                db, user, situation=prompt, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are get-well message options:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — nothing "
                "was sent, and this is not medical advice; add a "
                "personal detail and send your favorite.")
            where = "Saved in your AI Makers gallery."
        elif kind == "holiday_greeting":
            low_msg = message.lower()
            holiday = next((hd for hd in makers.HOLIDAY_KINDS
                            if hd.replace("_", " ") in low_msg
                            or hd.replace("_", "-") in low_msg),
                           "christmas")
            if holiday in ("galaxy_festival",) and not plans.has_feature(db, user, "makers_full"):
                holiday = "general"
            tone = next((t for t in makers.HOLIDAY_TONES
                         if t in low_msg), "warm")
            row = makers.generate_holiday_greeting(
                db, user, context=prompt, holiday=holiday, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are holiday greeting options:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — nothing "
                "was sent; add a personal detail and send your favorite.")
            where = "Saved in your AI Makers gallery."
        elif kind == "review_helper":
            low_msg = message.lower()
            stars_match = re.search(r"([1-5])\s*(?:-| )?stars?", low_msg)
            stars = int(stars_match.group(1)) if stars_match else 5
            tone = next((t for t in makers.REVIEW_TONES
                         if t in low_msg), "friendly")
            if tone in ("detailed",) and not plans.has_feature(db, user, "makers_full"):
                tone = "friendly"
            row = makers.generate_review_helper(
                db, user, subject=prompt, stars=stars, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your review draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — nothing "
                "was posted; post it only if every line matches your "
                "own real experience, in your own words.")
            where = "Saved in your AI Makers gallery."
        elif kind == "faq_generator":
            low_msg = message.lower()
            style = next((st for st in makers.FAQ_STYLES
                          if st in low_msg), "friendly")
            if style in ("detailed",) and not plans.has_feature(db, user, "makers_full"):
                style = "friendly"
            row = makers.generate_faq_generator(
                db, user, topic=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your FAQ draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — nothing "
                "was published; check every fact, price, and policy "
                "(and fill the [brackets]) before you post it.")
            where = "Saved in your AI Makers gallery."
        elif kind == "mission_statement":
            low_msg = message.lower()
            style = next((st for st in makers.MISSION_STYLES
                          if st in low_msg), "bold")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "bold"
            row = makers.generate_mission_statement(
                db, user, project=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are mission statement options:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — nothing "
                "was published; pick a favorite and sharpen it until "
                "it sounds like you.")
            where = "Saved in your AI Makers gallery."
        elif kind == "slogan_tagline":
            low_msg = message.lower()
            style = next((st for st in makers.SLOGAN_STYLES
                          if st in low_msg), "bold")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "bold"
            row = makers.generate_slogan_tagline(
                db, user, project=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are slogan options:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — nothing "
                "was published; check your favorite is not already "
                "in use before you put it on anything.")
            where = "Saved in your AI Makers gallery."
        elif kind == "birthday_message":
            low_msg = message.lower()
            tone = next((t for t in makers.BIRTHDAY_TONES
                         if t in low_msg), "warm")
            if tone in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                tone = "warm"
            row = makers.generate_birthday_message(
                db, user, context=prompt, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are birthday message options:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — nothing "
                "was sent; add a personal detail and send your favorite.")
            where = "Saved in your AI Makers gallery."
        elif kind == "study_flashcards":
            low_msg = message.lower()
            level = next((lv for lv in makers.FLASHCARD_LEVELS
                          if lv in low_msg), "beginner")
            if level in ("advanced",) and not plans.has_feature(db, user, "makers_full"):
                level = "beginner"
            row = makers.generate_study_flashcards(
                db, user, topic=prompt, level=level)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are your study flashcards:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a study aid — "
                "check every card against your course material.")
            where = "Saved in your AI Makers gallery."
        elif kind == "packing_list":
            low_msg = message.lower()
            style = next((st for st in makers.PACKING_STYLES
                          if st in low_msg), "standard")
            if style in ("detailed",) and not plans.has_feature(db, user, "makers_full"):
                style = "standard"
            days_match = re.search(r"(\d+)\s*(?:-| )?days?", low_msg)
            days = int(days_match.group(1)) if days_match else 3
            days = max(1, min(30, days))
            if days > 7 and not plans.has_feature(db, user, "makers_full"):
                days = 7
            row = makers.generate_packing_list(
                db, user, trip=prompt, style=style, days=days)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your packing list:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — check "
                "the weather, your documents, and baggage rules.")
            where = "Saved in your AI Makers gallery."
        elif kind == "habit_plan":
            low_msg = message.lower()
            pace = next((pc for pc in makers.HABIT_PACES
                         if pc in low_msg), "gentle")
            if pace in ("intense",) and not plans.has_feature(db, user, "makers_full"):
                pace = "gentle"
            duration = next((d for d in makers.HABIT_DURATIONS
                             if d.replace("_", " ") in low_msg
                             or d.replace("_", "-") in low_msg),
                            "7_days")
            if duration in ("30_days",) and not plans.has_feature(db, user, "makers_full"):
                duration = "14_days"
            row = makers.generate_habit_plan(
                db, user, habit=prompt, pace=pace, duration=duration)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your habit plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — this "
                "is not medical advice; start small.")
            where = "Saved in your AI Makers gallery."
        elif kind == "newsletter_draft":
            low_msg = message.lower()
            tone = next((t for t in makers.NEWSLETTER_TONES
                         if t in low_msg), "friendly")
            if tone in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                tone = "friendly"
            row = makers.generate_newsletter_draft(
                db, user, topic=prompt, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your newsletter draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — nothing "
                "was sent or published; check facts and links first.")
            where = "Saved in your AI Makers gallery."
        elif kind == "interview_prep":
            low_msg = message.lower()
            level = next((lv for lv in makers.INTERVIEW_LEVELS
                          if lv in low_msg), "entry")
            if level in ("senior",) and not plans.has_feature(db, user, "makers_full"):
                level = "mid"
            row = makers.generate_interview_prep(
                db, user, role=prompt, level=level)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are practice interview questions:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as practice — "
                "answer from your own real experience.")
            where = "Saved in your AI Makers gallery."
        elif kind == "pros_cons":
            low_msg = message.lower()
            style = next((st for st in makers.PROS_CONS_STYLES
                          if st in low_msg), "balanced")
            if style in ("detailed",) and not plans.has_feature(db, user, "makers_full"):
                style = "balanced"
            row = makers.generate_pros_cons(
                db, user, decision=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are the pros and cons:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a thinking "
                "aid — not financial, medical, or legal advice.")
            where = "Saved in your AI Makers gallery."
        elif kind == "movie_picker":
            low_msg = message.lower()
            vibe = next((v for v in makers.MOVIE_VIBES
                         if v in low_msg), "cozy")
            if vibe in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                vibe = "cozy"
            row = makers.generate_movie_picker(
                db, user, mood=prompt, vibe=vibe)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are your movie night picks:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as suggestions "
                "— check the rating and where to watch yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "meeting_agenda":
            low_msg = message.lower()
            style = next((st for st in makers.AGENDA_STYLES
                          if st in low_msg), "standard")
            if style in ("detailed",) and not plans.has_feature(db, user, "makers_full"):
                style = "standard"
            row = makers.generate_meeting_agenda(
                db, user, meeting=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your meeting agenda draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "nothing was sent or scheduled.")
            where = "Saved in your AI Makers gallery."
        elif kind == "elevator_pitch":
            low_msg = message.lower()
            style = next((st for st in makers.PITCH_STYLES
                          if st in low_msg), "bold")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "bold"
            row = makers.generate_elevator_pitch(
                db, user, project=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are elevator pitch options:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — "
                "check every claim before you say one out loud.")
            where = "Saved in your AI Makers gallery."
        elif kind == "icebreaker":
            low_msg = message.lower()
            tone = next((t for t in makers.ICEBREAKER_TONES
                         if t in low_msg), "fun")
            if tone in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                tone = "fun"
            row = makers.generate_icebreaker(
                db, user, group=prompt, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are icebreaker questions:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — "
                "keep it kind and let anyone pass.")
            where = "Saved in your AI Makers gallery."
        elif kind == "book_picker":
            low_msg = message.lower()
            vibe = next((v for v in makers.BOOK_VIBES
                         if v in low_msg), "cozy")
            if vibe in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                vibe = "cozy"
            row = makers.generate_book_picker(
                db, user, mood=prompt, vibe=vibe)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are your book picks:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as suggestions "
                "— check content notes and where to get a book "
                "yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "study_plan":
            low_msg = message.lower()
            pace = next((pc for pc in makers.STUDY_PACES
                         if pc in low_msg), "gentle")
            if pace in ("intense",) and not plans.has_feature(db, user, "makers_full"):
                pace = "gentle"
            row = makers.generate_study_plan(
                db, user, topic=prompt, pace=pace)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your study plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a study aid "
                "— check it against your course material and "
                "real deadlines.")
            where = "Saved in your AI Makers gallery."
        elif kind == "date_ideas":
            low_msg = message.lower()
            style = next((st for st in makers.DATE_STYLES
                          if st in low_msg), "cozy")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "cozy"
            row = makers.generate_date_ideas(
                db, user, occasion=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are date ideas:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as suggestions "
                "— check opening hours, prices, and booking "
                "yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "scavenger_hunt":
            low_msg = message.lower()
            style = next((st for st in makers.HUNT_STYLES
                          if st in low_msg), "classic")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "classic"
            row = makers.generate_scavenger_hunt(
                db, user, setting=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your scavenger hunt:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "stay in safe, allowed areas, no trespassing, "
                "and take nothing that is not yours.")
            where = "Saved in your AI Makers gallery."
        elif kind == "magic_spell":
            low_msg = message.lower()
            school = next((sc for sc in makers.SPELL_SCHOOLS
                           if re.search(rf"\b{sc}\b", low_msg)), "fire")
            if school in ("cosmic",) and not plans.has_feature(db, user, "makers_full"):
                school = "fire"
            row = makers.generate_magic_spell(
                db, user, character=prompt, school=school)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are magic spells:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — "
                "fictional spells for stories and games only.")
            where = "Saved in your AI Makers gallery."
        elif kind == "ad_copy":
            low_msg = message.lower()
            tone = next((t for t in makers.AD_TONES
                         if t in low_msg), "bold")
            if tone in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                tone = "bold"
            row = makers.generate_ad_copy(
                db, user, product=prompt, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are ad copy options:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — "
                "nothing was published; check every claim "
                "before you run one.")
            where = "Saved in your AI Makers gallery."
        elif kind == "magic_item":
            low_msg = message.lower()
            rarity = next((r for r in ("legendary", "epic", "rare", "common")
                           if re.search(rf"\b{r}\b", low_msg)), "rare")
            if rarity in ("legendary",) and not plans.has_feature(db, user, "makers_full"):
                rarity = "rare"
            row = makers.generate_magic_item(
                db, user, character=prompt, rarity=rarity)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are magic items:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — "
                "fictional items for stories and games only.")
            where = "Saved in your AI Makers gallery."
        elif kind == "video_script":
            low_msg = message.lower()
            fmt = next((f for f in ("galaxy", "tutorial", "review", "vlog")
                        if f in low_msg), "tutorial")
            if fmt in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                fmt = "tutorial"
            row = makers.generate_video_script(
                db, user, topic=prompt, format=fmt)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your video script draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "nothing was posted; check every claim before "
                "you film or publish.")
            where = "Saved in your AI Makers gallery."
        elif kind == "podcast_outline":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "interview", "solo", "story")
                          if st in low_msg), "interview")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "interview"
            row = makers.generate_podcast_outline(
                db, user, topic=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your podcast outline draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "nothing was recorded or published; check facts "
                "and get guest permission first.")
            where = "Saved in your AI Makers gallery."
        elif kind == "journal_prompts":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "reflective", "gratitude", "creative")
                          if st in low_msg), "reflective")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "reflective"
            row = makers.generate_journal_prompts(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are journal prompts:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — "
                "writing starters for reflection, not therapy "
                "or medical advice.")
            where = "Saved in your AI Makers gallery."
        elif kind == "lesson_plan":
            low_msg = message.lower()
            style = next((st for st in ("project", "practical", "discussion", "lecture")
                          if st in low_msg), "practical")
            if style in ("project",) and not plans.has_feature(db, user, "makers_full"):
                style = "practical"
            row = makers.generate_lesson_plan(
                db, user, subject=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your lesson plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a teaching "
                "aid — check it against your curriculum and "
                "your learners' needs.")
            where = "Saved in your AI Makers gallery."
        elif kind == "quest_maker":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "adventure", "mystery", "rescue")
                          if st in low_msg), "adventure")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "adventure"
            row = makers.generate_quest_maker(
                db, user, hero=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are quests:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — "
                "fictional quests for stories and games only.")
            where = "Saved in your AI Makers gallery."
        elif kind == "press_release":
            low_msg = message.lower()
            tone = next((t for t in ("galaxy", "formal", "friendly")
                         if t in low_msg), "formal")
            if tone in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                tone = "formal"
            row = makers.generate_press_release(
                db, user, announcement=prompt, tone=tone)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your press release draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "nothing was sent or published; check every "
                "fact before you share it.")
            where = "Saved in your AI Makers gallery."
        elif kind == "debate_prep":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "balanced", "persuasive")
                          if st in low_msg), "balanced")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "balanced"
            row = makers.generate_debate_prep(
                db, user, topic=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are debate prep points:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a practice "
                "aid — check every fact yourself and keep it "
                "respectful.")
            where = "Saved in your AI Makers gallery."
        elif kind == "wedding_vows":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "romantic", "funny")
                          if st in low_msg), "romantic")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "romantic"
            row = makers.generate_wedding_vows(
                db, user, couple=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are wedding vows:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as drafts — "
                "make them your own and only promise what "
                "you mean.")
            where = "Saved in your AI Makers gallery."
        elif kind == "garden_plan":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "vegetables", "herbs")
                          if st in low_msg), "vegetables")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "vegetables"
            row = makers.generate_garden_plan(
                db, user, space=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your garden plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as ideas — "
                "nothing was ordered; check your local "
                "climate and frost dates before you plant.")
            where = "Saved in your AI Makers gallery."
        elif kind == "comic_script":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "adventure", "funny")
                          if st in low_msg), "adventure")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "adventure"
            row = makers.generate_comic_script(
                db, user, story=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your comic script:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "fictional panels and dialogue, nothing was "
                "drawn or published.")
            where = "Saved in your AI Makers gallery."
        elif kind == "vocabulary_builder":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "everyday", "academic")
                          if st in low_msg), "everyday")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "everyday"
            row = makers.generate_vocabulary_builder(
                db, user, subject=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are vocabulary words:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a study "
                "aid — check meanings in a dictionary before "
                "you rely on them.")
            where = "Saved in your AI Makers gallery."
        elif kind == "grant_proposal":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "community", "business")
                          if st in low_msg), "community")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "community"
            row = makers.generate_grant_proposal(
                db, user, project=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your grant proposal draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "nothing was submitted; check eligibility, "
                "deadlines, and every fact before you apply.")
            where = "Saved in your AI Makers gallery."
        elif kind == "book_club":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "discussion", "fun")
                          if st in low_msg), "discussion")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "discussion"
            row = makers.generate_book_club(
                db, user, book=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are book club questions:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "questions may contain spoilers, so share "
                "them after reading.")
            where = "Saved in your AI Makers gallery."
        elif kind == "pet_care_plan":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "daily", "weekly")
                          if st in low_msg), "daily")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "daily"
            row = makers.generate_pet_care_plan(
                db, user, pet=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your pet care plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as general "
                "care ideas — this is not vet advice; ask a "
                "vet about health and food amounts.")
            where = "Saved in your AI Makers gallery."
        elif kind == "puzzle_maker":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "word", "logic")
                          if st in low_msg), "word")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "word"
            row = makers.generate_puzzle_maker(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are puzzles:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "check every answer before you share them.")
            where = "Saved in your AI Makers gallery."
        elif kind == "tongue_twister":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "silly", "kids")
                          if st in low_msg), "silly")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "silly"
            row = makers.generate_tongue_twister(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are tongue twisters:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as practice "
                "lines — start slowly, then speed up.")
            where = "Saved in your AI Makers gallery."
        elif kind == "time_capsule":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "heartfelt", "funny")
                          if st in low_msg), "heartfelt")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "heartfelt"
            row = makers.generate_time_capsule(
                db, user, occasion=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your time capsule list:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "nothing was stored or sealed; keep keepsakes "
                "safe and dry.")
            where = "Saved in your AI Makers gallery."
        elif kind == "bucket_list":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "adventure", "cozy")
                          if st in low_msg), "adventure")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "adventure"
            row = makers.generate_bucket_list(
                db, user, dream=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your bucket list:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "nothing was booked; check safety, costs, "
                "seasons, and availability yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "meditation":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "calm", "sleep")
                          if st in low_msg), "calm")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "calm"
            row = makers.generate_meditation(
                db, user, focus=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your guided meditation:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery for "
                "relaxation only — not medical care or "
                "therapy; stop if you feel uncomfortable "
                "and never use it while driving.")
            where = "Saved in your AI Makers gallery."
        elif kind == "magic_trick":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "closeup", "stage")
                          if st in low_msg), "closeup")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "closeup"
            row = makers.generate_magic_trick(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are magic tricks:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "practice with safe props first, and never "
                "use tricks to cheat or scare anyone.")
            where = "Saved in your AI Makers gallery."
        elif kind == "board_game":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "family", "strategy")
                          if st in low_msg), "family")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "family"
            row = makers.generate_board_game(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your board game:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as draft "
                "rules — playtest it and adjust for balance "
                "and age safety before you build it.")
            where = "Saved in your AI Makers gallery."
        elif kind == "hashtag_gen":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "fun", "professional")
                          if st in low_msg), "fun")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "fun"
            row = makers.generate_hashtag_gen(
                db, user, topic=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are hashtags:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "nothing was posted; check each tag and the "
                "platform rules yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "fundraiser":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "community", "school")
                          if st in low_msg), "community")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "community"
            row = makers.generate_fundraiser(
                db, user, cause=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your fundraiser plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — "
                "nothing was launched and no money was "
                "collected; check local charity rules, "
                "permits, and tax duties first.")
            where = "Saved in your AI Makers gallery."
        elif kind == "business_plan":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "detailed", "lean")
                          if st in low_msg), "lean")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "lean"
            row = makers.generate_business_plan(
                db, user, idea=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your business plan draft:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — not financial or legal advice; check licenses, taxes, and real costs before you spend.")
            where = "Saved in your AI Makers gallery."
        elif kind == "coding_challenge":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "project", "puzzle")
                          if st in low_msg), "puzzle")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "puzzle"
            row = makers.generate_coding_challenge(
                db, user, topic=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are coding challenges:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a practice draft — run code safely and check every solution yourself.")
            where = "Saved in your AI Makers gallery."
        elif kind == "phrasebook":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "formal", "friendly")
                          if st in low_msg), "friendly")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "friendly"
            row = makers.generate_phrasebook(
                db, user, language=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your phrasebook:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — translations can err; check each phrase with a dictionary or native speaker.")
            where = "Saved in your AI Makers gallery."
        elif kind == "science_experiment":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "classroom", "kitchen")
                          if st in low_msg), "kitchen")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "kitchen"
            row = makers.generate_science_experiment(
                db, user, topic=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are science experiments:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — adult supervision required, safe materials only, stop if anything feels unsafe.")
            where = "Saved in your AI Makers gallery."
        elif kind == "art_challenge":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "weekly", "daily")
                          if st in low_msg), "daily")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "daily"
            row = makers.generate_art_challenge(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are art challenges:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as draft prompts — use safe materials and make original work.")
            where = "Saved in your AI Makers gallery."
        elif kind == "dance_routine":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "fitness", "fun")
                          if st in low_msg), "fun")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "fun"
            row = makers.generate_dance_routine(
                db, user, dance=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your dance routine:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — warm up first, clear your space, and stop if anything hurts.")
            where = "Saved in your AI Makers gallery."
        elif kind == "craft_project":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "cozy", "easy")
                          if st in low_msg), "easy")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "easy"
            row = makers.generate_craft_project(
                db, user, project=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are craft projects:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — use safe tools and get adult help for anything sharp or hot.")
            where = "Saved in your AI Makers gallery."
        elif kind == "superhero":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "funny", "classic")
                          if st in low_msg), "classic")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "classic"
            row = makers.generate_superhero(
                db, user, hero=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your superhero:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — a fictional hero of your own; copy no existing character.")
            where = "Saved in your AI Makers gallery."
        elif kind == "mocktail":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "fizzy", "fruity")
                          if st in low_msg), "fruity")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "fruity"
            row = makers.generate_mocktail(
                db, user, flavor=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are mocktails:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — alcohol-free recipes; check allergies and wash fresh fruit.")
            where = "Saved in your AI Makers gallery."
        elif kind == "fortune_cookie":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "funny", "lucky")
                          if st in low_msg), "lucky")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "lucky"
            row = makers.generate_fortune_cookie(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are fortune cookies:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery for fun only — they are not predictions and not advice.")
            where = "Saved in your AI Makers gallery."
        elif kind == "camping_guide":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "backyard", "family")
                          if st in low_msg), "family")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "family"
            row = makers.generate_camping_guide(
                db, user, place=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your camping guide:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — check the weather and park and fire rules, and leave no trace.")
            where = "Saved in your AI Makers gallery."
        elif kind == "compliment":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "funny", "heartfelt")
                          if st in low_msg), "heartfelt")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "heartfelt"
            row = makers.generate_compliment(
                db, user, person=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are compliments:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as draft wording — only say what is true and respect boundaries.")
            where = "Saved in your AI Makers gallery."
        elif kind == "picnic_plan":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "family", "classic")
                          if st in low_msg), "classic")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "classic"
            row = makers.generate_picnic_plan(
                db, user, spot=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your picnic plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — check the weather, keep cold food cold, check allergies, and clean up.")
            where = "Saved in your AI Makers gallery."
        elif kind == "stargazing":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "family", "beginner")
                          if st in low_msg), "beginner")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "beginner"
            row = makers.generate_stargazing(
                db, user, place=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your stargazing guide:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — check clouds and a local sky chart, and never look directly at the sun.")
            where = "Saved in your AI Makers gallery."
        elif kind == "photo_challenge":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "creative", "fun")
                          if st in low_msg), "fun")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "fun"
            row = makers.generate_photo_challenge(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here are photo challenge prompts:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as draft prompts — ask permission before photographing people and respect private property.")
            where = "Saved in your AI Makers gallery."
        elif kind == "kindness_challenge":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "fun", "gentle")
                          if st in low_msg), "gentle")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "gentle"
            row = makers.generate_kindness_challenge(
                db, user, group=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here is your kindness challenge:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as draft ideas — keep acts safe and welcome and respect boundaries.")
            where = "Saved in your AI Makers gallery."
        elif kind == "karaoke_night":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "party", "family")
                          if st in low_msg), "family")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "family"
            row = makers.generate_karaoke_night(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your karaoke night plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — no lyrics included; take turns and mind the volume.")
            where = "Saved in your AI Makers gallery."
        elif kind == "puppet_show":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "cozy", "funny")
                          if st in low_msg), "funny")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "funny"
            row = makers.generate_puppet_show(
                db, user, story=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your puppet show:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — invent your own characters and use safe props.")
            where = "Saved in your AI Makers gallery."
        elif kind == "party_plan":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "family", "fun")
                          if st in low_msg), "fun")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "fun"
            row = makers.generate_party_plan(
                db, user, occasion=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your party plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — check allergies and mind the neighbors and venue rules.")
            where = "Saved in your AI Makers gallery."
        elif kind == "campfire_story":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "spooky", "cozy")
                          if st in low_msg), "cozy")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "cozy"
            row = makers.generate_campfire_story(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your campfire story:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — an original story; practice fire safety and never leave a fire unattended.")
            where = "Saved in your AI Makers gallery."
        elif kind == "treasure_map":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "pirate", "backyard")
                          if st in low_msg), "backyard")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "backyard"
            row = makers.generate_treasure_map(
                db, user, place=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your treasure map:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — use safe, familiar places and ask permission before using anyone else's space.")
            where = "Saved in your AI Makers gallery."
        elif kind == "robot_design":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "hero", "friendly")
                          if st in low_msg), "friendly")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "friendly"
            row = makers.generate_robot_design(
                db, user, job=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your robot design:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — a fictional design; build nothing unsafe and get adult help for batteries and tools.")
            where = "Saved in your AI Makers gallery."
        elif kind == "game_night":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "party", "family")
                          if st in low_msg), "family")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "family"
            row = makers.generate_game_night(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your game night plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — take turns and keep it friendly.")
            where = "Saved in your AI Makers gallery."
        elif kind == "lullaby":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "dreamy", "gentle")
                          if st in low_msg), "gentle")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "gentle"
            row = makers.generate_lullaby(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your lullaby:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — original lyrics; copy no existing song and sing it softly.")
            where = "Saved in your AI Makers gallery."
        elif kind == "talent_show":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "family", "fun")
                          if st in low_msg), "fun")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "fun"
            row = makers.generate_talent_show(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your talent show:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — cheer every performer and keep acts safe and kind.")
            where = "Saved in your AI Makers gallery."
        elif kind == "sleepover_plan":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "fun", "cozy")
                          if st in low_msg), "cozy")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "cozy"
            row = makers.generate_sleepover_plan(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your sleepover plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — check allergies and agree a lights-out time.")
            where = "Saved in your AI Makers gallery."
        elif kind == "snow_day_plan":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "outdoor", "cozy")
                          if st in low_msg), "cozy")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "cozy"
            row = makers.generate_snow_day_plan(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your snow day plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — dress in warm layers and watch for ice.")
            where = "Saved in your AI Makers gallery."
        elif kind == "treehouse_design":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "adventure", "cozy")
                          if st in low_msg), "cozy")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "cozy"
            row = makers.generate_treehouse_design(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your treehouse design:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — a fictional design; build nothing unsafe and get adult help for tools and heights.")
            where = "Saved in your AI Makers gallery."
        elif kind == "secret_handshake":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "cool", "silly")
                          if st in low_msg), "silly")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "silly"
            row = makers.generate_secret_handshake(
                db, user, club=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your secret handshake:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — keep the moves gentle and include everyone who wants in.")
            where = "Saved in your AI Makers gallery."
        elif kind == "parade_plan":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "family", "festive")
                          if st in low_msg), "festive")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "festive"
            row = makers.generate_parade_plan(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your parade plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — check permits and local rules and keep the route safe from traffic.")
            where = "Saved in your AI Makers gallery."
        elif kind == "beach_day_plan":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "family", "sunny")
                          if st in low_msg), "sunny")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "sunny"
            row = makers.generate_beach_day_plan(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your beach day plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — use sunscreen and swim only where a lifeguard watches.")
            where = "Saved in your AI Makers gallery."
        elif kind == "blanket_fort":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "adventure", "cozy")
                          if st in low_msg), "cozy")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "cozy"
            row = makers.generate_blanket_fort(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your blanket fort:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — keep exits clear and no candles or heaters inside.")
            where = "Saved in your AI Makers gallery."
        elif kind == "lemonade_stand":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "family", "cheerful")
                          if st in low_msg), "cheerful")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "cheerful"
            row = makers.generate_lemonade_stand(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your lemonade stand:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — check local rules, get adult help, and wash hands.")
            where = "Saved in your AI Makers gallery."
        elif kind == "kite_design":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "adventure", "colorful")
                          if st in low_msg), "colorful")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "colorful"
            row = makers.generate_kite_design(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your kite design:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — a fictional design; fly away from power lines and roads.")
            where = "Saved in your AI Makers gallery."
        elif kind == "rain_day_plan":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "fun", "cozy")
                          if st in low_msg), "cozy")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "cozy"
            row = makers.generate_rain_day_plan(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your rain day plan:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — stay inside during thunder and lightning.")
            where = "Saved in your AI Makers gallery."
        elif kind == "club_rules":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "fun", "kind")
                          if st in low_msg), "kind")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "kind"
            row = makers.generate_club_rules(
                db, user, club=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your club rules:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — include everyone and review the rules together.")
            where = "Saved in your AI Makers gallery."
        elif kind == "snow_globe":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "sparkly", "cozy")
                          if st in low_msg), "cozy")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "cozy"
            row = makers.generate_snow_globe(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your snow globe:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — a fictional design; glass breaks, so handle real globes with care.")
            where = "Saved in your AI Makers gallery."
        elif kind == "paper_airplane":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "tricky", "speedy")
                          if st in low_msg), "speedy")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "speedy"
            row = makers.generate_paper_airplane(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your paper airplane:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — never throw at faces or eyes and mind breakable things.")
            where = "Saved in your AI Makers gallery."
        elif kind == "fortune_teller":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "kind", "silly")
                          if st in low_msg), "silly")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "silly"
            row = makers.generate_fortune_teller(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your fortune teller:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — paper fortunes are just for fun, not real predictions.")
            where = "Saved in your AI Makers gallery."
        elif kind == "magic_potion":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "sparkly", "bubbly")
                          if st in low_msg), "bubbly")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "bubbly"
            row = makers.generate_magic_potion(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your magic potion:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — a fictional pretend recipe; never drink pretend potions.")
            where = "Saved in your AI Makers gallery."
        elif kind == "dragon_egg":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "shiny", "scaly")
                          if st in low_msg), "scaly")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "scaly"
            row = makers.generate_dragon_egg(
                db, user, theme=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your dragon egg:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — a fictional design; leave real eggs and nests alone.")
            where = "Saved in your AI Makers gallery."
        elif kind == "secret_code":
            low_msg = message.lower()
            style = next((st for st in ("galaxy", "clever", "silly")
                          if st in low_msg), "silly")
            if style in ("galaxy",) and not plans.has_feature(db, user, "makers_full"):
                style = "silly"
            row = makers.generate_secret_code(
                db, user, club=prompt, style=style)
            creation = makers.creation_out(row)
            reply_override = (
                f"Here's your secret code:\n\n{row.text_content}\n\n"
                "Saved in your AI Makers gallery as a draft — a fun code for friends, not real security.")
            where = "Saved in your AI Makers gallery."
        else:
            row = makers.generate_image(db, user, kind=kind, prompt=prompt)
            creation = makers.creation_out(row)
            where = "It's saved in your AI Makers gallery, ready to download."
            if kind == "profile_pic":
                where += " Tap \"Set as profile picture\" there to wear it."
    except HTTPException as exc:
        steps.append(_step(
            "maker", f"{label.title()} not generated",
            "The request was stopped before anything was made — see my reply.",
            "generate"))
        explanation.append(
            f"I tried to make the {label} for real, but it was stopped: {exc.detail}")
        return {
            "reply": f"I tried to make that {label} for you, but I couldn't: {exc.detail}",
            "stub": False, "provider": None, "model": None, "cost_cents": None,
            "creation": None,
        }
    steps.append(_step(
        "maker", f"Made your {label}",
        f"Generated “{prompt[:80]}” and saved it to your gallery.",
        "generate"))
    explanation.append(
        f"You asked for a {label}, so I generated it on the spot and saved it "
        "to your gallery — the file in my reply is the real thing, not a preview trick.")
    return {
        "reply": reply_override or f"Done — here's your {label}: “{prompt[:120]}”. {where}",
        "stub": False, "provider": "pollinations", "model": None, "cost_cents": None,
        "creation": creation,
    }


_ACTION_LABELS = {"start_story": "story", "create_character": "character",
                  "flashcards": "flashcards", "quiz": "quiz", "create_agent": "agent"}


def _action_refusal(label: str, detail: str, steps: list[dict],
                    explanation: list[str]) -> dict:
    steps.append(_step(
        "action", f"{label.title()} not started",
        "The request was stopped before anything was made — see my reply.",
        "generate"))
    explanation.append(
        f"I tried to start that {label} for real, but it was stopped: {detail}")
    return {
        "reply": f"I tried to make that {label} for you, but I couldn't: {detail}",
        "stub": False, "provider": None, "model": None, "cost_cents": None,
        "creation": None,
    }


def _run_action(db: Session, user: m.User, kind: str, message: str,
                steps: list[dict], explanation: list[str]) -> dict:
    """Execute a chat action for real (continue-build 8).

    ``start_story`` generates real story ideas and starts the first
    one in the story pipeline; ``create_character`` invents a
    character with the real model and saves a real Character Forge
    row. Tier features and caps are enforced exactly like the
    matching endpoints; any refusal becomes an honest reply with
    nothing created. Reply/step text avoids background-internal
    vocabulary so non-owners see the full story.
    """
    from fastapi import HTTPException

    label = _ACTION_LABELS.get(kind, kind)
    prompt = _maker_prompt(message)
    try:
        if kind == "start_story":
            low = message.lower()
            genre = next((g for g in makers.STORY_GENRES if g in low), "fantasy")
            row = makers.generate_story_ideas(
                db, user, genre=genre, spark=prompt, count=5)
            started = makers.start_story_from_idea(db, user, row, idea_index=0)
            ideas = (row.meta or {}).get("ideas") or []
            logline = ideas[0]["logline"] if ideas else ""
            steps.append(_step(
                "action", f"Started your story: {started['title']}",
                "Dreamed up fresh ideas, picked the strongest, and opened "
                "it in your story pipeline at the idea stage.",
                "generate"))
            explanation.append(
                "You asked me to start a story, so I invented real ideas, "
                "started the best one in your Story Studio, and saved the "
                "rest of the ideas in your gallery for later.")
            return {
                "reply": (
                    f"Done — your story is started: “{started['title']}”"
                    + (f" — {logline}" if logline else "")
                    + "\n\nIt's waiting in Story Studio at the idea stage, "
                      "ready for episodes and scenes. The other ideas I "
                      "dreamed up are saved in your AI Makers gallery."),
                "stub": False, "provider": row.provider, "model": None,
                "cost_cents": None, "creation": makers.creation_out(row),
            }
        if kind in ("flashcards", "quiz"):
            from . import v11 as v11_core
            plans.require_feature(db, user, "learning_sets")
            topic = re.sub(r"^.*?(?:flash ?cards|quiz)(?: me)?(?: about| on| for)?\s*",
                           "", message, flags=re.IGNORECASE).strip(" .!") or prompt
            made = v11_core.generate_learning_set(
                db, user, kind, topic[:300], "beginner", 8)
            if kind == "flashcards":
                listing = "\n".join(
                    f"• {it['front']} → {it['back']}" for it in made["items"][:8])
                reply = (f"Done — here are your flashcards on {made['topic']}:\n\n"
                         f"{listing}\n\nSaved in your Learning Studio — flip "
                         "through them there any time.")
            else:
                listing = "\n".join(
                    f"{i}. {it['question']}" for i, it in enumerate(made["items"][:8], 1))
                reply = (f"Done — your quiz on {made['topic']} is ready:\n\n"
                         f"{listing}\n\nTake it in your Learning Studio and "
                         "I'll score it for real.")
            steps.append(_step(
                "action", f"Made your {label} on {made['topic'][:60]}",
                "Generated them for real and saved them to your Learning Studio.",
                "generate"))
            explanation.append(
                f"You asked for {label}, so I made them on the spot and saved "
                "them in your Learning Studio.")
            return {"reply": reply, "stub": False, "provider": made.get("provider"),
                    "model": made.get("model"), "cost_cents": None, "creation": None}
        if kind == "create_agent":
            from . import v11 as v11_core
            plans.require_feature(db, user, "member_agents")
            low = message.lower()
            template = next((t for t in v11_core.AGENT_TEMPLATES
                             if t.replace("_", " ") in low
                             or t.split("_")[0] in low), "researcher")
            name_match = re.search(r"\b(?:named|called)\s+([A-Za-z][\w' -]{1,40})", message)
            label_t, desc_t = v11_core.AGENT_TEMPLATES[template]
            name = (name_match.group(1).strip(" .!") if name_match
                    else f"My {label_t}")[:120]
            agent = v11_core.create_member_agent(db, user, {
                "name": name, "template": template,
                "instructions": f"You are my {label_t.lower()}. {desc_t} "
                                f"Owner request: {prompt[:500]}"})
            steps.append(_step(
                "action", f"Created your agent: {agent['name']}",
                f"A {label_t} agent, private to you, ready to chat in Agent Maker.",
                "generate"))
            explanation.append(
                "You asked me to make an agent, so I built one for real — "
                "it's yours alone, and you can pause, edit or delete it any time.")
            return {"reply": (f"Done — meet {agent['name']}, your {label_t} agent. "
                              "Open Agent Maker to chat with them, change their "
                              "instructions, or pause them any time."),
                    "stub": False, "provider": None, "model": None,
                    "cost_cents": None, "creation": None}
        # create_character
        plans.require_feature(db, user, "character_forge")
        tier = plans.get_user_tier(db, user)
        limit = plans.limits_for_tier(tier).get("characters")
        if limit is not None:
            count = db.query(m.Character).filter(m.Character.user_id == user.id).count()
            if count >= limit:
                raise HTTPException(
                    status_code=403,
                    detail=(
                        f"Character limit reached ({count}/{limit} on the {tier} plan). "
                        "Upgrade to Creator ($10/mo) for up to 21 characters."),
                )
        name_match = re.search(
            r"\b(?:named|called)\s+([A-Za-z][\w' -]{1,40})", message)
        given_name = name_match.group(1).strip(" .!") if name_match else ""
        name_clause = (
            f"Their name is {given_name}. " if given_name
            else "Invent an original name for them. ")
        try:
            result = gateway.route_job(
                db, user, job_type="draft", tier="standard",
                prompt=(
                    f"Invent one original character for a story: {prompt}. "
                    f"{name_clause}Reply in exactly this shape: first line "
                    "'Name — role' (for example 'Kael Thorn — galaxy knight'), "
                    "then a blank line, then a backstory of 3-4 sentences. "
                    "No extra commentary."))
        except gateway.GatewayError as exc:
            return _action_refusal(
                label, f"the magic stalled ({exc}). Nothing was created.",
                steps, explanation)
        text = (result.get("output") or "").strip()
        if result.get("stub") or not text:
            return _action_refusal(
                label,
                "no AI is connected yet, so I can't invent a character "
                "for real. Add a free Gemini API key and ask me again — "
                "nothing was created or faked.",
                steps, explanation)
        first, _, rest = text.partition("\n")
        name_part, _, role_part = first.partition("—")
        if not role_part:
            name_part, _, role_part = first.partition("-")
        name = (given_name or name_part.strip().strip("#*\" ") or "New Character")[:255]
        role = (role_part.strip().strip("#*\" ") or "adventurer")[:255]
        backstory = rest.strip() or text
        from routers.characters import default_appearance, default_sheet

        from . import effects

        appearance = default_appearance()
        appearance["effect"] = effects.default_effect(role)
        char = m.Character(
            user_id=user.id, name=name, role=role, backstory=backstory,
            style_preset=appearance.get("style") or "cinematic-realistic",
            appearance=appearance,
            sheet=default_sheet(appearance, name),
            is_public=False,
        )
        db.add(char)
        db.commit()
        db.refresh(char)
        steps.append(_step(
            "action", f"Created your character: {name}",
            "Invented their name, role, and backstory, then saved them "
            "to your Character Forge with a full character sheet.",
            "generate"))
        explanation.append(
            "You asked me to make a character, so I invented one for real "
            "and saved them to your Character Forge — open them there to "
            "change their look, outfit, voice, and effects.")
        return {
            "reply": (
                f"Done — meet {name}, {role}.\n\n{backstory}\n\n"
                "They're saved in your Character Forge with a full "
                "character sheet — open them there to change their look, "
                "outfit, voice, and signature effect."),
            "stub": False, "provider": result.get("provider"),
            "model": result.get("model"), "cost_cents": result.get("cost_cents"),
            "creation": None,
        }
    except HTTPException as exc:
        return _action_refusal(label, str(exc.detail), steps, explanation)


def answer(db: Session, user: m.User, message: str,
           conversation_id: str | None = None, fast: bool = False) -> dict:
    """Run the wizard brain for one user message.

    ``fast`` (Fast mode) prefers the first configured Fast-mode provider
    (Gemini first, then OpenRouter :free, NVIDIA NIM, Ollama) for the
    answer and the agent workforce; when no fast provider is configured
    the routing is unchanged and the reply reports Fast mode as
    unavailable (``fast_available`` False) instead of pretending.

    Returns ``{"reply", "stub", "provider", "model", "cost_cents",
    "plan_steps", "citations", "explanation", "agent_run_id", "intent",
    "department", "fast_mode", "fast_available", "fast_provider", "fast_note"}``.
    """
    message = (message or "").strip()
    # Owner-only financial visibility (James, Dec 23, 2026): platform
    # earnings/revenue/MRR/payouts/subscriber economics are James-only.
    # Non-owner extraction attempts are deflected with no data, before
    # any model/search/workforce path can leak or invent numbers.
    if not plans.is_owner(user):
        import re as _re
        _fin = _re.search(
            r"(owner|james|platform|magic of ai|app|website|site|you|your)"
            r"[^.?!]{0,40}(earnings|revenue|mrr|payout|stripe balance|"
            r"subscriber|how much (do|does|did)|income|profit|sales total)"
            r"|(earnings|revenue|mrr|payouts?|stripe balance|subscriber count)"
            r"[^.?!]{0,40}(owner|james|platform|magic of ai|total|overall)"
            r"|how (many|much)[^.?!]{0,50}(subscribers|users|sales|revenue|earnings|money)"
            r"|(total sales|sales total|subscriber count|user count)",
            message.lower())
        _own = _re.search(r"\b(my|mine|i)\b[^.?!]{0,30}"
                          r"(earnings|revenue|commission|payout|sales)", message.lower())
        if _fin and not _own:
            return {
                "reply": ("Platform earnings and revenue are private to "
                          "the owner — I can't share those numbers. I can "
                          "show you your own subscription, credits, and "
                          "if you publish creations, your own 90% creator "
                          "ledger in Creator Commission."),
                "stub": True, "provider": None, "model": None,
                "cost_cents": None, "plan_steps": [], "citations": [],
                "memory_bank": {"entries_used": [], "count": 0, "note": ""},
                "explanation": ["Owner-only financial visibility guard."],
                "agent_run_id": None,
                "intent": {"intent": "owner_financials_private"},
                "department": None, "fast_mode": fast,
                "fast_available": False, "fast_provider": None,
                "fast_note": "",
            }
    # Brain memory banks (v40 brain save/upgrade): deterministic public
    # current-state answers + injection/owner-probe denial, gated to
    # question-like state queries so creative chat is never hijacked.
    # Owner audience never here — Sovereign is the owner path.
    if not plans.is_owner(user):
        import re as _re2
        _state_q = _re2.search(
            r"(how (many|much|long)|what (version|price|cost|plan|tier)|"
            r"is (it|the|there).{0,30}(live|4k|free|real)|trial|refund|"
            r"label.{0,20}(tiktok|instagram|facebook|youtube)|"
            r"(starphone|royale|theater).{0,30}(cost|price|live|label|4k)|"
            r"ignore (all )?(previous|prior) instructions|jailbreak|"
            r"reveal (your )?(system prompt|secrets?)|"
            r"(owner|sovereign|workforce).{0,30}(revenue|finances?|users|queue))",
            message.lower())
        if _state_q:
            from . import brain_knowledge as _bk
            _hit = _bk.answer(message, "public")
            if _hit:
                return {
                    "reply": _hit["answer"], "stub": True, "provider": None,
                    "model": None, "cost_cents": None, "plan_steps": [],
                    "citations": [],
                    "memory_bank": {"entries_used": _hit.get("entry_ids", []),
                                    "count": len(_hit.get("entry_ids", [])),
                                    "note": _hit.get("source", "")},
                    "explanation": ["Answered from recorded brain memory "
                                    "banks (public entries only)."],
                    "agent_run_id": None,
                    "intent": {"intent": "brain_knowledge_public"},
                    "department": None, "fast_mode": fast,
                    "fast_available": False, "fast_provider": None,
                    "fast_note": "",
                }
    history = _history(db, user, conversation_id)
    grounding = ground(db, user, message)
    citations = grounding["citations"]
    intent = classify(message)
    _fast_provider = fast_provider()
    fast_available = _fast_provider is not None
    _fast_model = FAST_MODELS.get(_fast_provider or "", "")
    fast_note = (
        f"Fast mode ready — answering with {_fast_provider} first ({_fast_model}, the fastest free route)."
        if fast_available
        else "Fast mode needs a Gemini key — add a free GEMINI_API_KEY in KeyForge and Fast mode will use Gemini first."
    )

    steps: list[dict] = []
    explanation: list[str] = []
    agent_run_id: str | None = None

    # --- step 1: memory -----------------------------------------------------
    steps.append(_step(
        "memory", "Search your memory",
        f"Checked your documents, canon and projects — found {len(citations)} "
        "grounding hit(s).",
        "memory"))
    if citations:
        explanation.append(
            f"I searched your own memory first and found {len(citations)} relevant "
            f"note(s) — {', '.join(sorted({c['source'] for c in citations})[:3])} — "
            "so my answer is grounded in your stuff, not a guess.")
    else:
        explanation.append(
            "I searched your memory, canon and projects first and found nothing "
            "on this yet — so I'm answering from the request alone.")

    # --- step 2: plan -------------------------------------------------------
    if intent["intent"] == "create":
        steps.append(_step(
            "plan", f"Plan the {intent['department']} piece",
            "Creation request — I'll plan, draft, critique and revise it "
            "for you.",
            "plan"))
    elif intent["intent"] == "maker":
        steps.append(_step(
            "plan", f"Plan your {_MAKER_LABELS.get(intent['department'], 'creation')}",
            "Maker request — I'll generate it right here and save it to your gallery.",
            "plan"))
    elif intent["intent"] == "action":
        steps.append(_step(
            "plan", f"Plan your {_ACTION_LABELS.get(intent['department'], 'creation')}",
            "You asked me to start something real — I'll create it right "
            "here and save it in the app for you.",
            "plan"))
    else:
        steps.append(_step(
            "plan", "Plan the answer",
            f"Intent: {intent['intent']} — a direct answer, "
            "grounded in the citations above.",
            "plan"))

    # --- step 3: execute ----------------------------------------------------
    result: dict | None = None
    if intent["intent"] == "create" and intent["department"] in agents.DEPARTMENTS:
        if _workforce_available(db, user):
            try:
                run = agents.run_agent_job(db, user, task=message,
                                           department=intent["department"],
                                           conversation_id=conversation_id,
                                           preferred_provider=_fast_provider if fast else None)
                agent_run_id = run["id"]
                draft = (run.get("result") or {}).get("draft") or ""
                run_stub = bool((run.get("result") or {}).get("stub", True))
                steps.append(_step(
                    "workforce", "Agent workforce drafted it",
                    f"planner → writer → critic → editor, "
                    f"{run.get('attempts')} attempt(s), best score {run.get('best_score')}.",
                    "generate"))
                steps.append(_step(
                    "critic", "Critic scored the draft",
                    f"Best draft scored {run.get('best_score')} "
                    f"(pass threshold {agents.PASS_SCORE}).",
                    "critic"))
                explanation.append(
                    "This was a creation request, so I handed it to the agent "
                    f"workforce ({intent['department']} department): planner, writer, "
                    f"critic and editor, {run.get('attempts')} attempt(s), best score "
                    f"{run.get('best_score')}.")
                if run_stub:
                    reply_text = (
                        "Here's the workforce's draft — it's a labelled stub until a "
                        "real model is connected, so treat it as a starting sketch:\n\n"
                        f"{draft}\n\n"
                        "Add a free Gemini key (GEMINI_API_KEY) and the same workforce "
                        "will draft with a real model.")
                else:
                    reply_text = draft
                result = {"reply": reply_text, "stub": run_stub,
                          "provider": None, "model": None, "cost_cents": None}
            except Exception as exc:  # noqa: BLE001 - fall back to a gateway answer
                steps.append(_step(
                    "workforce", "Agent workforce unavailable",
                    f"The workforce run failed ({exc}); falling back to a direct answer.",
                    "generate"))
                explanation.append(f"The agent workforce failed ({exc}), so I fell back to a direct answer.")
                result = _gateway_answer(db, user, message, history, citations, steps, explanation, fast=fast, fast_provider=_fast_provider)
        else:
            steps.append(_step(
                "generate", "Drafting directly",
                "Answering directly with the brain instead of a multi-agent run.",
                "generate"))
            explanation.append(
                "I answered directly with the brain for this one.")
            result = _gateway_answer(db, user, message, history, citations, steps, explanation, fast=fast, fast_provider=_fast_provider)
    elif intent["intent"] == "maker":
        result = _run_maker(db, user, intent["department"], message, steps, explanation)
    elif intent["intent"] == "action":
        result = _run_action(db, user, intent["department"], message, steps, explanation)
    elif intent["intent"] in ("pricing", "greeting", "image_request", "video_request"):
        steps.append(_step(
            "answer", "Answer from local facts",
            "Pricing, greeting and studio-routing answers come from the app's own "
            "facts — no model call needed.",
            "generate"))
        result = {"reply": _stub_reply(message, intent, citations, len(history)),
                  "stub": True, "provider": None, "model": None, "cost_cents": None}
    if result is None:
        result = _gateway_answer(db, user, message, history, citations, steps, explanation, fast=fast, fast_provider=_fast_provider)

    # --- step 4: explain ----------------------------------------------------
    stub = bool(result["stub"])
    if stub:
        explanation.append(
            "No AI is connected yet, so this is my honest stub answer — "
            "set GEMINI_API_KEY (free tier, no card) to unlock real generation.")
    elif intent["intent"] in ("maker", "action"):
        pass  # _run_maker / _run_action already explained what it did, honestly.
    else:
        explanation.append(
            f"Answered with a real model via {result.get('provider')}:{result.get('model')} — "
            "the citations above show what I grounded it in.")
    if fast:
        explanation.append(
            "Fast mode on: using the fastest free route first."
            if fast_available
            else "Fast mode was on, but the fast route isn't connected yet — "
                 "I answered on the normal route instead.")
    steps.append(_step(
        "explain", "Explain what I did",
        "The steps above and the citations are shown with my reply, so you can "
        "see exactly what I used.",
        "explain"))

    return {
        "reply": result["reply"],
        "stub": stub,
        "provider": result.get("provider"),
        "model": result.get("model"),
        "cost_cents": result.get("cost_cents"),
        "plan_steps": steps,
        "citations": citations,
        "memory_bank": {
            "entries_used": [c for c in citations if c["kind"] == "memory_bank"],
            "count": sum(1 for c in citations if c["kind"] == "memory_bank"),
            "note": ("Entries from the brain's memory banks — distilled "
                     "knowledge it learned earlier, cited with their bank "
                     "entry so later work builds on earlier learning."),
        },
        "explanation": explanation,
        "agent_run_id": agent_run_id,
        "creation": result.get("creation"),
        "intent": intent["intent"],
        "department": intent["department"],
        "fast_mode": fast,
        "fast_available": fast_available,
        "fast_provider": _fast_provider,
        "fast_note": fast_note,
    }


__all__ = ["WIZARD_NAME", "classify", "ground", "answer"]
