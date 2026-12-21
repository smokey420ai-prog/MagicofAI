"""AI Makers API (Dec 11, 2026 — continue-builds 5 + 6 + 7 + 8).

Owner direction: "Keep building new things on it more ai." Twenty-two
AI makers, all user-scoped (404, never a leak, for another user's
ids), tier gates enforced server-side via ``core/plans``:

- Image makers (Starter+, core styles; Creator = all styles):
  ``POST /v1/makers/logo/generate``, ``.../sticker/generate``,
  ``.../profile_pic/generate``, ``.../meme/generate``,
  ``.../thumbnail/generate`` (16:9, title baked in),
  ``.../book_cover/generate`` (portrait, title + author baked in),
  ``.../coloring_page/generate`` (printable line art),
  ``.../flyer/generate`` (headline + details baked in),
  ``.../business_card/generate`` (name + contact baked in),
  ``.../greeting_card/generate`` (message + from-line baked in),
  ``.../tattoo_design/generate``, ``.../interior_design/generate``
  (16:9 room renders), ``.../pet_portrait/generate``
  — real Pollinations free-tier generation.
- Audio maker: ``POST /v1/makers/ringtone/generate`` — real
  ElevenLabs voice MP3; honest 503 when no voice is connected.
- Text makers (Starter+): ``POST /v1/makers/caption/generate``,
  ``POST /v1/makers/story_idea/generate``,
  ``POST /v1/makers/name_gen/generate``,
  ``POST /v1/makers/prompt_enhance/generate``,
  ``POST /v1/makers/poem/generate``,
  ``POST /v1/makers/recipe/generate``,
  ``POST /v1/makers/workout_plan/generate``,
  ``POST /v1/makers/resume/generate`` — real model through
  the gateway; honest 503 when no model is connected, nothing faked.
- ``POST /v1/makers/story_idea/{id}/start-story`` — start a real
  story in the story pipeline from a generated idea.
- ``POST /v1/makers/profile-picture/{id}/apply`` +
  ``GET /v1/makers/profile-picture`` — set/read the profile picture.
- Gallery: ``GET /v1/makers/creations`` (+ ``?kind=``),
  ``GET .../creations/{id}/image``, ``.../audio``, ``.../download``,
  ``DELETE .../creations/{id}``.
- ``GET /v1/makers/catalog`` — kinds, styles, tier locks, usage.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import db_models as m

from core import makers as mk
from core.deps import get_db
from core.security import get_current_user

router = APIRouter(prefix="/v1/makers", tags=["makers"])


class ImageGenerateIn(BaseModel):
    prompt: str = Field(min_length=1, max_length=400)
    style: str | None = None
    title: str | None = Field(default=None, max_length=200)


class MemeGenerateIn(ImageGenerateIn):
    top_text: str = Field(default="", max_length=80)
    bottom_text: str = Field(default="", max_length=80)
    ai_caption: bool = False


class CaptionGenerateIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    platform: str = "instagram"
    tone: str = "funny"
    count: int = Field(default=5, ge=1, le=10)


class StoryIdeaGenerateIn(BaseModel):
    genre: str = "fantasy"
    spark: str = Field(default="", max_length=300)
    count: int = Field(default=5, ge=1, le=10)


class StartStoryIn(BaseModel):
    idea_index: int = Field(default=0, ge=0, le=9)


class ThumbnailGenerateIn(ImageGenerateIn):
    title_text: str = Field(default="", max_length=80)


class BookCoverGenerateIn(ImageGenerateIn):
    title_text: str = Field(default="", max_length=80)
    author: str = Field(default="", max_length=60)


class RingtoneGenerateIn(BaseModel):
    phrase: str = Field(min_length=1, max_length=200)
    title: str | None = Field(default=None, max_length=200)


class NameGenIn(BaseModel):
    category: str = "business"
    vibe: str = Field(default="", max_length=300)
    count: int = Field(default=10, ge=1, le=20)


class PromptEnhanceIn(BaseModel):
    prompt: str = Field(min_length=1, max_length=400)
    target: str = "image"


class FlyerGenerateIn(ImageGenerateIn):
    headline: str = Field(default="", max_length=80)
    details: str = Field(default="", max_length=140)


class BusinessCardGenerateIn(ImageGenerateIn):
    name: str = Field(default="", max_length=60)
    role_line: str = Field(default="", max_length=80)
    contact: str = Field(default="", max_length=80)


class PoemGenerateIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    form: str = "free_verse"
    mood: str = "heartfelt"


class RecipeGenerateIn(BaseModel):
    ingredients: str = Field(min_length=1, max_length=400)
    cuisine: str = "any"
    diet: str = "none"
    servings: int = Field(default=4, ge=1, le=12)


class GreetingCardGenerateIn(ImageGenerateIn):
    message: str = Field(default="", max_length=120)
    from_line: str = Field(default="", max_length=60)


class WorkoutPlanGenerateIn(BaseModel):
    goal: str = "get_fit"
    level: str = "beginner"
    days_per_week: int = Field(default=3, ge=2, le=6)
    equipment: str = "none"
    focus: str = Field(default="", max_length=200)


class ResumeGenerateIn(BaseModel):
    role: str = Field(min_length=1, max_length=120)
    experience: str = Field(min_length=1, max_length=1500)
    style: str = "professional"


class TranslateGenerateIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    target_language: str = "spanish"
    tone: str = "natural"
    source_language: str = "auto"


class BrandKitGenerateIn(BaseModel):
    prompt: str = Field(default="", max_length=400)
    style: str | None = None
    brand_name: str = Field(default="", max_length=80)
    tagline: str = Field(default="", max_length=140)
    source_creation_id: str | None = None


class DailyIdeaIn(BaseModel):
    focus: str = Field(default="", max_length=200)


class DreamJournalIn(BaseModel):
    dream: str = Field(min_length=1, max_length=1500)
    lens: str = "gentle"
    mood: str = "strange"


class PresentationIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    audience: str = "general"
    slides: int = Field(default=6, ge=3, le=12)
    notes: str = Field(default="", max_length=500)


class SocialCalendarIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    platform: str = "instagram"
    goal: str = "grow"
    days: int = Field(default=7, ge=1, le=14)


class MealPlannerIn(BaseModel):
    preferences: str = Field(min_length=1, max_length=400)
    days: int = Field(default=3, ge=1, le=7)
    diet: str = "none"
    people: int = Field(default=2, ge=1, le=12)


class TravelPlanIn(BaseModel):
    destination: str = Field(min_length=1, max_length=400)
    days: int = Field(default=3, ge=1, le=7)
    pace: str = "balanced"
    interests: str = Field(default="", max_length=300)


class GiftIdeasIn(BaseModel):
    recipient: str = Field(min_length=1, max_length=400)
    occasion: str = "birthday"
    budget: str = "under_25"


class BedtimeStoryIn(BaseModel):
    hero: str = Field(min_length=1, max_length=400)
    age_group: str = "kids"
    mood: str = "cozy"
    length: str = "medium"


class AffirmationIn(BaseModel):
    focus: str = Field(min_length=1, max_length=400)
    theme: str = "confidence"
    count: int = Field(default=7, ge=1, le=30)


class JokeIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    style: str = "dad"
    count: int = Field(default=5, ge=1, le=10)


class CosmicReadingIn(BaseModel):
    sign: str = "leo"
    focus: str = "general"
    timeframe: str = "today"
    question: str = Field(default="", max_length=300)


class MoviePosterIn(ImageGenerateIn):
    title_text: str = Field(default="", max_length=80)
    tagline: str = Field(default="", max_length=80)


class AlbumCoverIn(ImageGenerateIn):
    title_text: str = Field(default="", max_length=80)
    artist: str = Field(default="", max_length=60)


class QuizTriviaIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    difficulty: str = "medium"
    format: str = "multiple_choice"
    count: int = Field(default=5, ge=1, le=10)


class RiddleIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    style: str = "classic"
    count: int = Field(default=5, ge=1, le=10)


class SpeechIn(BaseModel):
    subject: str = Field(min_length=1, max_length=400)
    occasion: str = "birthday"
    tone: str = "heartfelt"
    length: str = "medium"
    details: str = Field(default="", max_length=500)


class ProductDescriptionIn(BaseModel):
    product: str = Field(min_length=1, max_length=400)
    platform: str = "general"
    tone: str = "friendly"
    audience: str = Field(default="", max_length=200)
    features: str = Field(default="", max_length=500)


class VoiceLinesIn(BaseModel):
    character: str = Field(min_length=1, max_length=400)
    mood: str = "heroic"
    count: int = Field(default=5, ge=1, le=8)


class CoverLetterIn(BaseModel):
    job: str = Field(min_length=1, max_length=400)
    experience: str = Field(default="", max_length=1000)
    tone: str = "professional"
    length: str = "medium"


class EmailWriterIn(BaseModel):
    purpose: str = Field(min_length=1, max_length=400)
    recipient: str = Field(default="", max_length=200)
    tone: str = "professional"
    length: str = "medium"


class StoryBlurbIn(BaseModel):
    summary: str = Field(min_length=1, max_length=400)
    genre: str = "fantasy"
    style: str = "epic"
    count: int = Field(default=5, ge=1, le=10)


class WorkoutPlaylistIn(BaseModel):
    workout: str = Field(min_length=1, max_length=400)
    genre: str = "mixed"
    energy: str = "high"
    count: int = Field(default=10, ge=1, le=20)


class TradingCardIn(ImageGenerateIn):
    card_name: str = Field(default="", max_length=60)
    power_line: str = Field(default="", max_length=80)
    rarity: str = "rare"


class ThankYouNoteIn(BaseModel):
    thanks: str = Field(min_length=1, max_length=400)
    recipient: str = Field(default="", max_length=200)
    tone: str = "heartfelt"
    length: str = "short"


class InvitationIn(BaseModel):
    event: str = Field(min_length=1, max_length=400)
    details: str = Field(default="", max_length=300)
    occasion: str = "party"
    style: str = "classic"
    count: int = Field(default=3, ge=1, le=5)


class SocialBioIn(BaseModel):
    about: str = Field(min_length=1, max_length=400)
    platform: str = "instagram"
    tone: str = "bold"
    count: int = Field(default=5, ge=1, le=10)


class UsernameGenIn(BaseModel):
    vibe: str = Field(min_length=1, max_length=400)
    style: str = "cool"
    count: int = Field(default=10, ge=1, le=20)


class ChapterOutlineIn(BaseModel):
    premise: str = Field(min_length=1, max_length=400)
    genre: str = "fantasy"
    style: str = "classic"
    count: int = Field(default=8, ge=1, le=15)


class DialogueSceneIn(BaseModel):
    scene: str = Field(min_length=1, max_length=400)
    genre: str = "fantasy"
    mood: str = "heartfelt"
    length: str = "medium"

class ApologyLetterIn(BaseModel):
    situation: str = Field(min_length=1, max_length=400)
    recipient: str = Field(default="", max_length=200)
    tone: str = "sincere"
    length: str = "short"


class CongratsMessageIn(BaseModel):
    achievement: str = Field(min_length=1, max_length=400)
    recipient: str = Field(default="", max_length=200)
    occasion: str = "general"
    tone: str = "heartfelt"
    count: int = Field(default=3, ge=1, le=5)


class WelcomeMessageIn(BaseModel):
    welcome: str = Field(min_length=1, max_length=400)
    audience: str = "team"
    tone: str = "warm"
    count: int = Field(default=3, ge=1, le=5)


class EventDescriptionIn(BaseModel):
    event: str = Field(min_length=1, max_length=400)
    details: str = Field(default="", max_length=300)
    style: str = "exciting"
    length: str = "medium"


class CharacterBackstoryIn(BaseModel):
    character: str = Field(min_length=1, max_length=400)
    genre: str = "fantasy"
    style: str = "heroic"
    length: str = "medium"


class WorldLoreIn(BaseModel):
    world: str = Field(min_length=1, max_length=400)
    genre: str = "fantasy"
    entry_type: str = "place"
    style: str = "classic"


class FarewellMessageIn(BaseModel):
    farewell: str = Field(min_length=1, max_length=400)
    recipient: str = Field(default="", max_length=200)
    tone: str = "heartfelt"
    length: str = "short"


class GetWellMessageIn(BaseModel):
    situation: str = Field(min_length=1, max_length=400)
    recipient: str = Field(default="", max_length=200)
    tone: str = "warm"
    count: int = Field(default=3, ge=1, le=5)


class NewYearTransitionIn(BaseModel):
    option: str = "welcome_2027"
    output: str = "card"
    recipient: str = Field(default="", max_length=200)
    message: str = Field(default="", max_length=200)
    photo_base64: str | None = Field(default=None, max_length=8000000)
    likeness_consent: bool = False


class HolidayGreetingIn(BaseModel):
    context: str = Field(min_length=1, max_length=400)
    recipient: str = Field(default="", max_length=200)
    holiday: str = "christmas"
    tone: str = "warm"
    count: int = Field(default=3, ge=1, le=5)


class ReviewHelperIn(BaseModel):
    subject: str = Field(min_length=1, max_length=400)
    experience: str = Field(default="", max_length=400)
    stars: int = Field(default=5, ge=1, le=5)
    tone: str = "friendly"
    length: str = "short"


class FaqGeneratorIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    details: str = Field(default="", max_length=400)
    style: str = "friendly"
    count: int = Field(default=5, ge=1, le=10)


class MissionStatementIn(BaseModel):
    project: str = Field(min_length=1, max_length=400)
    values: str = Field(default="", max_length=300)
    style: str = "bold"
    count: int = Field(default=3, ge=1, le=5)


class SloganTaglineIn(BaseModel):
    project: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "bold"
    count: int = Field(default=5, ge=1, le=10)


class BirthdayMessageIn(BaseModel):
    context: str = Field(min_length=1, max_length=400)
    recipient: str = Field(default="", max_length=200)
    tone: str = "warm"
    count: int = Field(default=3, ge=1, le=5)


class StudyFlashcardsIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    notes: str = Field(default="", max_length=400)
    level: str = "beginner"
    count: int = Field(default=5, ge=1, le=10)


class PackingListIn(BaseModel):
    trip: str = Field(min_length=1, max_length=400)
    details: str = Field(default="", max_length=300)
    style: str = "standard"
    days: int = Field(default=3, ge=1, le=30)


class HabitPlanIn(BaseModel):
    habit: str = Field(min_length=1, max_length=400)
    routine: str = Field(default="", max_length=300)
    pace: str = "gentle"
    duration: str = "7_days"


class NewsletterDraftIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    updates: str = Field(default="", max_length=400)
    tone: str = "friendly"
    length: str = "short"


class InterviewPrepIn(BaseModel):
    role: str = Field(min_length=1, max_length=400)
    background: str = Field(default="", max_length=300)
    level: str = "entry"
    count: int = Field(default=5, ge=1, le=10)


class ProsConsIn(BaseModel):
    decision: str = Field(min_length=1, max_length=400)
    context: str = Field(default="", max_length=300)
    style: str = "balanced"
    count: int = Field(default=3, ge=1, le=5)


class MoviePickerIn(BaseModel):
    mood: str = Field(min_length=1, max_length=400)
    favorites: str = Field(default="", max_length=300)
    vibe: str = "cozy"
    count: int = Field(default=3, ge=1, le=5)


class MeetingAgendaIn(BaseModel):
    meeting: str = Field(min_length=1, max_length=400)
    goals: str = Field(default="", max_length=300)
    style: str = "standard"
    count: int = Field(default=5, ge=1, le=10)


class ElevatorPitchIn(BaseModel):
    project: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "bold"
    count: int = Field(default=3, ge=1, le=5)


class IcebreakerIn(BaseModel):
    group: str = Field(min_length=1, max_length=400)
    setting: str = Field(default="", max_length=200)
    tone: str = "fun"
    count: int = Field(default=5, ge=1, le=10)


class BookPickerIn(BaseModel):
    mood: str = Field(min_length=1, max_length=400)
    favorites: str = Field(default="", max_length=300)
    vibe: str = "cozy"
    count: int = Field(default=3, ge=1, le=5)


class StudyPlanIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    materials: str = Field(default="", max_length=300)
    pace: str = "gentle"
    count: int = Field(default=5, ge=1, le=10)


class DateIdeasIn(BaseModel):
    occasion: str = Field(min_length=1, max_length=400)
    details: str = Field(default="", max_length=300)
    style: str = "cozy"
    count: int = Field(default=3, ge=1, le=5)


class ScavengerHuntIn(BaseModel):
    setting: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "classic"
    count: int = Field(default=5, ge=1, le=10)


class MagicSpellIn(BaseModel):
    character: str = Field(min_length=1, max_length=400)
    effect: str = Field(default="", max_length=200)
    school: str = "fire"
    count: int = Field(default=3, ge=1, le=5)


class AdCopyIn(BaseModel):
    product: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    tone: str = "bold"
    count: int = Field(default=3, ge=1, le=5)


class MagicItemIn(BaseModel):
    character: str = Field(min_length=1, max_length=400)
    power: str = Field(default="", max_length=200)
    rarity: str = "rare"
    count: int = Field(default=3, ge=1, le=5)


class VideoScriptIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    format: str = "tutorial"
    count: int = Field(default=5, ge=1, le=10)


class PodcastOutlineIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "interview"
    count: int = Field(default=5, ge=1, le=10)


class JournalPromptsIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    focus: str = Field(default="", max_length=200)
    style: str = "reflective"
    count: int = Field(default=5, ge=1, le=10)


class LessonPlanIn(BaseModel):
    subject: str = Field(min_length=1, max_length=400)
    learners: str = Field(default="", max_length=200)
    style: str = "practical"
    count: int = Field(default=5, ge=1, le=10)


class QuestMakerIn(BaseModel):
    hero: str = Field(min_length=1, max_length=400)
    world: str = Field(default="", max_length=200)
    style: str = "adventure"
    count: int = Field(default=3, ge=1, le=5)


class PressReleaseIn(BaseModel):
    announcement: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    tone: str = "formal"
    count: int = Field(default=3, ge=1, le=5)


class DebatePrepIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    position: str = Field(default="", max_length=200)
    style: str = "balanced"
    count: int = Field(default=5, ge=1, le=10)


class WeddingVowsIn(BaseModel):
    couple: str = Field(min_length=1, max_length=400)
    story: str = Field(default="", max_length=200)
    style: str = "romantic"
    count: int = Field(default=3, ge=1, le=5)


class GardenPlanIn(BaseModel):
    space: str = Field(min_length=1, max_length=400)
    climate: str = Field(default="", max_length=200)
    style: str = "vegetables"
    count: int = Field(default=5, ge=1, le=10)


class ComicScriptIn(BaseModel):
    story: str = Field(min_length=1, max_length=400)
    world: str = Field(default="", max_length=200)
    style: str = "adventure"
    count: int = Field(default=5, ge=1, le=10)


class VocabularyBuilderIn(BaseModel):
    subject: str = Field(min_length=1, max_length=400)
    focus: str = Field(default="", max_length=200)
    style: str = "everyday"
    count: int = Field(default=5, ge=1, le=10)


class GrantProposalIn(BaseModel):
    project: str = Field(min_length=1, max_length=400)
    funder: str = Field(default="", max_length=200)
    style: str = "community"
    count: int = Field(default=3, ge=1, le=5)


class BookClubIn(BaseModel):
    book: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "discussion"
    count: int = Field(default=5, ge=1, le=10)


class PetCarePlanIn(BaseModel):
    pet: str = Field(min_length=1, max_length=400)
    needs: str = Field(default="", max_length=200)
    style: str = "daily"
    count: int = Field(default=5, ge=1, le=10)


class PuzzleMakerIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "word"
    count: int = Field(default=5, ge=1, le=10)


class TongueTwisterIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "silly"
    count: int = Field(default=5, ge=1, le=10)


class TimeCapsuleIn(BaseModel):
    occasion: str = Field(min_length=1, max_length=400)
    memories: str = Field(default="", max_length=200)
    style: str = "heartfelt"
    count: int = Field(default=5, ge=1, le=10)

class BucketListIn(BaseModel):
    dream: str = Field(min_length=1, max_length=400)
    timeframe: str = Field(default="", max_length=200)
    style: str = "adventure"
    count: int = Field(default=5, ge=1, le=10)

class MeditationIn(BaseModel):
    focus: str = Field(min_length=1, max_length=400)
    setting: str = Field(default="", max_length=200)
    style: str = "calm"
    count: int = Field(default=5, ge=1, le=10)

class MagicTrickIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "closeup"
    count: int = Field(default=5, ge=1, le=10)

class BoardGameIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    players: str = Field(default="", max_length=200)
    style: str = "family"
    count: int = Field(default=5, ge=1, le=10)

class HashtagGenIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    platform: str = Field(default="", max_length=200)
    style: str = "fun"
    count: int = Field(default=5, ge=1, le=10)

class FundraiserIn(BaseModel):
    cause: str = Field(min_length=1, max_length=400)
    goal: str = Field(default="", max_length=200)
    style: str = "community"
    count: int = Field(default=5, ge=1, le=10)

class BusinessPlanIn(BaseModel):
    idea: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "lean"
    count: int = Field(default=5, ge=1, le=10)

class CodingChallengeIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    level: str = Field(default="", max_length=200)
    style: str = "puzzle"
    count: int = Field(default=5, ge=1, le=10)

class PhrasebookIn(BaseModel):
    language: str = Field(min_length=1, max_length=400)
    situation: str = Field(default="", max_length=200)
    style: str = "friendly"
    count: int = Field(default=5, ge=1, le=10)

class ScienceExperimentIn(BaseModel):
    topic: str = Field(min_length=1, max_length=400)
    age_group: str = Field(default="", max_length=200)
    style: str = "kitchen"
    count: int = Field(default=5, ge=1, le=10)

class ArtChallengeIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    medium: str = Field(default="", max_length=200)
    style: str = "daily"
    count: int = Field(default=5, ge=1, le=10)

class DanceRoutineIn(BaseModel):
    dance: str = Field(min_length=1, max_length=400)
    music: str = Field(default="", max_length=200)
    style: str = "fun"
    count: int = Field(default=5, ge=1, le=10)

class CraftProjectIn(BaseModel):
    project: str = Field(min_length=1, max_length=400)
    materials: str = Field(default="", max_length=200)
    style: str = "easy"
    count: int = Field(default=5, ge=1, le=10)

class SuperheroIn(BaseModel):
    hero: str = Field(min_length=1, max_length=400)
    city: str = Field(default="", max_length=200)
    style: str = "classic"
    count: int = Field(default=5, ge=1, le=10)

class MocktailIn(BaseModel):
    flavor: str = Field(min_length=1, max_length=400)
    occasion: str = Field(default="", max_length=200)
    style: str = "fruity"
    count: int = Field(default=5, ge=1, le=10)

class FortuneCookieIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "lucky"
    count: int = Field(default=5, ge=1, le=10)

class CampingGuideIn(BaseModel):
    place: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "family"
    count: int = Field(default=5, ge=1, le=10)

class ComplimentIn(BaseModel):
    person: str = Field(min_length=1, max_length=400)
    occasion: str = Field(default="", max_length=200)
    style: str = "heartfelt"
    count: int = Field(default=5, ge=1, le=10)

class PicnicPlanIn(BaseModel):
    spot: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "classic"
    count: int = Field(default=5, ge=1, le=10)

class StargazingIn(BaseModel):
    place: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "beginner"
    count: int = Field(default=5, ge=1, le=10)

class PhotoChallengeIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    camera: str = Field(default="", max_length=200)
    style: str = "fun"
    count: int = Field(default=5, ge=1, le=10)

class KindnessChallengeIn(BaseModel):
    group: str = Field(min_length=1, max_length=400)
    occasion: str = Field(default="", max_length=200)
    style: str = "gentle"
    count: int = Field(default=5, ge=1, le=10)

class KaraokeNightIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "family"
    count: int = Field(default=5, ge=1, le=10)

class PuppetShowIn(BaseModel):
    story: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "funny"
    count: int = Field(default=5, ge=1, le=10)

class PartyPlanIn(BaseModel):
    occasion: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "fun"
    count: int = Field(default=5, ge=1, le=10)

class CampfireStoryIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "cozy"
    count: int = Field(default=5, ge=1, le=10)

class TreasureMapIn(BaseModel):
    place: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "backyard"
    count: int = Field(default=5, ge=1, le=10)

class RobotDesignIn(BaseModel):
    job: str = Field(min_length=1, max_length=400)
    trait: str = Field(default="", max_length=200)
    style: str = "friendly"
    count: int = Field(default=5, ge=1, le=10)

class GameNightIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "family"
    count: int = Field(default=5, ge=1, le=10)

class LullabyIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    audience: str = Field(default="", max_length=200)
    style: str = "gentle"
    count: int = Field(default=5, ge=1, le=10)

class TalentShowIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "fun"
    count: int = Field(default=5, ge=1, le=10)

class SleepoverPlanIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "cozy"
    count: int = Field(default=5, ge=1, le=10)

class SnowDayPlanIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "cozy"
    count: int = Field(default=5, ge=1, le=10)

class TreehouseDesignIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    trait: str = Field(default="", max_length=200)
    style: str = "cozy"
    count: int = Field(default=5, ge=1, le=10)

class SecretHandshakeIn(BaseModel):
    club: str = Field(min_length=1, max_length=400)
    vibe: str = Field(default="", max_length=200)
    style: str = "silly"
    count: int = Field(default=5, ge=1, le=10)

class ParadePlanIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "festive"
    count: int = Field(default=5, ge=1, le=10)

class BeachDayPlanIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "sunny"
    count: int = Field(default=5, ge=1, le=10)

class BlanketFortIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    trait: str = Field(default="", max_length=200)
    style: str = "cozy"
    count: int = Field(default=5, ge=1, le=10)

class LemonadeStandIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "cheerful"
    count: int = Field(default=5, ge=1, le=10)

class KiteDesignIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    trait: str = Field(default="", max_length=200)
    style: str = "colorful"
    count: int = Field(default=5, ge=1, le=10)

class RainDayPlanIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    group: str = Field(default="", max_length=200)
    style: str = "cozy"
    count: int = Field(default=5, ge=1, le=10)

class ClubRulesIn(BaseModel):
    club: str = Field(min_length=1, max_length=400)
    vibe: str = Field(default="", max_length=200)
    style: str = "kind"
    count: int = Field(default=5, ge=1, le=10)

class SnowGlobeIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    trait: str = Field(default="", max_length=200)
    style: str = "cozy"
    count: int = Field(default=5, ge=1, le=10)

class PaperAirplaneIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    trait: str = Field(default="", max_length=200)
    style: str = "speedy"
    count: int = Field(default=5, ge=1, le=10)

class FortuneTellerIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    vibe: str = Field(default="", max_length=200)
    style: str = "silly"
    count: int = Field(default=5, ge=1, le=10)

class MagicPotionIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    trait: str = Field(default="", max_length=200)
    style: str = "bubbly"
    count: int = Field(default=5, ge=1, le=10)

class DragonEggIn(BaseModel):
    theme: str = Field(min_length=1, max_length=400)
    trait: str = Field(default="", max_length=200)
    style: str = "scaly"
    count: int = Field(default=5, ge=1, le=10)

class SecretCodeIn(BaseModel):
    club: str = Field(min_length=1, max_length=400)
    vibe: str = Field(default="", max_length=200)
    style: str = "silly"
    count: int = Field(default=5, ge=1, le=10)


def _created(db: Session, user: m.User, row: m.AiCreation) -> dict:
    return {"creation": mk.creation_out(row), "usage": mk.usage_state(db, user)}


# ------------------------------------------------------------------ catalog
@router.get("/catalog")
def get_catalog(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return mk.catalog(db, user)


# -------------------------------------------------------------- image makers
@router.post("/logo/generate", status_code=status.HTTP_201_CREATED)
def generate_logo(payload: ImageGenerateIn, user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    row = mk.generate_image(db, user, kind="logo", prompt=payload.prompt,
                            style=payload.style, title=payload.title)
    return _created(db, user, row)


@router.post("/sticker/generate", status_code=status.HTTP_201_CREATED)
def generate_sticker(payload: ImageGenerateIn, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    row = mk.generate_image(db, user, kind="sticker", prompt=payload.prompt,
                            style=payload.style, title=payload.title)
    return _created(db, user, row)


@router.post("/profile_pic/generate", status_code=status.HTTP_201_CREATED)
def generate_profile_pic(payload: ImageGenerateIn, user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    row = mk.generate_image(db, user, kind="profile_pic", prompt=payload.prompt,
                            style=payload.style, title=payload.title)
    return _created(db, user, row)


@router.post("/meme/generate", status_code=status.HTTP_201_CREATED)
def generate_meme(payload: MemeGenerateIn, user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    row = mk.generate_meme(
        db, user, prompt=payload.prompt, style=payload.style,
        top_text=payload.top_text, bottom_text=payload.bottom_text,
        ai_caption=payload.ai_caption,
    )
    return _created(db, user, row)


@router.post("/thumbnail/generate", status_code=status.HTTP_201_CREATED)
def generate_thumbnail(payload: ThumbnailGenerateIn, user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    row = mk.generate_thumbnail(
        db, user, prompt=payload.prompt, style=payload.style,
        title_text=payload.title_text,
    )
    return _created(db, user, row)


@router.post("/book_cover/generate", status_code=status.HTTP_201_CREATED)
def generate_book_cover(payload: BookCoverGenerateIn, user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    row = mk.generate_book_cover(
        db, user, prompt=payload.prompt, style=payload.style,
        title_text=payload.title_text, author=payload.author,
    )
    return _created(db, user, row)


@router.post("/coloring_page/generate", status_code=status.HTTP_201_CREATED)
def generate_coloring_page(payload: ImageGenerateIn, user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    row = mk.generate_coloring_page(db, user, prompt=payload.prompt, style=payload.style)
    return _created(db, user, row)


@router.post("/flyer/generate", status_code=status.HTTP_201_CREATED)
def generate_flyer(payload: FlyerGenerateIn, user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    row = mk.generate_flyer(
        db, user, prompt=payload.prompt, style=payload.style,
        headline=payload.headline, details=payload.details,
    )
    return _created(db, user, row)


@router.post("/business_card/generate", status_code=status.HTTP_201_CREATED)
def generate_business_card(payload: BusinessCardGenerateIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    row = mk.generate_business_card(
        db, user, prompt=payload.prompt, style=payload.style,
        name=payload.name, role_line=payload.role_line, contact=payload.contact,
    )
    return _created(db, user, row)


@router.post("/greeting_card/generate", status_code=status.HTTP_201_CREATED)
def generate_greeting_card(payload: GreetingCardGenerateIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    row = mk.generate_greeting_card(
        db, user, prompt=payload.prompt, style=payload.style,
        message=payload.message, from_line=payload.from_line,
    )
    return _created(db, user, row)


@router.post("/tattoo_design/generate", status_code=status.HTTP_201_CREATED)
def generate_tattoo_design(payload: ImageGenerateIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    row = mk.generate_tattoo_design(db, user, prompt=payload.prompt, style=payload.style)
    return _created(db, user, row)


@router.post("/interior_design/generate", status_code=status.HTTP_201_CREATED)
def generate_interior_design(payload: ImageGenerateIn,
                             user: m.User = Depends(get_current_user),
                             db: Session = Depends(get_db)):
    row = mk.generate_interior_design(db, user, prompt=payload.prompt, style=payload.style)
    return _created(db, user, row)


@router.post("/pet_portrait/generate", status_code=status.HTTP_201_CREATED)
def generate_pet_portrait(payload: ImageGenerateIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    row = mk.generate_pet_portrait(db, user, prompt=payload.prompt, style=payload.style)
    return _created(db, user, row)

@router.post("/icon_pack/generate", status_code=status.HTTP_201_CREATED)
def generate_icon_pack(payload: ImageGenerateIn,
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    row = mk.generate_icon_pack(db, user, prompt=payload.prompt, style=payload.style)
    return _created(db, user, row)


@router.post("/launcher_theme/generate", status_code=status.HTTP_201_CREATED)
def generate_launcher_theme(payload: ImageGenerateIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #24: exportable phone home-screen theme pack (ZIP download)."""
    row = mk.generate_launcher_theme(db, user, prompt=payload.prompt, style=payload.style)
    return _created(db, user, row)


@router.post("/outfit/generate", status_code=status.HTTP_201_CREATED)
def generate_outfit(payload: ImageGenerateIn,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    """Maker #25 (build 11): portrait outfit design."""
    row = mk.generate_outfit(db, user, prompt=payload.prompt, style=payload.style)
    return _created(db, user, row)


@router.post("/brand_kit/generate", status_code=status.HTTP_201_CREATED)
def generate_brand_kit(payload: BrandKitGenerateIn,
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    """Maker #27 (build 11): logo -> exportable brand kit (ZIP download).

    Fresh art via ``prompt`` (image cap) or from an own logo/sticker
    via ``source_creation_id`` (no new generation)."""
    row = mk.generate_brand_kit(
        db, user, prompt=payload.prompt, style=payload.style,
        brand_name=payload.brand_name, tagline=payload.tagline,
        source_creation_id=payload.source_creation_id,
    )
    return _created(db, user, row)


# -------------------------------------------------------------- audio maker
@router.post("/ringtone/generate", status_code=status.HTTP_201_CREATED)
def generate_ringtone(payload: RingtoneGenerateIn, user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    row = mk.generate_ringtone(db, user, phrase=payload.phrase, title=payload.title)
    return _created(db, user, row)


# --------------------------------------------------------------- text makers
@router.post("/caption/generate", status_code=status.HTTP_201_CREATED)
def generate_caption(payload: CaptionGenerateIn, user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    row = mk.generate_caption(db, user, topic=payload.topic, platform=payload.platform,
                              tone=payload.tone, count=payload.count)
    return _created(db, user, row)


@router.post("/story_idea/generate", status_code=status.HTTP_201_CREATED)
def generate_story_ideas(payload: StoryIdeaGenerateIn, user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    row = mk.generate_story_ideas(db, user, genre=payload.genre, spark=payload.spark,
                                  count=payload.count)
    return _created(db, user, row)


@router.post("/story_idea/{creation_id}/start-story", status_code=status.HTTP_201_CREATED)
def start_story(creation_id: str, payload: StartStoryIn,
                user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    creation = mk.own_creation(db, user, creation_id)
    return mk.start_story_from_idea(db, user, creation, idea_index=payload.idea_index)


@router.post("/name_gen/generate", status_code=status.HTTP_201_CREATED)
def generate_names(payload: NameGenIn, user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    row = mk.generate_names(db, user, category=payload.category,
                            vibe=payload.vibe, count=payload.count)
    return _created(db, user, row)


@router.post("/prompt_enhance/generate", status_code=status.HTTP_201_CREATED)
def generate_prompt_enhance(payload: PromptEnhanceIn, user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    row = mk.generate_prompt_enhance(db, user, prompt=payload.prompt, target=payload.target)
    return _created(db, user, row)


@router.post("/poem/generate", status_code=status.HTTP_201_CREATED)
def generate_poem(payload: PoemGenerateIn, user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    row = mk.generate_poem(db, user, topic=payload.topic, form=payload.form,
                           mood=payload.mood)
    return _created(db, user, row)


@router.post("/recipe/generate", status_code=status.HTTP_201_CREATED)
def generate_recipe(payload: RecipeGenerateIn, user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    row = mk.generate_recipe(db, user, ingredients=payload.ingredients,
                             cuisine=payload.cuisine, diet=payload.diet,
                             servings=payload.servings)
    return _created(db, user, row)


@router.post("/workout_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_workout_plan(payload: WorkoutPlanGenerateIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    row = mk.generate_workout_plan(
        db, user, goal=payload.goal, level=payload.level,
        days_per_week=payload.days_per_week, equipment=payload.equipment,
        focus=payload.focus,
    )
    return _created(db, user, row)


@router.post("/resume/generate", status_code=status.HTTP_201_CREATED)
def generate_resume(payload: ResumeGenerateIn, user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    row = mk.generate_resume(db, user, role=payload.role,
                             experience=payload.experience, style=payload.style)
    return _created(db, user, row)


@router.post("/translate/generate", status_code=status.HTTP_201_CREATED)
def generate_translation(payload: TranslateGenerateIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #26 (build 11): translation + pronunciation + notes."""
    row = mk.generate_translation(
        db, user, text=payload.text,
        target_language=payload.target_language, tone=payload.tone,
        source_language=payload.source_language,
    )
    return _created(db, user, row)


@router.post("/daily_idea/generate", status_code=status.HTTP_201_CREATED)
def generate_daily_idea(payload: DailyIdeaIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #28 (build 11): one Daily AI Idea per user per day.

    Every tier including free. ``cached`` is true when today's idea
    already existed and was returned instead of generating anew."""
    row, cached = mk.daily_idea(db, user, focus=payload.focus)
    return {**_created(db, user, row), "cached": cached}


@router.post("/dream_journal/generate", status_code=status.HTTP_201_CREATED)
def generate_dream_journal(payload: DreamJournalIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    """Maker #29 (build 12): dream interpretation for journaling."""
    row = mk.generate_dream_journal(
        db, user, dream=payload.dream, lens=payload.lens, mood=payload.mood)
    return _created(db, user, row)


@router.post("/presentation/generate", status_code=status.HTTP_201_CREATED)
def generate_presentation(payload: PresentationIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #30 (build 12): slide deck outline + speaker notes."""
    row = mk.generate_presentation(
        db, user, topic=payload.topic, audience=payload.audience,
        slides=payload.slides, notes=payload.notes)
    return _created(db, user, row)


@router.post("/social_calendar/generate", status_code=status.HTTP_201_CREATED)
def generate_social_calendar(payload: SocialCalendarIn,
                             user: m.User = Depends(get_current_user),
                             db: Session = Depends(get_db)):
    """Maker #31 (build 12): draft content calendar — never publishes."""
    row = mk.generate_social_calendar(
        db, user, topic=payload.topic, platform=payload.platform,
        goal=payload.goal, days=payload.days)
    return _created(db, user, row)


@router.post("/comic_page/generate", status_code=status.HTTP_201_CREATED)
def generate_comic_page(payload: ImageGenerateIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #32 (build 12): story scene -> 4-panel comic page."""
    row = mk.generate_comic_page(db, user, prompt=payload.prompt, style=payload.style)
    return _created(db, user, row)


@router.post("/meal_planner/generate", status_code=status.HTTP_201_CREATED)
def generate_meal_planner(payload: MealPlannerIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #33 (build 13): meal plan + grocery list."""
    row = mk.generate_meal_planner(
        db, user, preferences=payload.preferences, days=payload.days,
        diet=payload.diet, people=payload.people)
    return _created(db, user, row)


@router.post("/travel_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_travel_plan(payload: TravelPlanIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #34 (build 13): travel itinerary ideas — nothing booked."""
    row = mk.generate_travel_plan(
        db, user, destination=payload.destination, days=payload.days,
        pace=payload.pace, interests=payload.interests)
    return _created(db, user, row)


@router.post("/gift_ideas/generate", status_code=status.HTTP_201_CREATED)
def generate_gift_ideas(payload: GiftIdeasIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #35 (build 13): gift ideas — nothing bought or ordered."""
    row = mk.generate_gift_ideas(
        db, user, recipient=payload.recipient, occasion=payload.occasion,
        budget=payload.budget)
    return _created(db, user, row)


@router.post("/bedtime_story/generate", status_code=status.HTTP_201_CREATED)
def generate_bedtime_story(payload: BedtimeStoryIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    """Maker #36 (build 13): read-aloud bedtime story text."""
    row = mk.generate_bedtime_story(
        db, user, hero=payload.hero, age_group=payload.age_group,
        mood=payload.mood, length=payload.length)
    return _created(db, user, row)


@router.post("/affirmation/generate", status_code=status.HTTP_201_CREATED)
def generate_affirmation(payload: AffirmationIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #37 (build 14): affirmations + daily practice."""
    row = mk.generate_affirmation(
        db, user, focus=payload.focus, theme=payload.theme,
        count=payload.count)
    return _created(db, user, row)


@router.post("/joke/generate", status_code=status.HTTP_201_CREATED)
def generate_joke(payload: JokeIn,
                  user: m.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    """Maker #38 (build 14): clean, family-friendly jokes."""
    row = mk.generate_joke(
        db, user, topic=payload.topic, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/cosmic_reading/generate", status_code=status.HTTP_201_CREATED)
def generate_cosmic_reading(payload: CosmicReadingIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #39 (build 14): cosmic reading — entertainment only."""
    row = mk.generate_cosmic_reading(
        db, user, sign=payload.sign, focus=payload.focus,
        timeframe=payload.timeframe, question=payload.question)
    return _created(db, user, row)


@router.post("/movie_poster/generate", status_code=status.HTTP_201_CREATED)
def generate_movie_poster(payload: MoviePosterIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #40 (build 14): portrait poster, title/tagline baked in."""
    row = mk.generate_movie_poster(
        db, user, prompt=payload.prompt, style=payload.style,
        title_text=payload.title_text, tagline=payload.tagline)
    return _created(db, user, row)


@router.post("/album_cover/generate", status_code=status.HTTP_201_CREATED)
def generate_album_cover(payload: AlbumCoverIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #41 (build 14): square album art, artist/title baked in."""
    row = mk.generate_album_cover(
        db, user, prompt=payload.prompt, style=payload.style,
        title_text=payload.title_text, artist=payload.artist)
    return _created(db, user, row)


@router.post("/quiz_trivia/generate", status_code=status.HTTP_201_CREATED)
def generate_quiz_trivia(payload: QuizTriviaIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #42 (build 15): game-night trivia + answer key."""
    row = mk.generate_quiz_trivia(
        db, user, topic=payload.topic, difficulty=payload.difficulty,
        format=payload.format, count=payload.count)
    return _created(db, user, row)


@router.post("/riddle/generate", status_code=status.HTTP_201_CREATED)
def generate_riddle(payload: RiddleIn,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    """Maker #43 (build 15): riddles, answers at the end."""
    row = mk.generate_riddle(
        db, user, topic=payload.topic, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/speech_writer/generate", status_code=status.HTTP_201_CREATED)
def generate_speech(payload: SpeechIn,
                    user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    """Maker #44 (build 15): speech + toast draft."""
    row = mk.generate_speech(
        db, user, subject=payload.subject, occasion=payload.occasion,
        tone=payload.tone, length=payload.length, details=payload.details)
    return _created(db, user, row)


@router.post("/product_description/generate", status_code=status.HTTP_201_CREATED)
def generate_product_description(payload: ProductDescriptionIn,
                                 user: m.User = Depends(get_current_user),
                                 db: Session = Depends(get_db)):
    """Maker #45 (build 15): draft listing copy — never published."""
    row = mk.generate_product_description(
        db, user, product=payload.product, platform=payload.platform,
        tone=payload.tone, audience=payload.audience,
        features=payload.features)
    return _created(db, user, row)


@router.post("/voice_lines/generate", status_code=status.HTTP_201_CREATED)
def generate_voice_lines(payload: VoiceLinesIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #46 (build 15): character lines spoken into an MP3."""
    row = mk.generate_voice_lines(
        db, user, character=payload.character, mood=payload.mood,
        count=payload.count)
    return _created(db, user, row)


@router.post("/cover_letter/generate", status_code=status.HTTP_201_CREATED)
def generate_cover_letter(payload: CoverLetterIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #47 (build 16): draft cover letter — never submitted."""
    row = mk.generate_cover_letter(
        db, user, job=payload.job, experience=payload.experience,
        tone=payload.tone, length=payload.length)
    return _created(db, user, row)


@router.post("/email_writer/generate", status_code=status.HTTP_201_CREATED)
def generate_email_writer(payload: EmailWriterIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #48 (build 16): draft email — never sent by the maker."""
    row = mk.generate_email_writer(
        db, user, purpose=payload.purpose, recipient=payload.recipient,
        tone=payload.tone, length=payload.length)
    return _created(db, user, row)


@router.post("/story_blurb/generate", status_code=status.HTTP_201_CREATED)
def generate_story_blurb(payload: StoryBlurbIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #49 (build 16): story title options + blurb + tagline."""
    row = mk.generate_story_blurb(
        db, user, summary=payload.summary, genre=payload.genre,
        style=payload.style, count=payload.count)
    return _created(db, user, row)


@router.post("/workout_playlist/generate", status_code=status.HTTP_201_CREATED)
def generate_workout_playlist(payload: WorkoutPlaylistIn,
                              user: m.User = Depends(get_current_user),
                              db: Session = Depends(get_db)):
    """Maker #50 (build 16): workout playlist ideas — nothing played."""
    row = mk.generate_workout_playlist(
        db, user, workout=payload.workout, genre=payload.genre,
        energy=payload.energy, count=payload.count)
    return _created(db, user, row)


@router.post("/trading_card/generate", status_code=status.HTTP_201_CREATED)
def generate_trading_card(payload: TradingCardIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #51 (build 16): trading card, name/power baked in."""
    row = mk.generate_trading_card(
        db, user, prompt=payload.prompt, style=payload.style,
        card_name=payload.card_name, power_line=payload.power_line,
        rarity=payload.rarity)
    return _created(db, user, row)


@router.post("/thank_you_note/generate", status_code=status.HTTP_201_CREATED)
def generate_thank_you_note(payload: ThankYouNoteIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #52 (build 17): draft thank-you note — never sent."""
    row = mk.generate_thank_you_note(
        db, user, thanks=payload.thanks, recipient=payload.recipient,
        tone=payload.tone, length=payload.length)
    return _created(db, user, row)


@router.post("/invitation/generate", status_code=status.HTTP_201_CREATED)
def generate_invitation(payload: InvitationIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #53 (build 17): invitation wording — draft only."""
    row = mk.generate_invitation(
        db, user, event=payload.event, details=payload.details,
        occasion=payload.occasion, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/social_bio/generate", status_code=status.HTTP_201_CREATED)
def generate_social_bio(payload: SocialBioIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #54 (build 17): social bio options — nothing posted."""
    row = mk.generate_social_bio(
        db, user, about=payload.about, platform=payload.platform,
        tone=payload.tone, count=payload.count)
    return _created(db, user, row)


@router.post("/username_gen/generate", status_code=status.HTTP_201_CREATED)
def generate_username_gen(payload: UsernameGenIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #55 (build 17): username ideas — availability unchecked."""
    row = mk.generate_username_gen(
        db, user, vibe=payload.vibe, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/chapter_outline/generate", status_code=status.HTTP_201_CREATED)
def generate_chapter_outline(payload: ChapterOutlineIn,
                             user: m.User = Depends(get_current_user),
                             db: Session = Depends(get_db)):
    """Maker #56 (build 17): chapter-by-chapter story outline."""
    row = mk.generate_chapter_outline(
        db, user, premise=payload.premise, genre=payload.genre,
        style=payload.style, count=payload.count)
    return _created(db, user, row)


@router.post("/dialogue_scene/generate", status_code=status.HTTP_201_CREATED)
def generate_dialogue_scene(payload: DialogueSceneIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #57 (build 17): character dialogue scene."""
    row = mk.generate_dialogue_scene(
        db, user, scene=payload.scene, genre=payload.genre,
        mood=payload.mood, length=payload.length)
    return _created(db, user, row)

@router.post("/apology_letter/generate", status_code=status.HTTP_201_CREATED)
def generate_apology_letter(payload: ApologyLetterIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #58 (build 18): draft apology letter — never sent."""
    row = mk.generate_apology_letter(
        db, user, situation=payload.situation,
        recipient=payload.recipient, tone=payload.tone,
        length=payload.length)
    return _created(db, user, row)


@router.post("/congrats_message/generate", status_code=status.HTTP_201_CREATED)
def generate_congrats_message(payload: CongratsMessageIn,
                              user: m.User = Depends(get_current_user),
                              db: Session = Depends(get_db)):
    """Maker #59 (build 18): congratulations options — draft only."""
    row = mk.generate_congrats_message(
        db, user, achievement=payload.achievement,
        recipient=payload.recipient, occasion=payload.occasion,
        tone=payload.tone, count=payload.count)
    return _created(db, user, row)


@router.post("/welcome_message/generate", status_code=status.HTTP_201_CREATED)
def generate_welcome_message(payload: WelcomeMessageIn,
                             user: m.User = Depends(get_current_user),
                             db: Session = Depends(get_db)):
    """Maker #60 (build 18): welcome message options — draft only."""
    row = mk.generate_welcome_message(
        db, user, welcome=payload.welcome, audience=payload.audience,
        tone=payload.tone, count=payload.count)
    return _created(db, user, row)


@router.post("/event_description/generate", status_code=status.HTTP_201_CREATED)
def generate_event_description(payload: EventDescriptionIn,
                               user: m.User = Depends(get_current_user),
                               db: Session = Depends(get_db)):
    """Maker #61 (build 18): event description — draft only."""
    row = mk.generate_event_description(
        db, user, event=payload.event, details=payload.details,
        style=payload.style, length=payload.length)
    return _created(db, user, row)


@router.post("/character_backstory/generate", status_code=status.HTTP_201_CREATED)
def generate_character_backstory(payload: CharacterBackstoryIn,
                                 user: m.User = Depends(get_current_user),
                                 db: Session = Depends(get_db)):
    """Maker #62 (build 18): character backstory with story hook."""
    row = mk.generate_character_backstory(
        db, user, character=payload.character, genre=payload.genre,
        style=payload.style, length=payload.length)
    return _created(db, user, row)


@router.post("/world_lore/generate", status_code=status.HTTP_201_CREATED)
def generate_world_lore(payload: WorldLoreIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #63 (build 18): world lore entry with story hooks."""
    row = mk.generate_world_lore(
        db, user, world=payload.world, genre=payload.genre,
        entry_type=payload.entry_type, style=payload.style)
    return _created(db, user, row)


@router.post("/farewell_message/generate", status_code=status.HTTP_201_CREATED)
def generate_farewell_message(payload: FarewellMessageIn,
                              user: m.User = Depends(get_current_user),
                              db: Session = Depends(get_db)):
    """Maker #64 (build 19): draft farewell message — never sent."""
    row = mk.generate_farewell_message(
        db, user, farewell=payload.farewell,
        recipient=payload.recipient, tone=payload.tone,
        length=payload.length)
    return _created(db, user, row)


@router.post("/get_well_message/generate", status_code=status.HTTP_201_CREATED)
def generate_get_well_message(payload: GetWellMessageIn,
                              user: m.User = Depends(get_current_user),
                              db: Session = Depends(get_db)):
    """Maker #65 (build 19): get-well message options — draft only."""
    row = mk.generate_get_well_message(
        db, user, situation=payload.situation,
        recipient=payload.recipient, tone=payload.tone,
        count=payload.count)
    return _created(db, user, row)


@router.post("/holiday_greeting/generate", status_code=status.HTTP_201_CREATED)
def generate_holiday_greeting(payload: HolidayGreetingIn,
                              user: m.User = Depends(get_current_user),
                              db: Session = Depends(get_db)):
    """Maker #66 (build 19): holiday greeting options — draft only."""
    row = mk.generate_holiday_greeting(
        db, user, context=payload.context,
        recipient=payload.recipient, holiday=payload.holiday,
        tone=payload.tone, count=payload.count)
    return _created(db, user, row)


@router.post("/new_year_transition/generate", status_code=status.HTTP_201_CREATED)
def generate_new_year_transition(payload: NewYearTransitionIn,
                                 user: m.User = Depends(get_current_user),
                                 db: Session = Depends(get_db)):
    """New Year makers (live Dec 21, 2026, same tier as Christmas)."""
    import base64 as _b64
    photo = None
    if payload.photo_base64:
        try:
            photo = _b64.b64decode(payload.photo_base64.split(",", 1)[-1], validate=True)
        except Exception:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="photo_base64 is not valid base64")
    row = mk.generate_new_year_transition(
        db, user, option=payload.option, output=payload.output,
        recipient=payload.recipient, message=payload.message,
        photo_bytes=photo, likeness_consent=payload.likeness_consent)
    return _created(db, user, row)


@router.post("/review_helper/generate", status_code=status.HTTP_201_CREATED)
def generate_review_helper(payload: ReviewHelperIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    """Maker #67 (build 19): draft review from own experience."""
    row = mk.generate_review_helper(
        db, user, subject=payload.subject,
        experience=payload.experience, stars=payload.stars,
        tone=payload.tone, length=payload.length)
    return _created(db, user, row)


@router.post("/faq_generator/generate", status_code=status.HTTP_201_CREATED)
def generate_faq_generator(payload: FaqGeneratorIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    """Maker #68 (build 19): FAQ question-and-answer draft."""
    row = mk.generate_faq_generator(
        db, user, topic=payload.topic, details=payload.details,
        style=payload.style, count=payload.count)
    return _created(db, user, row)


@router.post("/mission_statement/generate", status_code=status.HTTP_201_CREATED)
def generate_mission_statement(payload: MissionStatementIn,
                               user: m.User = Depends(get_current_user),
                               db: Session = Depends(get_db)):
    """Maker #69 (build 19): mission statement options — draft only."""
    row = mk.generate_mission_statement(
        db, user, project=payload.project, values=payload.values,
        style=payload.style, count=payload.count)
    return _created(db, user, row)



@router.post("/slogan_tagline/generate", status_code=status.HTTP_201_CREATED)
def generate_slogan_tagline(payload: SloganTaglineIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #70 (build 20): slogan options — draft only."""
    row = mk.generate_slogan_tagline(
        db, user, project=payload.project,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/birthday_message/generate", status_code=status.HTTP_201_CREATED)
def generate_birthday_message(payload: BirthdayMessageIn,
                              user: m.User = Depends(get_current_user),
                              db: Session = Depends(get_db)):
    """Maker #71 (build 20): birthday message options — draft only."""
    row = mk.generate_birthday_message(
        db, user, context=payload.context,
        recipient=payload.recipient, tone=payload.tone,
        count=payload.count)
    return _created(db, user, row)


@router.post("/study_flashcards/generate", status_code=status.HTTP_201_CREATED)
def generate_study_flashcards(payload: StudyFlashcardsIn,
                              user: m.User = Depends(get_current_user),
                              db: Session = Depends(get_db)):
    """Maker #72 (build 20): study flashcards — study aid only."""
    row = mk.generate_study_flashcards(
        db, user, topic=payload.topic, notes=payload.notes,
        level=payload.level, count=payload.count)
    return _created(db, user, row)


@router.post("/packing_list/generate", status_code=status.HTTP_201_CREATED)
def generate_packing_list(payload: PackingListIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #73 (build 20): packing checklist — draft only."""
    row = mk.generate_packing_list(
        db, user, trip=payload.trip, details=payload.details,
        style=payload.style, days=payload.days)
    return _created(db, user, row)


@router.post("/habit_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_habit_plan(payload: HabitPlanIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #74 (build 20): habit starter plan — not medical advice."""
    row = mk.generate_habit_plan(
        db, user, habit=payload.habit, routine=payload.routine,
        pace=payload.pace, duration=payload.duration)
    return _created(db, user, row)


@router.post("/newsletter_draft/generate", status_code=status.HTTP_201_CREATED)
def generate_newsletter_draft(payload: NewsletterDraftIn,
                              user: m.User = Depends(get_current_user),
                              db: Session = Depends(get_db)):
    """Maker #75 (build 20): newsletter draft — never sent."""
    row = mk.generate_newsletter_draft(
        db, user, topic=payload.topic, updates=payload.updates,
        tone=payload.tone, length=payload.length)
    return _created(db, user, row)


@router.post("/interview_prep/generate", status_code=status.HTTP_201_CREATED)
def generate_interview_prep(payload: InterviewPrepIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #76 (build 21): interview practice questions."""
    row = mk.generate_interview_prep(
        db, user, role=payload.role,
        background=payload.background, level=payload.level,
        count=payload.count)
    return _created(db, user, row)


@router.post("/pros_cons/generate", status_code=status.HTTP_201_CREATED)
def generate_pros_cons(payload: ProsConsIn,
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    """Maker #77 (build 21): pros and cons — thinking aid."""
    row = mk.generate_pros_cons(
        db, user, decision=payload.decision,
        context=payload.context, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/movie_picker/generate", status_code=status.HTTP_201_CREATED)
def generate_movie_picker(payload: MoviePickerIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #78 (build 21): movie night picks — suggestions."""
    row = mk.generate_movie_picker(
        db, user, mood=payload.mood,
        favorites=payload.favorites, vibe=payload.vibe,
        count=payload.count)
    return _created(db, user, row)


@router.post("/meeting_agenda/generate", status_code=status.HTTP_201_CREATED)
def generate_meeting_agenda(payload: MeetingAgendaIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #79 (build 21): agenda draft — never sent."""
    row = mk.generate_meeting_agenda(
        db, user, meeting=payload.meeting,
        goals=payload.goals, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/elevator_pitch/generate", status_code=status.HTTP_201_CREATED)
def generate_elevator_pitch(payload: ElevatorPitchIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #80 (build 21): pitch options — draft only."""
    row = mk.generate_elevator_pitch(
        db, user, project=payload.project,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/icebreaker/generate", status_code=status.HTTP_201_CREATED)
def generate_icebreaker(payload: IcebreakerIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #81 (build 21): icebreaker questions — draft."""
    row = mk.generate_icebreaker(
        db, user, group=payload.group,
        setting=payload.setting, tone=payload.tone,
        count=payload.count)
    return _created(db, user, row)


@router.post("/book_picker/generate", status_code=status.HTTP_201_CREATED)
def generate_book_picker(payload: BookPickerIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #82 (build 22): book picks — suggestions."""
    row = mk.generate_book_picker(
        db, user, mood=payload.mood,
        favorites=payload.favorites, vibe=payload.vibe,
        count=payload.count)
    return _created(db, user, row)


@router.post("/study_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_study_plan(payload: StudyPlanIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #83 (build 22): study plan — study aid."""
    row = mk.generate_study_plan(
        db, user, topic=payload.topic,
        materials=payload.materials, pace=payload.pace,
        count=payload.count)
    return _created(db, user, row)


@router.post("/date_ideas/generate", status_code=status.HTTP_201_CREATED)
def generate_date_ideas(payload: DateIdeasIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #84 (build 22): date ideas — suggestions."""
    row = mk.generate_date_ideas(
        db, user, occasion=payload.occasion,
        details=payload.details, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/scavenger_hunt/generate", status_code=status.HTTP_201_CREATED)
def generate_scavenger_hunt(payload: ScavengerHuntIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #85 (build 22): scavenger hunt — draft."""
    row = mk.generate_scavenger_hunt(
        db, user, setting=payload.setting,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/magic_spell/generate", status_code=status.HTTP_201_CREATED)
def generate_magic_spell(payload: MagicSpellIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #86 (build 22): fictional spells — draft."""
    row = mk.generate_magic_spell(
        db, user, character=payload.character,
        effect=payload.effect, school=payload.school,
        count=payload.count)
    return _created(db, user, row)


@router.post("/ad_copy/generate", status_code=status.HTTP_201_CREATED)
def generate_ad_copy(payload: AdCopyIn,
                     user: m.User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    """Maker #87 (build 22): ad copy options — draft only."""
    row = mk.generate_ad_copy(
        db, user, product=payload.product,
        audience=payload.audience, tone=payload.tone,
        count=payload.count)
    return _created(db, user, row)

@router.post("/magic_item/generate", status_code=status.HTTP_201_CREATED)
def generate_magic_item(payload: MagicItemIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #88 (build 23): fictional magic items — draft."""
    row = mk.generate_magic_item(
        db, user, character=payload.character,
        power=payload.power, rarity=payload.rarity,
        count=payload.count)
    return _created(db, user, row)


@router.post("/video_script/generate", status_code=status.HTTP_201_CREATED)
def generate_video_script(payload: VideoScriptIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #89 (build 23): video script — draft only."""
    row = mk.generate_video_script(
        db, user, topic=payload.topic,
        audience=payload.audience, format=payload.format,
        count=payload.count)
    return _created(db, user, row)


@router.post("/podcast_outline/generate", status_code=status.HTTP_201_CREATED)
def generate_podcast_outline(payload: PodcastOutlineIn,
                             user: m.User = Depends(get_current_user),
                             db: Session = Depends(get_db)):
    """Maker #90 (build 23): podcast outline — draft only."""
    row = mk.generate_podcast_outline(
        db, user, topic=payload.topic,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/journal_prompts/generate", status_code=status.HTTP_201_CREATED)
def generate_journal_prompts(payload: JournalPromptsIn,
                             user: m.User = Depends(get_current_user),
                             db: Session = Depends(get_db)):
    """Maker #91 (build 23): journal prompts — not therapy."""
    row = mk.generate_journal_prompts(
        db, user, theme=payload.theme,
        focus=payload.focus, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/lesson_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_lesson_plan(payload: LessonPlanIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #92 (build 23): lesson plan — teaching aid."""
    row = mk.generate_lesson_plan(
        db, user, subject=payload.subject,
        learners=payload.learners, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/quest_maker/generate", status_code=status.HTTP_201_CREATED)
def generate_quest_maker(payload: QuestMakerIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #93 (build 23): fictional quests — draft."""
    row = mk.generate_quest_maker(
        db, user, hero=payload.hero,
        world=payload.world, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/press_release/generate", status_code=status.HTTP_201_CREATED)
def generate_press_release(payload: PressReleaseIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    """Maker #94 (build 24): press release — draft only."""
    row = mk.generate_press_release(
        db, user, announcement=payload.announcement,
        audience=payload.audience, tone=payload.tone,
        count=payload.count)
    return _created(db, user, row)


@router.post("/debate_prep/generate", status_code=status.HTTP_201_CREATED)
def generate_debate_prep(payload: DebatePrepIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #95 (build 24): debate prep — practice aid."""
    row = mk.generate_debate_prep(
        db, user, topic=payload.topic,
        position=payload.position, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/wedding_vows/generate", status_code=status.HTTP_201_CREATED)
def generate_wedding_vows(payload: WeddingVowsIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #96 (build 24): wedding vows — draft only."""
    row = mk.generate_wedding_vows(
        db, user, couple=payload.couple,
        story=payload.story, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/garden_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_garden_plan(payload: GardenPlanIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #97 (build 24): garden plan — ideas only."""
    row = mk.generate_garden_plan(
        db, user, space=payload.space,
        climate=payload.climate, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/comic_script/generate", status_code=status.HTTP_201_CREATED)
def generate_comic_script(payload: ComicScriptIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #98 (build 24): comic script — fictional draft."""
    row = mk.generate_comic_script(
        db, user, story=payload.story,
        world=payload.world, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/vocabulary_builder/generate", status_code=status.HTTP_201_CREATED)
def generate_vocabulary_builder(payload: VocabularyBuilderIn,
                                user: m.User = Depends(get_current_user),
                                db: Session = Depends(get_db)):
    """Maker #99 (build 24): vocabulary words — study aid."""
    row = mk.generate_vocabulary_builder(
        db, user, subject=payload.subject,
        focus=payload.focus, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/grant_proposal/generate", status_code=status.HTTP_201_CREATED)
def generate_grant_proposal(payload: GrantProposalIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #100 (build 25): grant proposal — draft only."""
    row = mk.generate_grant_proposal(
        db, user, project=payload.project,
        funder=payload.funder, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/book_club/generate", status_code=status.HTTP_201_CREATED)
def generate_book_club(payload: BookClubIn,
                       user: m.User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    """Maker #101 (build 25): book club questions — draft."""
    row = mk.generate_book_club(
        db, user, book=payload.book,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/pet_care_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_pet_care_plan(payload: PetCarePlanIn,
                           user: m.User = Depends(get_current_user),
                           db: Session = Depends(get_db)):
    """Maker #102 (build 25): pet care plan — not vet advice."""
    row = mk.generate_pet_care_plan(
        db, user, pet=payload.pet,
        needs=payload.needs, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/puzzle_maker/generate", status_code=status.HTTP_201_CREATED)
def generate_puzzle_maker(payload: PuzzleMakerIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #103 (build 25): puzzles with answers — draft."""
    row = mk.generate_puzzle_maker(
        db, user, theme=payload.theme,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/tongue_twister/generate", status_code=status.HTTP_201_CREATED)
def generate_tongue_twister(payload: TongueTwisterIn,
                            user: m.User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Maker #104 (build 25): tongue twisters — practice."""
    row = mk.generate_tongue_twister(
        db, user, theme=payload.theme,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/time_capsule/generate", status_code=status.HTTP_201_CREATED)
def generate_time_capsule(payload: TimeCapsuleIn,
                          user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    """Maker #105 (build 25): time capsule list — draft."""
    row = mk.generate_time_capsule(
        db, user, occasion=payload.occasion,
        memories=payload.memories, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/bucket_list/generate", status_code=status.HTTP_201_CREATED)
def generate_bucket_list(payload: BucketListIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #106 (build 26): bucket list — draft."""
    row = mk.generate_bucket_list(
        db, user, dream=payload.dream,
        timeframe=payload.timeframe, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/meditation/generate", status_code=status.HTTP_201_CREATED)
def generate_meditation(payload: MeditationIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #107 (build 26): guided meditation — relaxation."""
    row = mk.generate_meditation(
        db, user, focus=payload.focus,
        setting=payload.setting, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/magic_trick/generate", status_code=status.HTTP_201_CREATED)
def generate_magic_trick(payload: MagicTrickIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #108 (build 26): magic tricks — safe props."""
    row = mk.generate_magic_trick(
        db, user, theme=payload.theme,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/board_game/generate", status_code=status.HTTP_201_CREATED)
def generate_board_game(payload: BoardGameIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #109 (build 26): board game — draft rules."""
    row = mk.generate_board_game(
        db, user, theme=payload.theme,
        players=payload.players, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/hashtag_gen/generate", status_code=status.HTTP_201_CREATED)
def generate_hashtag_gen(payload: HashtagGenIn,
                         user: m.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Maker #110 (build 26): hashtags — draft."""
    row = mk.generate_hashtag_gen(
        db, user, topic=payload.topic,
        platform=payload.platform, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/fundraiser/generate", status_code=status.HTTP_201_CREATED)
def generate_fundraiser(payload: FundraiserIn,
                        user: m.User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    """Maker #111 (build 26): fundraiser — draft."""
    row = mk.generate_fundraiser(
        db, user, cause=payload.cause,
        goal=payload.goal, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/business_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_business_plan(payload: BusinessPlanIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #112 (build 27): business plan — draft."""
    row = mk.generate_business_plan(
        db, user, idea=payload.idea,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/coding_challenge/generate", status_code=status.HTTP_201_CREATED)
def generate_coding_challenge(payload: CodingChallengeIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #113 (build 27): coding challenge — draft."""
    row = mk.generate_coding_challenge(
        db, user, topic=payload.topic,
        level=payload.level, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/phrasebook/generate", status_code=status.HTTP_201_CREATED)
def generate_phrasebook(payload: PhrasebookIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #114 (build 27): phrasebook — draft."""
    row = mk.generate_phrasebook(
        db, user, language=payload.language,
        situation=payload.situation, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/science_experiment/generate", status_code=status.HTTP_201_CREATED)
def generate_science_experiment(payload: ScienceExperimentIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #115 (build 27): science experiment — draft."""
    row = mk.generate_science_experiment(
        db, user, topic=payload.topic,
        age_group=payload.age_group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/art_challenge/generate", status_code=status.HTTP_201_CREATED)
def generate_art_challenge(payload: ArtChallengeIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #116 (build 27): art challenge — draft."""
    row = mk.generate_art_challenge(
        db, user, theme=payload.theme,
        medium=payload.medium, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/dance_routine/generate", status_code=status.HTTP_201_CREATED)
def generate_dance_routine(payload: DanceRoutineIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #117 (build 27): dance routine — draft."""
    row = mk.generate_dance_routine(
        db, user, dance=payload.dance,
        music=payload.music, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/craft_project/generate", status_code=status.HTTP_201_CREATED)
def generate_craft_project(payload: CraftProjectIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #118 (build 28): craft project — draft."""
    row = mk.generate_craft_project(
        db, user, project=payload.project,
        materials=payload.materials, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/superhero/generate", status_code=status.HTTP_201_CREATED)
def generate_superhero(payload: SuperheroIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #119 (build 28): superhero — original draft."""
    row = mk.generate_superhero(
        db, user, hero=payload.hero,
        city=payload.city, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/mocktail/generate", status_code=status.HTTP_201_CREATED)
def generate_mocktail(payload: MocktailIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #120 (build 28): mocktail — alcohol-free draft."""
    row = mk.generate_mocktail(
        db, user, flavor=payload.flavor,
        occasion=payload.occasion, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/fortune_cookie/generate", status_code=status.HTTP_201_CREATED)
def generate_fortune_cookie(payload: FortuneCookieIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #121 (build 28): fortune cookie — for fun."""
    row = mk.generate_fortune_cookie(
        db, user, theme=payload.theme,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/camping_guide/generate", status_code=status.HTTP_201_CREATED)
def generate_camping_guide(payload: CampingGuideIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #122 (build 28): camping guide — draft."""
    row = mk.generate_camping_guide(
        db, user, place=payload.place,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/compliment/generate", status_code=status.HTTP_201_CREATED)
def generate_compliment(payload: ComplimentIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #123 (build 28): compliment — draft wording."""
    row = mk.generate_compliment(
        db, user, person=payload.person,
        occasion=payload.occasion, style=payload.style,
        count=payload.count)
    return _created(db, user, row)





@router.post("/picnic_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_picnic_plan(payload: PicnicPlanIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #124 (build 29): picnic plan — draft."""
    row = mk.generate_picnic_plan(
        db, user, spot=payload.spot,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/stargazing/generate", status_code=status.HTTP_201_CREATED)
def generate_stargazing(payload: StargazingIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #125 (build 29): stargazing — draft."""
    row = mk.generate_stargazing(
        db, user, place=payload.place,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/photo_challenge/generate", status_code=status.HTTP_201_CREATED)
def generate_photo_challenge(payload: PhotoChallengeIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #126 (build 29): photo challenge — draft."""
    row = mk.generate_photo_challenge(
        db, user, theme=payload.theme,
        camera=payload.camera, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/kindness_challenge/generate", status_code=status.HTTP_201_CREATED)
def generate_kindness_challenge(payload: KindnessChallengeIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #127 (build 29): kindness challenge — draft."""
    row = mk.generate_kindness_challenge(
        db, user, group=payload.group,
        occasion=payload.occasion, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/karaoke_night/generate", status_code=status.HTTP_201_CREATED)
def generate_karaoke_night(payload: KaraokeNightIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #128 (build 29): karaoke night — draft."""
    row = mk.generate_karaoke_night(
        db, user, theme=payload.theme,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/puppet_show/generate", status_code=status.HTTP_201_CREATED)
def generate_puppet_show(payload: PuppetShowIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #129 (build 29): puppet show — draft."""
    row = mk.generate_puppet_show(
        db, user, story=payload.story,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/party_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_party_plan(payload: PartyPlanIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #130 (build 30): party plan — draft."""
    row = mk.generate_party_plan(
        db, user, occasion=payload.occasion,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/campfire_story/generate", status_code=status.HTTP_201_CREATED)
def generate_campfire_story(payload: CampfireStoryIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #131 (build 30): campfire story — draft."""
    row = mk.generate_campfire_story(
        db, user, theme=payload.theme,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/treasure_map/generate", status_code=status.HTTP_201_CREATED)
def generate_treasure_map(payload: TreasureMapIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #132 (build 30): treasure map — draft."""
    row = mk.generate_treasure_map(
        db, user, place=payload.place,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/robot_design/generate", status_code=status.HTTP_201_CREATED)
def generate_robot_design(payload: RobotDesignIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #133 (build 30): robot design — draft."""
    row = mk.generate_robot_design(
        db, user, job=payload.job,
        trait=payload.trait, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/game_night/generate", status_code=status.HTTP_201_CREATED)
def generate_game_night(payload: GameNightIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #134 (build 30): game night — draft."""
    row = mk.generate_game_night(
        db, user, theme=payload.theme,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/lullaby/generate", status_code=status.HTTP_201_CREATED)
def generate_lullaby(payload: LullabyIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #135 (build 30): lullaby — draft."""
    row = mk.generate_lullaby(
        db, user, theme=payload.theme,
        audience=payload.audience, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


@router.post("/talent_show/generate", status_code=status.HTTP_201_CREATED)
def generate_talent_show(payload: TalentShowIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #136 (build 31): talent show — draft."""
    row = mk.generate_talent_show(
        db, user, theme=payload.theme,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/sleepover_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_sleepover_plan(payload: SleepoverPlanIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #137 (build 31): sleepover plan — draft."""
    row = mk.generate_sleepover_plan(
        db, user, theme=payload.theme,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/snow_day_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_snow_day_plan(payload: SnowDayPlanIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #138 (build 31): snow day plan — draft."""
    row = mk.generate_snow_day_plan(
        db, user, theme=payload.theme,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/treehouse_design/generate", status_code=status.HTTP_201_CREATED)
def generate_treehouse_design(payload: TreehouseDesignIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #139 (build 31): treehouse design — draft."""
    row = mk.generate_treehouse_design(
        db, user, theme=payload.theme,
        trait=payload.trait, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/secret_handshake/generate", status_code=status.HTTP_201_CREATED)
def generate_secret_handshake(payload: SecretHandshakeIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #140 (build 31): secret handshake — draft."""
    row = mk.generate_secret_handshake(
        db, user, club=payload.club,
        vibe=payload.vibe, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/parade_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_parade_plan(payload: ParadePlanIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #141 (build 31): parade plan — draft."""
    row = mk.generate_parade_plan(
        db, user, theme=payload.theme,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/beach_day_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_beach_day_plan(payload: BeachDayPlanIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #142 (build 32): beach day plan — draft."""
    row = mk.generate_beach_day_plan(
        db, user, theme=payload.theme,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/blanket_fort/generate", status_code=status.HTTP_201_CREATED)
def generate_blanket_fort(payload: BlanketFortIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #143 (build 32): blanket fort — draft."""
    row = mk.generate_blanket_fort(
        db, user, theme=payload.theme,
        trait=payload.trait, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/lemonade_stand/generate", status_code=status.HTTP_201_CREATED)
def generate_lemonade_stand(payload: LemonadeStandIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #144 (build 32): lemonade stand — draft."""
    row = mk.generate_lemonade_stand(
        db, user, theme=payload.theme,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/kite_design/generate", status_code=status.HTTP_201_CREATED)
def generate_kite_design(payload: KiteDesignIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #145 (build 32): kite design — draft."""
    row = mk.generate_kite_design(
        db, user, theme=payload.theme,
        trait=payload.trait, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/rain_day_plan/generate", status_code=status.HTTP_201_CREATED)
def generate_rain_day_plan(payload: RainDayPlanIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #146 (build 32): rain day plan — draft."""
    row = mk.generate_rain_day_plan(
        db, user, theme=payload.theme,
        group=payload.group, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/club_rules/generate", status_code=status.HTTP_201_CREATED)
def generate_club_rules(payload: ClubRulesIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #147 (build 32): club rules — draft."""
    row = mk.generate_club_rules(
        db, user, club=payload.club,
        vibe=payload.vibe, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/snow_globe/generate", status_code=status.HTTP_201_CREATED)
def generate_snow_globe(payload: SnowGlobeIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #148 (build 33): snow globe — draft."""
    row = mk.generate_snow_globe(
        db, user, theme=payload.theme,
        trait=payload.trait, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/paper_airplane/generate", status_code=status.HTTP_201_CREATED)
def generate_paper_airplane(payload: PaperAirplaneIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #149 (build 33): paper airplane — draft."""
    row = mk.generate_paper_airplane(
        db, user, theme=payload.theme,
        trait=payload.trait, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/fortune_teller/generate", status_code=status.HTTP_201_CREATED)
def generate_fortune_teller(payload: FortuneTellerIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #150 (build 33): fortune teller — draft."""
    row = mk.generate_fortune_teller(
        db, user, theme=payload.theme,
        vibe=payload.vibe, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/magic_potion/generate", status_code=status.HTTP_201_CREATED)
def generate_magic_potion(payload: MagicPotionIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #151 (build 33): magic potion — draft."""
    row = mk.generate_magic_potion(
        db, user, theme=payload.theme,
        trait=payload.trait, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/dragon_egg/generate", status_code=status.HTTP_201_CREATED)
def generate_dragon_egg(payload: DragonEggIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #152 (build 33): dragon egg — draft."""
    row = mk.generate_dragon_egg(
        db, user, theme=payload.theme,
        trait=payload.trait, style=payload.style,
        count=payload.count)
    return _created(db, user, row)

@router.post("/secret_code/generate", status_code=status.HTTP_201_CREATED)
def generate_secret_code(payload: SecretCodeIn,
                 user: m.User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Maker #153 (build 33): secret code — draft."""
    row = mk.generate_secret_code(
        db, user, club=payload.club,
        vibe=payload.vibe, style=payload.style,
        count=payload.count)
    return _created(db, user, row)


# ------------------------------------------------------------ profile picture
@router.get("/profile-picture")
def get_profile_picture(user: m.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return mk.profile_picture_state(db, user)


@router.post("/profile-picture/{creation_id}/apply")
def apply_profile_picture(creation_id: str, user: m.User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    creation = mk.own_creation(db, user, creation_id)
    return mk.apply_profile_picture(db, user, creation)


# ------------------------------------------------------------------- gallery
@router.get("/creations")
def list_creations(
    kind: str | None = Query(default=None),
    limit: int = Query(default=60, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    user: m.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(m.AiCreation).filter(m.AiCreation.user_id == user.id)
    if kind is not None:
        if kind not in m.MAKER_KINDS:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"kind must be one of {list(m.MAKER_KINDS)}",
            )
        query = query.filter(m.AiCreation.kind == kind)
    total = query.count()
    rows = (
        query.order_by(m.AiCreation.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return {
        "items": [mk.creation_out(r) for r in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
        "usage": mk.usage_state(db, user),
    }


@router.get("/creations/{creation_id}/image")
def creation_image(creation_id: str, user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    row = mk.own_creation(db, user, creation_id)
    if not row.image_bytes:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creation has no image")
    return Response(
        content=row.image_bytes,
        media_type=row.content_type or "image/jpeg",
        headers={"Cache-Control": "private, max-age=86400"},
    )


@router.get("/creations/{creation_id}/audio")
def creation_audio(creation_id: str, user: m.User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    row = mk.own_creation(db, user, creation_id)
    if not row.image_bytes or row.kind not in m.MAKER_AUDIO_KINDS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creation has no audio")
    return Response(
        content=row.image_bytes,
        media_type=row.content_type or "audio/mpeg",
        headers={"Cache-Control": "private, max-age=86400"},
    )


@router.get("/creations/{creation_id}/download")
def creation_download(creation_id: str, user: m.User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    row = mk.own_creation(db, user, creation_id)
    if not row.image_bytes and row.text_content and row.kind in mk.TEXT_DOWNLOAD_KINDS:
        # Build 12: presentation / social calendar / dream journal
        # download as a plain-text file with title + body.
        filename = f"magic-of-ai-{row.kind.replace('_', '-')}-{str(row.id)[:8]}.txt"
        body = f"{row.title or row.kind}\n{'=' * 40}\n\n{row.text_content}\n"
        return Response(
            content=body.encode("utf-8"),
            media_type="text/plain; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Cache-Control": "private, no-store",
            },
        )
    if not row.image_bytes:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creation has no file to download")
    if row.kind in ("launcher_theme", "brand_kit"):
        # The download is the whole exportable pack, not just the art.
        filename = f"magic-of-ai-{row.kind.replace('_', '-')}-{str(row.id)[:8]}.zip"
        return Response(
            content=(mk.build_launcher_pack_zip(row)
                     if row.kind == "launcher_theme"
                     else mk.build_brand_kit_zip(row)),
            media_type="application/zip",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Cache-Control": "private, no-store",
            },
        )
    if row.content_type and "audio" in row.content_type:
        ext = "mp3"
    elif row.content_type and "gif" in row.content_type:
        ext = "gif"
    elif row.content_type and "png" in row.content_type:
        ext = "png"
    else:
        ext = "jpg"
    filename = f"magic-of-ai-{row.kind.replace('_', '-')}-{str(row.id)[:8]}.{ext}"
    return Response(
        content=row.image_bytes,
        media_type=row.content_type or "image/jpeg",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "private, no-store",
        },
    )


@router.delete("/creations/{creation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_creation(creation_id: str, user: m.User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    row = mk.own_creation(db, user, creation_id)
    db.delete(row)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
