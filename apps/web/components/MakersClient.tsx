"use client";

/* ============================================================
   AI Makers (Dec 11, 2026 — continue-builds 5 + 6 + 7 + 8) — logo,
   sticker, profile picture, meme, caption + hashtag, story
   idea, thumbnail, book cover, ringtone, name generator,
   prompt enhancer, coloring page, flyer, business card, poem,
   recipe, greeting card, tattoo design, interior design, pet
   portrait, workout plan, and resume makers in the Galaxy
   theme. Generation is
   real only (Pollinations free tier for images, real text
   model for text makers, real ElevenLabs voice for ringtones
   — via the backend); errors are shown verbatim — nothing is
   faked. Starter gets every maker with core styles + daily
   caps; Creator adds all styles + higher caps; owner
   everything free.
   ============================================================ */

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Card from "@/components/Card";
import {
  applyProfilePicture,
  creationAudioUrl,
  creationDownloadUrl,
  creationImageUrl,
  deleteCreation,
  fetchCreations,
  fetchMakerCatalog,
  fetchProfilePicture,
  generateBookCover,
  generateBrandKit,
  generateDailyIdea,
  generateDreamJournal,
  generatePresentation,
  generateSocialCalendar,
  generateComicPage,
  generateMealPlanner,
  generateTravelPlan,
  generateGiftIdeas,
  generateBedtimeStory,
  generateAffirmation,
  generateJoke,
  generateCosmicReading,
  generateMoviePoster,
  generateAlbumCover,
  generateQuizTrivia,
  generateRiddle,
  generateSpeech,
  generateProductDescription,
  generateVoiceLines,
  generateCoverLetter,
  generateEmailWriter,
  generateStoryBlurb,
  generateWorkoutPlaylist,
  generateTradingCard,
  generateThankYouNote,
  generateInvitation,
  generateSocialBio,
  generateUsernameGen,
  generateChapterOutline,
  generateDialogueScene,
  generateApologyLetter,
  generateCongratsMessage,
  generateWelcomeMessage,
  generateEventDescription,
  generateCharacterBackstory,
  generateWorldLore,
  generateFarewellMessage,
  generateGetWellMessage,
  generateHolidayGreeting,
  generateNewYearTransition,
  generateReviewHelper,
  generateFaqGenerator,
  generateMissionStatement,
  generateSloganTagline,
  generateBirthdayMessage,
  generateStudyFlashcards,
  generatePackingList,
  generateHabitPlan,
  generateNewsletterDraft,
  generateInterviewPrep,
  generateProsCons,
  generateMoviePicker,
  generateMeetingAgenda,
  generateElevatorPitch,
  generateIcebreaker,
  generateBookPicker,
  generateStudyPlan,
  generateDateIdeas,
  generateScavengerHunt,
  generateMagicSpell,
  generateAdCopy,
  generateMagicItem,
  generateVideoScript,
  generatePodcastOutline,
  generateJournalPrompts,
  generateLessonPlan,
  generateQuestMaker,
  generatePressRelease,
  generateDebatePrep,
  generateWeddingVows,
  generateGardenPlan,
  generateComicScript,
  generateVocabularyBuilder,
  generateGrantProposal,
  generateBookClub,
  generatePetCarePlan,
  generatePuzzleMaker,
  generateTongueTwister,
  generateTimeCapsule,
  generateBucketList,
  generateMeditation,
  generateMagicTrick,
  generateBoardGame,
  generateHashtagGen,
  generateFundraiser,
  generateBusinessPlan,
  generateCodingChallenge,
  generatePhrasebook,
  generateScienceExperiment,
  generateArtChallenge,
  generateDanceRoutine,
  generateCraftProject,
  generateSuperhero,
  generateMocktail,
  generateFortuneCookie,
  generateCampingGuide,
  generateCompliment,
  generatePicnicPlan,
  generateStargazing,
  generatePhotoChallenge,
  generateKindnessChallenge,
  generateKaraokeNight,
  generatePuppetShow,
  generatePartyPlan,
  generateCampfireStory,
  generateTreasureMap,
  generateRobotDesign,
  generateGameNight,
  generateLullaby,
  generateTalentShow,
  generateSleepoverPlan,
  generateSnowDayPlan,
  generateTreehouseDesign,
  generateSecretHandshake,
  generateParadePlan,
  generateBeachDayPlan,
  generateBlanketFort,
  generateLemonadeStand,
  generateKiteDesign,
  generateRainDayPlan,
  generateClubRules,
  generateSnowGlobe,
  generatePaperAirplane,
  generateFortuneTeller,
  generateMagicPotion,
  generateDragonEgg,
  generateSecretCode,
  generateBusinessCard,
  generateCaption,
  generateColoringPage,
  generateFlyer,
  generateGreetingCard,
  generateInteriorDesign,
  generateMakerImage,
  generateMeme,
  generateNames,
  generateIconPack,
  generateLauncherTheme,
  generateOutfit,
  generatePetPortrait,
  generatePoem,
  generatePromptEnhance,
  generateRecipe,
  generateResume,
  generateRingtone,
  generateStoryIdeas,
  generateTattooDesign,
  generateThumbnail,
  generateTranslation,
  generateWorkoutPlan,
  startStoryFromIdea,
  type GeneratedName,
  type MakerCatalog,
  type MakerCreation,
  type MakerKind,
  type StoryIdea,
} from "@/lib/makers";

const TAB_ICONS: Record<MakerKind, string> = {
  logo: "✦",
  sticker: "🏷️",
  profile_pic: "🪐",
  meme: "😂",
  caption: "#️⃣",
  story_idea: "💡",
  thumbnail: "▶️",
  book_cover: "📖",
  ringtone: "🔔",
  name_gen: "🔤",
  prompt_enhance: "🪄",
  coloring_page: "🖍️",
  flyer: "🎉",
  business_card: "💼",
  poem: "🪶",
  recipe: "🍳",
  greeting_card: "💌",
  tattoo_design: "🐉",
  interior_design: "🛋️",
  pet_portrait: "🐾",
  workout_plan: "🏋️",
  resume: "📄",
  icon_pack: "📱",
  launcher_theme: "🏠",
  outfit: "👗",
  translate: "🌐",
  brand_kit: "🎨",
  daily_idea: "🌅",
  dream_journal: "🌙",
  presentation: "📊",
  social_calendar: "🗓️",
  comic_page: "💥",
  meal_planner: "🍽️",
  travel_plan: "🧳",
  gift_ideas: "🎁",
  bedtime_story: "🛏️",
  affirmation: "🌟",
  joke: "🤣",
  cosmic_reading: "🔮",
  movie_poster: "🎬",
  album_cover: "💿",
  quiz_trivia: "❓",
  riddle: "🧩",
  speech_writer: "🎤",
  product_description: "🛍️",
  voice_lines: "🎙️",
  cover_letter: "✉️",
  email_writer: "📧",
  story_blurb: "📚",
  workout_playlist: "🎧",
  trading_card: "🃏",
  thank_you_note: "🙏",
  invitation: "💌",
  social_bio: "✨",
  username_gen: "@",
  chapter_outline: "🗂️",
  dialogue_scene: "💬",
  apology_letter: "🕊️",
  congrats_message: "🎊",
  welcome_message: "👋",
  event_description: "🎟️",
  character_backstory: "📜",
  world_lore: "🗺️",
  farewell_message: "🌅",
  get_well_message: "💐",
  holiday_greeting: "🎄",
  new_year_transition: "🎆",
  review_helper: "⭐",
  faq_generator: "🙋",
  mission_statement: "🧭",
  slogan_tagline: "📣",
  birthday_message: "🎂",
  study_flashcards: "🃏",
  packing_list: "🎒",
  habit_plan: "🌱",
  newsletter_draft: "📰",
  interview_prep: "🎯",
  pros_cons: "⚖️",
  movie_picker: "🍿",
  meeting_agenda: "📋",
  elevator_pitch: "🚀",
  icebreaker: "🧊",
  book_picker: "📕",
  study_plan: "📝",
  date_ideas: "💘",
  scavenger_hunt: "🔎",
  magic_spell: "🌌",
  ad_copy: "📢",
  magic_item: "🗡️",
  video_script: "🎥",
  podcast_outline: "🎙️",
  journal_prompts: "📓",
  lesson_plan: "🍎",
  quest_maker: "⚔️",
  press_release: "🗞️",
  debate_prep: "🎙️",
  wedding_vows: "💍",
  garden_plan: "🌻",
  comic_script: "💬",
  vocabulary_builder: "🔡",
  grant_proposal: "🤝",
  book_club: "📚",
  pet_care_plan: "🐾",
  puzzle_maker: "🧩",
  tongue_twister: "👅",
  time_capsule: "⏳",
  bucket_list: "🪣",
  meditation: "🧘",
  magic_trick: "🪄",
  board_game: "🎲",
  hashtag_gen: "#️⃣",
  fundraiser: "💛",
  business_plan: "📈",
  coding_challenge: "💻",
  phrasebook: "🗣️",
  science_experiment: "🔬",
  art_challenge: "🖌️",
  dance_routine: "💃",
  craft_project: "✂️",
  superhero: "🦸",
  mocktail: "🍹",
  fortune_cookie: "🥠",
  camping_guide: "🏕️",
  compliment: "💐",
  picnic_plan: "🧺",
  stargazing: "🔭",
  photo_challenge: "📸",
  kindness_challenge: "🌻",
  karaoke_night: "🎤",
  puppet_show: "🎭",
  party_plan: "🎉",
  campfire_story: "🔥",
  treasure_map: "🗺️",
  robot_design: "🤖",
  game_night: "🃏",
  lullaby: "🌙",
  talent_show: "🌟",
  sleepover_plan: "🛌",
  snow_day_plan: "⛄",
  treehouse_design: "🌳",
  secret_handshake: "🤝",
  parade_plan: "🎺",
  beach_day_plan: "🏖️",
  blanket_fort: "⛺",
  lemonade_stand: "🍋",
  kite_design: "🪁",
  rain_day_plan: "🌧️",
  club_rules: "📜",
  snow_globe: "❄️",
  paper_airplane: "✈️",
  fortune_teller: "🔮",
  magic_potion: "🧪",
  dragon_egg: "🥚",
  secret_code: "🗝️",
};

const PROMPT_HINTS: Record<string, string> = {
  logo: "e.g. a wizard holding a glowing orb, brand name Magic of AI Multiverse",
  sticker: "e.g. a cute cat astronaut waving",
  profile_pic: "e.g. a galaxy knight with violet nebula armor",
  meme: "e.g. a wizard whose spell backfired",
  thumbnail: "e.g. a shocked wizard as a portal explodes behind him",
  book_cover: "e.g. a wise leprechaun sage under a violet galaxy sky",
  ringtone: "e.g. James, your phone is ringing — answer the magic call!",
  name_gen: "e.g. cosmic, magical, for a kids adventure brand",
  prompt_enhance: "e.g. a wizard in a galaxy",
  coloring_page: "e.g. a friendly baby dragon with stars and a castle",
  flyer: "e.g. a galaxy birthday party with balloons and a wizard cake",
  business_card: "e.g. violet nebula with a glowing wizard emblem",
  poem: "e.g. the moon over a quiet galaxy",
  recipe: "e.g. chicken, rice, garlic, lemon, spinach",
  greeting_card: "e.g. a galaxy cake with glowing candles and stars",
  tattoo_design: "e.g. a wizard dragon wrapped around a crescent moon",
  interior_design: "e.g. a cozy living room with a fireplace and big windows",
  pet_portrait: "e.g. a black and white border collie with one blue eye",
  workout_plan: "e.g. extra focus on arms and core (optional)",
  resume: "e.g. line cook",
  icon_pack: "e.g. galaxy wizard icons in violet and cyan",
  launcher_theme: "e.g. a violet galaxy with a wizard castle for my home screen",
  outfit: "e.g. a galaxy wizard robe with glowing violet trim and a starry cloak",
  translate: "e.g. thank you, my friend — see you under the stars",
  brand_kit: "e.g. a wizard holding a glowing orb, brand name Magic of AI Multiverse",
  daily_idea: "e.g. focus on my channel (optional)",
  dream_journal: "e.g. I was flying over a violet ocean toward a glowing castle, and a wizard waved at me",
  presentation: "e.g. why Magic of AI Multiverse is the future of creating",
  social_calendar: "e.g. my galaxy art channel and new AI makers",
  comic_page: "e.g. a wizard finds a glowing orb, casts a spell, and a dragon appears",
  meal_planner: "e.g. easy family dinners, chicken and pasta, not too spicy",
  travel_plan: "e.g. Orlando, Florida with kids who love space",
  gift_ideas: "e.g. my mom who loves gardening and tea",
  bedtime_story: "e.g. a little dragon who is afraid of the dark",
  affirmation: "e.g. building my app and believing in myself",
  joke: "e.g. wizards and dragons",
  cosmic_reading: "e.g. my new project (optional question)",
  movie_poster: "e.g. a wizard knight facing a galaxy dragon",
  album_cover: "e.g. a wizard under a violet nebula with a glowing orb",
  quiz_trivia: "e.g. space and the galaxy, for family game night",
  riddle: "e.g. stars, moons, and magic doors",
  speech_writer: "e.g. my brother James on his 30th birthday",
  product_description: "e.g. a handmade galaxy resin lamp with a wizard inside",
  voice_lines: "e.g. a brave galaxy wizard knight with a glowing orb staff",
  cover_letter: "e.g. line cook at a busy galaxy-themed restaurant",
  email_writer: "e.g. ask my boss for a day off next Friday",
  story_blurb: "e.g. a young wizard finds a glowing orb that can rewrite the stars",
  workout_playlist: "e.g. heavy lifting day, arms and chest",
  trading_card: "e.g. a galaxy wizard knight with a glowing orb staff",
  thank_you_note: "e.g. my neighbor who helped me move and brought dinner",
  invitation: "e.g. a galaxy birthday party for my daughter turning 10",
  social_bio: "e.g. galaxy artist and AI app builder who loves wizards",
  username_gen: "e.g. galaxy wizard, stars, magic, gaming",
  chapter_outline: "e.g. a young wizard finds a glowing orb that can rewrite the stars",
  dialogue_scene: "e.g. a wizard and a dragon arguing over who guards the orb",
  apology_letter: "e.g. I missed my best friend's recital after promising to be there",
  congrats_message: "e.g. my sister just graduated nursing school",
  welcome_message: "e.g. our galaxy art community Discord for new members",
  event_description: "e.g. a galaxy paint night with snacks and wizard music",
  character_backstory: "e.g. a retired galaxy knight who now guards a library of stars",
  world_lore: "e.g. a floating kingdom above a violet ocean, ruled by orb keepers",
  farewell_message: "e.g. leaving my job of five years to start my own studio",
  get_well_message: "e.g. my aunt is recovering from knee surgery at home",
  holiday_greeting: "e.g. my customers at my galaxy art shop, thanking them for the year",
  new_year_transition: "Your New Year message (optional)",
  review_helper: "e.g. the Starlight Bakery on Main Street",
  faq_generator: "e.g. my galaxy art commissions — how ordering works",
  mission_statement: "e.g. Magic of AI Multiverse, an app where anyone can create with AI",
  slogan_tagline: "e.g. Magic of AI Multiverse, an app where anyone can create with AI",
  birthday_message: "e.g. my sister turning 30 who loves galaxy art and cake",
  study_flashcards: "e.g. the solar system planets for a science test",
  packing_list: "e.g. a beach trip to Florida with my kids",
  habit_plan: "e.g. read for ten minutes every morning",
  newsletter_draft: "e.g. my galaxy art shop and this month's new pieces",
  interview_prep: "e.g. line cook at a busy restaurant",
  pros_cons: "e.g. moving to a bigger apartment across town",
  movie_picker: "e.g. a cozy family night with my kids, nothing scary",
  meeting_agenda: "e.g. weekly team check-in for my galaxy art shop",
  elevator_pitch: "e.g. Magic of AI Multiverse, an app where anyone can create with AI",
  icebreaker: "e.g. my new galaxy art community members meeting online",
  book_picker: "e.g. a cozy weekend read, nothing too heavy",
  study_plan: "e.g. biology exam on cells and genetics",
  date_ideas: "e.g. anniversary Friday night, we love the stars",
  scavenger_hunt: "e.g. our backyard and front porch on a sunny afternoon",
  magic_spell: "e.g. a galaxy wizard with a glowing orb staff",
  ad_copy: "e.g. Magic of AI Multiverse, an app where anyone can create with AI",
  magic_item: "e.g. a galaxy wizard with a glowing orb staff",
  video_script: "e.g. how I built my galaxy art channel",
  podcast_outline: "e.g. creating with AI as a beginner",
  journal_prompts: "e.g. gratitude and new beginnings",
  lesson_plan: "e.g. fractions with pizza slices",
  quest_maker: "e.g. a young galaxy knight with a glowing orb",
  press_release: "e.g. Magic of AI Multiverse launches six new AI makers",
  debate_prep: "e.g. should school start later in the morning",
  wedding_vows: "e.g. Alex and Jordan, together five years",
  garden_plan: "e.g. a sunny backyard bed, about 4 by 8 feet",
  comic_script: "e.g. a young wizard finds a glowing orb that talks",
  vocabulary_builder: "e.g. space and the galaxy for a science class",
  grant_proposal: "e.g. a community art program for local kids",
  book_club: "e.g. a mystery novel about a lighthouse keeper",
  pet_care_plan: "e.g. a two-year-old border collie named Nova",
  puzzle_maker: "e.g. stars, planets, and galaxy wizards",
  tongue_twister: "e.g. galaxy wizards and glowing orbs",
  time_capsule: "e.g. our family opening it in ten years",
  bucket_list: "e.g. seeing the northern lights and learning to surf",
  meditation: "e.g. quieting my mind before sleep",
  magic_trick: "e.g. coins and a glowing orb for family night",
  board_game: "e.g. galaxy wizards racing to collect star orbs",
  hashtag_gen: "e.g. my galaxy art and new AI makers",
  fundraiser: "e.g. new art supplies for our community center",
  business_plan: "e.g. a galaxy art print shop selling wizard posters",
  coding_challenge: "e.g. Python loops and lists for beginners",
  phrasebook: "e.g. Spanish for a trip to Mexico",
  science_experiment: "e.g. why things float or sink, with kitchen items",
  art_challenge: "e.g. galaxy wizards and glowing orbs",
  dance_routine: "e.g. a fun hip-hop routine for beginners",
  craft_project: "e.g. galaxy decorations from cardboard and paint",
  superhero: "e.g. a hero with starlight powers who protects the night sky",
  mocktail: "e.g. berry and mint, sweet and fizzy",
  fortune_cookie: "e.g. good luck and new beginnings for my friends",
  camping_guide: "e.g. a lakeside campground under the stars",
  compliment: "e.g. my sister who just finished nursing school",
  picnic_plan: "e.g. a shady park by the lake with my family",
  stargazing: "e.g. our backyard on a clear night with the kids",
  photo_challenge: "e.g. galaxy colors and glowing lights around town",
  kindness_challenge: "e.g. my coworkers during a busy week",
  karaoke_night: "e.g. family favorites and singalong classics",
  puppet_show: "e.g. a little dragon who guards a glowing orb",
  party_plan: "e.g. a galaxy birthday party for my daughter turning 10",
  campfire_story: "e.g. a glowing fox who guards the last ember of summer",
  treasure_map: "e.g. our backyard, porch, and garden path",
  robot_design: "e.g. a robot who waters plants and tells jokes",
  game_night: "e.g. quick card games and silly challenges for cousins",
  lullaby: "e.g. the moon watching over a little galaxy explorer",
  talent_show: "e.g. a family talent show with singing, jokes, and dance",
  sleepover_plan: "e.g. a cozy galaxy sleepover with blanket forts and cocoa",
  snow_day_plan: "e.g. a snow day at home with sledding and hot cocoa",
  treehouse_design: "e.g. a galaxy lookout treehouse with a rope ladder and telescope deck",
  secret_handshake: "e.g. the Galaxy Explorers club handshake",
  parade_plan: "e.g. a neighborhood galaxy parade with bikes and banners",
  beach_day_plan: "e.g. a sunny beach day with swimming, sandcastles, and shade breaks",
  blanket_fort: "e.g. a cozy galaxy blanket fort with a reading corner and star lights",
  lemonade_stand: "e.g. a cheerful galaxy lemonade stand with hand-painted signs",
  kite_design: "e.g. a colorful galaxy kite with a long ribbon tail",
  rain_day_plan: "e.g. a cozy rain day at home with board games and baking",
  club_rules: "e.g. the Galaxy Explorers club rules",
  snow_globe: "e.g. a cozy galaxy snow globe with a tiny wizard cottage",
  paper_airplane: "e.g. a speedy galaxy paper airplane with star wings",
  fortune_teller: "e.g. a silly galaxy fortune teller with kind wishes",
  magic_potion: "e.g. a bubbly galaxy potion that makes stars giggle",
  dragon_egg: "e.g. a shiny galaxy dragon egg with violet scales",
  secret_code: "e.g. the Galaxy Explorers secret code",
};

function isMakerKind(value: string | null): value is MakerKind {
  return value !== null && Object.prototype.hasOwnProperty.call(TAB_ICONS, value);
}

function MakersClientInner() {
  // Deep link: /makers?maker=<kind> (e.g. from Create tiles) opens
  // that maker directly. Unknown kinds fall back to the logo maker.
  const searchParams = useSearchParams();
  const requestedMaker = searchParams.get("maker");
  const initialKind: MakerKind = isMakerKind(requestedMaker) ? requestedMaker : "logo";
  const appliedMakerParam = useRef<string | null>(requestedMaker);
  const initialKindRef = useRef<MakerKind>(initialKind);
  const [catalog, setCatalog] = useState<MakerCatalog | null>(null);
  const [tab, setTab] = useState<MakerKind>(initialKind);
  const [makerSearch, setMakerSearch] = useState("");
  const [gallery, setGallery] = useState<MakerCreation[]>([]);
  const [profilePicId, setProfilePicId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [backendDown, setBackendDown] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Per-maker form state.
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<string>("");
  const [topText, setTopText] = useState("");
  const [bottomText, setBottomText] = useState("");
  const [aiCaption, setAiCaption] = useState(true);
  const [platform, setPlatform] = useState("instagram");
  const [tone, setTone] = useState("funny");
  const [genre, setGenre] = useState("fantasy");
  const [spark, setSpark] = useState("");
  const [titleText, setTitleText] = useState("");
  const [author, setAuthor] = useState("");
  const [category, setCategory] = useState("business");
  const [target, setTarget] = useState("image");
  const [details, setDetails] = useState("");
  const [cardName, setCardName] = useState("");
  const [roleLine, setRoleLine] = useState("");
  const [contact, setContact] = useState("");
  const [poemForm, setPoemForm] = useState("free_verse");
  const [poemMood, setPoemMood] = useState("heartfelt");
  const [cuisine, setCuisine] = useState("any");
  const [diet, setDiet] = useState("none");
  const [servings, setServings] = useState(4);
  const [cardMessage, setCardMessage] = useState("");
  const [fromLine, setFromLine] = useState("");
  const [workoutGoal, setWorkoutGoal] = useState("get_fit");
  const [workoutLevel, setWorkoutLevel] = useState("beginner");
  const [workoutDays, setWorkoutDays] = useState(3);
  const [workoutEquipment, setWorkoutEquipment] = useState("none");
  const [experience, setExperience] = useState("");
  const [resumeStyle, setResumeStyle] = useState("professional");
  const [translateLang, setTranslateLang] = useState("spanish");
  const [translateTone, setTranslateTone] = useState("natural");
  const [dreamLens, setDreamLens] = useState("gentle");
  const [dreamMood, setDreamMood] = useState("strange");
  const [presAudience, setPresAudience] = useState("general");
  const [presSlides, setPresSlides] = useState(6);
  const [presNotes, setPresNotes] = useState("");
  const [socialGoal, setSocialGoal] = useState("grow");
  const [socialDays, setSocialDays] = useState(7);
  const [mealDays, setMealDays] = useState(3);
  const [mealPeople, setMealPeople] = useState(2);
  const [travelDays, setTravelDays] = useState(3);
  const [travelPace, setTravelPace] = useState("balanced");
  const [travelInterests, setTravelInterests] = useState("");
  const [giftOccasion, setGiftOccasion] = useState("birthday");
  const [giftBudget, setGiftBudget] = useState("under_25");
  const [bedtimeAge, setBedtimeAge] = useState("kids");
  const [bedtimeMood, setBedtimeMood] = useState("cozy");
  const [bedtimeLength, setBedtimeLength] = useState("medium");
  const [affTheme, setAffTheme] = useState("confidence");
  const [affCount, setAffCount] = useState(7);
  const [jokeStyle, setJokeStyle] = useState("dad");
  const [jokeCount, setJokeCount] = useState(5);
  const [cosmicSign, setCosmicSign] = useState("leo");
  const [cosmicFocus, setCosmicFocus] = useState("general");
  const [cosmicTimeframe, setCosmicTimeframe] = useState("today");
  const [quizDifficulty, setQuizDifficulty] = useState("medium");
  const [quizFormat, setQuizFormat] = useState("multiple_choice");
  const [quizCount, setQuizCount] = useState(5);
  const [riddleStyle, setRiddleStyle] = useState("classic");
  const [riddleCount, setRiddleCount] = useState(5);
  const [speechOccasion, setSpeechOccasion] = useState("birthday");
  const [speechTone, setSpeechTone] = useState("heartfelt");
  const [speechLength, setSpeechLength] = useState("medium");
  const [speechDetails, setSpeechDetails] = useState("");
  const [productPlatform, setProductPlatform] = useState("general");
  const [productTone, setProductTone] = useState("friendly");
  const [productAudience, setProductAudience] = useState("");
  const [productFeatures, setProductFeatures] = useState("");
  const [voiceMood, setVoiceMood] = useState("heroic");
  const [voiceCount, setVoiceCount] = useState(5);
  const [coverExperience, setCoverExperience] = useState("");
  const [coverTone, setCoverTone] = useState("professional");
  const [coverLength, setCoverLength] = useState("medium");
  const [emailRecipient, setEmailRecipient] = useState("");
  const [emailTone, setEmailTone] = useState("professional");
  const [emailLength, setEmailLength] = useState("medium");
  const [blurbGenre, setBlurbGenre] = useState("fantasy");
  const [blurbStyle, setBlurbStyle] = useState("epic");
  const [blurbCount, setBlurbCount] = useState(5);
  const [playlistGenre, setPlaylistGenre] = useState("mixed");
  const [playlistEnergy, setPlaylistEnergy] = useState("high");
  const [playlistCount, setPlaylistCount] = useState(10);
  const [cardPower, setCardPower] = useState("");
  const [cardRarity, setCardRarity] = useState("rare");
  const [thanksRecipient, setThanksRecipient] = useState("");
  const [thanksTone, setThanksTone] = useState("heartfelt");
  const [thanksLength, setThanksLength] = useState("short");
  const [inviteDetails, setInviteDetails] = useState("");
  const [inviteOccasion, setInviteOccasion] = useState("party");
  const [inviteStyle, setInviteStyle] = useState("classic");
  const [inviteCount, setInviteCount] = useState(3);
  const [bioPlatform, setBioPlatform] = useState("instagram");
  const [bioTone, setBioTone] = useState("bold");
  const [bioCount, setBioCount] = useState(5);
  const [usernameStyle, setUsernameStyle] = useState("cool");
  const [usernameCount, setUsernameCount] = useState(10);
  const [outlineGenre, setOutlineGenre] = useState("fantasy");
  const [outlineStyle, setOutlineStyle] = useState("classic");
  const [outlineCount, setOutlineCount] = useState(8);
  const [dialogueGenre, setDialogueGenre] = useState("fantasy");
  const [dialogueMood, setDialogueMood] = useState("heartfelt");
  const [dialogueLength, setDialogueLength] = useState("medium");
  const [apologyRecipient, setApologyRecipient] = useState("");
  const [apologyTone, setApologyTone] = useState("sincere");
  const [apologyLength, setApologyLength] = useState("short");
  const [congratsRecipient, setCongratsRecipient] = useState("");
  const [congratsOccasion, setCongratsOccasion] = useState("general");
  const [congratsTone, setCongratsTone] = useState("heartfelt");
  const [congratsCount, setCongratsCount] = useState(3);
  const [welcomeAudience, setWelcomeAudience] = useState("team");
  const [welcomeTone, setWelcomeTone] = useState("warm");
  const [welcomeCount, setWelcomeCount] = useState(3);
  const [eventDetails, setEventDetails] = useState("");
  const [eventStyle, setEventStyle] = useState("exciting");
  const [eventLength, setEventLength] = useState("medium");
  const [backstoryGenre, setBackstoryGenre] = useState("fantasy");
  const [backstoryStyle, setBackstoryStyle] = useState("heroic");
  const [backstoryLength, setBackstoryLength] = useState("medium");
  const [loreGenre, setLoreGenre] = useState("fantasy");
  const [loreType, setLoreType] = useState("place");
  const [loreStyle, setLoreStyle] = useState("classic");
  const [farewellRecipient, setFarewellRecipient] = useState("");
  const [farewellTone, setFarewellTone] = useState("heartfelt");
  const [farewellLength, setFarewellLength] = useState("short");
  const [getWellRecipient, setGetWellRecipient] = useState("");
  const [getWellTone, setGetWellTone] = useState("warm");
  const [getWellCount, setGetWellCount] = useState(3);
  const [holidayRecipient, setHolidayRecipient] = useState("");
  const [holidayKind, setHolidayKind] = useState("christmas");
  const [holidayTone, setHolidayTone] = useState("warm");
  const [holidayCount, setHolidayCount] = useState(3);
  const [newYearOption, setNewYearOption] = useState("welcome_2027");
  const [newYearOutput, setNewYearOutput] = useState("card");
  const [newYearRecipient, setNewYearRecipient] = useState("");
  const [reviewExperience, setReviewExperience] = useState("");
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewTone, setReviewTone] = useState("friendly");
  const [reviewLength, setReviewLength] = useState("short");
  const [faqDetails, setFaqDetails] = useState("");
  const [faqStyle, setFaqStyle] = useState("friendly");
  const [faqCount, setFaqCount] = useState(5);
  const [missionValues, setMissionValues] = useState("");
  const [missionStyle, setMissionStyle] = useState("bold");
  const [missionCount, setMissionCount] = useState(3);
  const [sloganAudience, setSloganAudience] = useState("");
  const [sloganStyle, setSloganStyle] = useState("bold");
  const [sloganCount, setSloganCount] = useState(5);
  const [birthdayRecipient, setBirthdayRecipient] = useState("");
  const [birthdayTone, setBirthdayTone] = useState("warm");
  const [birthdayCount, setBirthdayCount] = useState(3);
  const [flashcardNotes, setFlashcardNotes] = useState("");
  const [flashcardLevel, setFlashcardLevel] = useState("beginner");
  const [flashcardCount, setFlashcardCount] = useState(5);
  const [packingDetails, setPackingDetails] = useState("");
  const [packingStyle, setPackingStyle] = useState("standard");
  const [packingDays, setPackingDays] = useState(3);
  const [habitRoutine, setHabitRoutine] = useState("");
  const [habitPace, setHabitPace] = useState("gentle");
  const [habitDuration, setHabitDuration] = useState("7_days");
  const [newsletterUpdates, setNewsletterUpdates] = useState("");
  const [newsletterTone, setNewsletterTone] = useState("friendly");
  const [newsletterLength, setNewsletterLength] = useState("short");
  const [interviewBackground, setInterviewBackground] = useState("");
  const [interviewLevel, setInterviewLevel] = useState("entry");
  const [interviewCount, setInterviewCount] = useState(5);
  const [prosConsContext, setProsConsContext] = useState("");
  const [prosConsStyle, setProsConsStyle] = useState("balanced");
  const [prosConsCount, setProsConsCount] = useState(3);
  const [movieFavorites, setMovieFavorites] = useState("");
  const [movieVibe, setMovieVibe] = useState("cozy");
  const [movieCount, setMovieCount] = useState(3);
  const [agendaGoals, setAgendaGoals] = useState("");
  const [agendaStyle, setAgendaStyle] = useState("standard");
  const [agendaCount, setAgendaCount] = useState(5);
  const [pitchAudience, setPitchAudience] = useState("");
  const [pitchStyle, setPitchStyle] = useState("bold");
  const [pitchCount, setPitchCount] = useState(3);
  const [icebreakerSetting, setIcebreakerSetting] = useState("");
  const [icebreakerTone, setIcebreakerTone] = useState("fun");
  const [icebreakerCount, setIcebreakerCount] = useState(5);
  const [bookFavorites, setBookFavorites] = useState("");
  const [bookVibe, setBookVibe] = useState("cozy");
  const [bookCount, setBookCount] = useState(3);
  const [studyMaterials, setStudyMaterials] = useState("");
  const [studyPace, setStudyPace] = useState("gentle");
  const [studyCount, setStudyCount] = useState(5);
  const [dateDetails, setDateDetails] = useState("");
  const [dateStyle, setDateStyle] = useState("cozy");
  const [dateCount, setDateCount] = useState(3);
  const [huntGroup, setHuntGroup] = useState("");
  const [huntStyle, setHuntStyle] = useState("classic");
  const [huntCount, setHuntCount] = useState(5);
  const [spellEffect, setSpellEffect] = useState("");
  const [spellSchool, setSpellSchool] = useState("fire");
  const [spellCount, setSpellCount] = useState(3);
  const [adAudience, setAdAudience] = useState("");
  const [adTone, setAdTone] = useState("bold");
  const [adCount, setAdCount] = useState(3);
  const [itemPower, setItemPower] = useState("");
  const [itemRarity, setItemRarity] = useState("rare");
  const [itemCount, setItemCount] = useState(3);
  const [videoAudience, setVideoAudience] = useState("");
  const [videoFormat, setVideoFormat] = useState("tutorial");
  const [videoCount, setVideoCount] = useState(5);
  const [podcastAudience, setPodcastAudience] = useState("");
  const [podcastStyle, setPodcastStyle] = useState("interview");
  const [podcastCount, setPodcastCount] = useState(5);
  const [journalFocus, setJournalFocus] = useState("");
  const [journalStyle, setJournalStyle] = useState("reflective");
  const [journalCount, setJournalCount] = useState(5);
  const [lessonLearners, setLessonLearners] = useState("");
  const [lessonStyle, setLessonStyle] = useState("practical");
  const [lessonCount, setLessonCount] = useState(5);
  const [questWorld, setQuestWorld] = useState("");
  const [questStyle, setQuestStyle] = useState("adventure");
  const [questCount, setQuestCount] = useState(3);
  const [pressAudience, setPressAudience] = useState("");
  const [pressTone, setPressTone] = useState("formal");
  const [pressCount, setPressCount] = useState(3);
  const [debatePosition, setDebatePosition] = useState("");
  const [debateStyle, setDebateStyle] = useState("balanced");
  const [debateCount, setDebateCount] = useState(5);
  const [vowsStory, setVowsStory] = useState("");
  const [vowsStyle, setVowsStyle] = useState("romantic");
  const [vowsCount, setVowsCount] = useState(3);
  const [gardenClimate, setGardenClimate] = useState("");
  const [gardenStyle, setGardenStyle] = useState("vegetables");
  const [gardenCount, setGardenCount] = useState(5);
  const [comicScriptWorld, setComicScriptWorld] = useState("");
  const [comicScriptStyle, setComicScriptStyle] = useState("adventure");
  const [comicScriptCount, setComicScriptCount] = useState(5);
  const [vocabFocus, setVocabFocus] = useState("");
  const [vocabStyle, setVocabStyle] = useState("everyday");
  const [vocabCount, setVocabCount] = useState(5);
  const [grantFunder, setGrantFunder] = useState("");
  const [grantStyle, setGrantStyle] = useState("community");
  const [grantCount, setGrantCount] = useState(3);
  const [bookClubGroup, setBookClubGroup] = useState("");
  const [bookClubStyle, setBookClubStyle] = useState("discussion");
  const [bookClubCount, setBookClubCount] = useState(5);
  const [petCareNeeds, setPetCareNeeds] = useState("");
  const [petCareStyle, setPetCareStyle] = useState("daily");
  const [petCareCount, setPetCareCount] = useState(5);
  const [puzzleAudience, setPuzzleAudience] = useState("");
  const [puzzleStyle, setPuzzleStyle] = useState("word");
  const [puzzleCount, setPuzzleCount] = useState(5);
  const [tongueAudience, setTongueAudience] = useState("");
  const [tongueStyle, setTongueStyle] = useState("silly");
  const [tongueCount, setTongueCount] = useState(5);
  const [capsuleMemories, setCapsuleMemories] = useState("");
  const [capsuleStyle, setCapsuleStyle] = useState("heartfelt");
  const [capsuleCount, setCapsuleCount] = useState(5);
  const [bucketTimeframe, setBucketTimeframe] = useState("");
  const [bucketStyle, setBucketStyle] = useState("adventure");
  const [bucketCount, setBucketCount] = useState(5);
  const [meditationSetting, setMeditationSetting] = useState("");
  const [meditationStyle, setMeditationStyle] = useState("calm");
  const [meditationCount, setMeditationCount] = useState(5);
  const [trickAudience, setTrickAudience] = useState("");
  const [trickStyle, setTrickStyle] = useState("closeup");
  const [trickCount, setTrickCount] = useState(5);
  const [boardPlayers, setBoardPlayers] = useState("");
  const [boardStyle, setBoardStyle] = useState("family");
  const [boardCount, setBoardCount] = useState(5);
  const [hashtagPlatform, setHashtagPlatform] = useState("");
  const [hashtagStyle, setHashtagStyle] = useState("fun");
  const [hashtagCount, setHashtagCount] = useState(5);
  const [fundraiserGoal, setFundraiserGoal] = useState("");
  const [fundraiserStyle, setFundraiserStyle] = useState("community");
  const [fundraiserCount, setFundraiserCount] = useState(5);
  const [bizPlanAudience, setBizPlanAudience] = useState("");
  const [bizPlanStyle, setBizPlanStyle] = useState("lean");
  const [bizPlanCount, setBizPlanCount] = useState(5);
  const [codingLevel, setCodingLevel] = useState("");
  const [codingStyle, setCodingStyle] = useState("puzzle");
  const [codingCount, setCodingCount] = useState(5);
  const [phrasebookSituation, setPhrasebookSituation] = useState("");
  const [phrasebookStyle, setPhrasebookStyle] = useState("friendly");
  const [phrasebookCount, setPhrasebookCount] = useState(5);
  const [scienceAge, setScienceAge] = useState("");
  const [scienceStyle, setScienceStyle] = useState("kitchen");
  const [scienceCount, setScienceCount] = useState(5);
  const [artChallengeMedium, setArtChallengeMedium] = useState("");
  const [artChallengeStyle, setArtChallengeStyle] = useState("daily");
  const [artChallengeCount, setArtChallengeCount] = useState(5);
  const [danceMusic, setDanceMusic] = useState("");
  const [danceStyle, setDanceStyle] = useState("fun");
  const [danceCount, setDanceCount] = useState(5);
  const [craftMaterials, setCraftMaterials] = useState("");
  const [craftStyle, setCraftStyle] = useState("easy");
  const [craftCount, setCraftCount] = useState(5);
  const [heroCity, setHeroCity] = useState("");
  const [heroStyle, setHeroStyle] = useState("classic");
  const [heroCount, setHeroCount] = useState(5);
  const [mocktailOccasion, setMocktailOccasion] = useState("");
  const [mocktailStyle, setMocktailStyle] = useState("fruity");
  const [mocktailCount, setMocktailCount] = useState(5);
  const [fortuneAudience, setFortuneAudience] = useState("");
  const [fortuneStyle, setFortuneStyle] = useState("lucky");
  const [fortuneCount, setFortuneCount] = useState(5);
  const [campingGroup, setCampingGroup] = useState("");
  const [campingStyle, setCampingStyle] = useState("family");
  const [campingCount, setCampingCount] = useState(5);
  const [complimentOccasion, setComplimentOccasion] = useState("");
  const [complimentStyle, setComplimentStyle] = useState("heartfelt");
  const [complimentCount, setComplimentCount] = useState(5);
  const [picnicGroup, setPicnicGroup] = useState("");
  const [picnicStyle, setPicnicStyle] = useState("classic");
  const [picnicCount, setPicnicCount] = useState(5);
  const [stargazingGroup, setStargazingGroup] = useState("");
  const [stargazingStyle, setStargazingStyle] = useState("beginner");
  const [stargazingCount, setStargazingCount] = useState(5);
  const [photoCamera, setPhotoCamera] = useState("");
  const [photoStyle, setPhotoStyle] = useState("fun");
  const [photoCount, setPhotoCount] = useState(5);
  const [kindnessOccasion, setKindnessOccasion] = useState("");
  const [kindnessStyle, setKindnessStyle] = useState("gentle");
  const [kindnessCount, setKindnessCount] = useState(5);
  const [karaokeGroup, setKaraokeGroup] = useState("");
  const [karaokeStyle, setKaraokeStyle] = useState("family");
  const [karaokeCount, setKaraokeCount] = useState(5);
  const [puppetAudience, setPuppetAudience] = useState("");
  const [puppetStyle, setPuppetStyle] = useState("funny");
  const [puppetCount, setPuppetCount] = useState(5);
  const [partyGroup, setPartyGroup] = useState("");
  const [partyStyle, setPartyStyle] = useState("fun");
  const [partyCount, setPartyCount] = useState(5);
  const [campfireAudience, setCampfireAudience] = useState("");
  const [campfireStyle, setCampfireStyle] = useState("cozy");
  const [campfireCount, setCampfireCount] = useState(5);
  const [treasureGroup, setTreasureGroup] = useState("");
  const [treasureStyle, setTreasureStyle] = useState("backyard");
  const [treasureCount, setTreasureCount] = useState(5);
  const [robotTrait, setRobotTrait] = useState("");
  const [robotStyle, setRobotStyle] = useState("friendly");
  const [robotCount, setRobotCount] = useState(5);
  const [gameNightGroup, setGameNightGroup] = useState("");
  const [gameNightStyle, setGameNightStyle] = useState("family");
  const [gameNightCount, setGameNightCount] = useState(5);
  const [lullabyAudience, setLullabyAudience] = useState("");
  const [lullabyStyle, setLullabyStyle] = useState("gentle");
  const [lullabyCount, setLullabyCount] = useState(5);
  const [talentGroup, setTalentGroup] = useState("");
  const [talentStyle, setTalentStyle] = useState("fun");
  const [talentCount, setTalentCount] = useState(5);
  const [sleepoverGroup, setSleepoverGroup] = useState("");
  const [sleepoverStyle, setSleepoverStyle] = useState("cozy");
  const [sleepoverCount, setSleepoverCount] = useState(5);
  const [snowDayGroup, setSnowDayGroup] = useState("");
  const [snowDayStyle, setSnowDayStyle] = useState("cozy");
  const [snowDayCount, setSnowDayCount] = useState(5);
  const [treehouseTrait, setTreehouseTrait] = useState("");
  const [treehouseStyle, setTreehouseStyle] = useState("cozy");
  const [treehouseCount, setTreehouseCount] = useState(5);
  const [handshakeVibe, setHandshakeVibe] = useState("");
  const [handshakeStyle, setHandshakeStyle] = useState("silly");
  const [handshakeCount, setHandshakeCount] = useState(5);
  const [paradeGroup, setParadeGroup] = useState("");
  const [paradeStyle, setParadeStyle] = useState("festive");
  const [paradeCount, setParadeCount] = useState(5);
  const [beachDayGroup, setBeachDayGroup] = useState("");
  const [beachDayStyle, setBeachDayStyle] = useState("sunny");
  const [beachDayCount, setBeachDayCount] = useState(5);
  const [blanketFortTrait, setBlanketFortTrait] = useState("");
  const [blanketFortStyle, setBlanketFortStyle] = useState("cozy");
  const [blanketFortCount, setBlanketFortCount] = useState(5);
  const [lemonadeGroup, setLemonadeGroup] = useState("");
  const [lemonadeStyle, setLemonadeStyle] = useState("cheerful");
  const [lemonadeCount, setLemonadeCount] = useState(5);
  const [kiteTrait, setKiteTrait] = useState("");
  const [kiteStyle, setKiteStyle] = useState("colorful");
  const [kiteCount, setKiteCount] = useState(5);
  const [rainDayGroup, setRainDayGroup] = useState("");
  const [rainDayStyle, setRainDayStyle] = useState("cozy");
  const [rainDayCount, setRainDayCount] = useState(5);
  const [clubRulesVibe, setClubRulesVibe] = useState("");
  const [clubRulesStyle, setClubRulesStyle] = useState("kind");
  const [clubRulesCount, setClubRulesCount] = useState(5);
  const [snowGlobeTrait, setSnowGlobeTrait] = useState("");
  const [snowGlobeStyle, setSnowGlobeStyle] = useState("cozy");
  const [snowGlobeCount, setSnowGlobeCount] = useState(5);
  const [paperAirplaneTrait, setPaperAirplaneTrait] = useState("");
  const [paperAirplaneStyle, setPaperAirplaneStyle] = useState("speedy");
  const [paperAirplaneCount, setPaperAirplaneCount] = useState(5);
  const [fortuneTellerVibe, setFortuneTellerVibe] = useState("");
  const [fortuneTellerStyle, setFortuneTellerStyle] = useState("silly");
  const [fortuneTellerCount, setFortuneTellerCount] = useState(5);
  const [magicPotionTrait, setMagicPotionTrait] = useState("");
  const [magicPotionStyle, setMagicPotionStyle] = useState("bubbly");
  const [magicPotionCount, setMagicPotionCount] = useState(5);
  const [dragonEggTrait, setDragonEggTrait] = useState("");
  const [dragonEggStyle, setDragonEggStyle] = useState("scaly");
  const [dragonEggCount, setDragonEggCount] = useState(5);
  const [secretCodeVibe, setSecretCodeVibe] = useState("");
  const [secretCodeStyle, setSecretCodeStyle] = useState("silly");
  const [secretCodeCount, setSecretCodeCount] = useState(5);
  const [brandName, setBrandName] = useState("");
  const [tagline, setTagline] = useState("");

  const loadGallery = useCallback(async (kind: MakerKind) => {
    const g = await fetchCreations(kind);
    if (g.live && g.data) setGallery(g.data.items);
  }, []);

  const load = useCallback(async () => {
    const [c, p] = await Promise.all([fetchMakerCatalog(), fetchProfilePicture()]);
    let startKind = initialKindRef.current;
    if (c.live && c.data) {
      setCatalog(c.data);
      const start = c.data.makers.find((mk) => mk.kind === initialKindRef.current) ?? c.data.makers[0];
      if (start) {
        startKind = start.kind;
        setTab(start.kind);
        if (start.default_style) setStyle(start.default_style);
      }
    } else {
      setBackendDown(true);
    }
    if (p.live && p.data?.profile_picture) setProfilePicId(p.data.profile_picture.id);
    await loadGallery(startKind);
    setLoaded(true);
  }, [loadGallery]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (requestedMaker === appliedMakerParam.current) return;
    appliedMakerParam.current = requestedMaker;
    if (isMakerKind(requestedMaker)) {
      initialKindRef.current = requestedMaker;
      if (!catalog?.makers.some((mk) => mk.kind === requestedMaker)) return;
      setTab(requestedMaker);
      setError(null);
      setNotice(null);
      const def = catalog.makers.find((mk) => mk.kind === requestedMaker);
      if (def?.default_style) setStyle(def.default_style);
      void loadGallery(requestedMaker);
    }
  }, [requestedMaker, catalog, loadGallery]);

  const maker = catalog?.makers.find((mk) => mk.kind === tab);
  const makerQuery = makerSearch.trim().toLowerCase();
  const visibleMakers = (catalog?.makers ?? []).filter((mk) => {
    if (!makerQuery) return true;
    const haystack = `${mk.label} ${mk.blurb} ${mk.kind.replace(/_/g, " ")}`.toLowerCase();
    return makerQuery.split(/\s+/).every((word) => haystack.includes(word));
  });
  const usage = catalog?.usage;
  const tier = catalog?.tier ?? "free";

  function switchTab(kind: MakerKind) {
    appliedMakerParam.current = kind;
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/makers?maker=${kind}`);
    }
    setTab(kind);
    setError(null);
    setNotice(null);
    const def = catalog?.makers.find((mk) => mk.kind === kind);
    if (def?.default_style) setStyle(def.default_style);
    void loadGallery(kind);
  }

  async function afterGenerate(creation: MakerCreation, message: string) {
    setGallery((prev) => [creation, ...prev.filter((x) => x.id !== creation.id)]);
    setNotice(message);
    const c = await fetchMakerCatalog();
    if (c.live && c.data) setCatalog(c.data);
  }

  async function generate() {
    setError(null);
    setNotice(null);
    setBusy("generate");
    try {
      if (tab === "logo" || tab === "sticker" || tab === "profile_pic") {
        if (!prompt.trim()) return setError("Describe what you want first.");
        const res = await generateMakerImage(tab, prompt.trim(), style);
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "meme") {
        if (!prompt.trim()) return setError("Describe the meme image first.");
        const res = await generateMeme({
          prompt: prompt.trim(),
          style,
          top_text: topText.trim(),
          bottom_text: bottomText.trim(),
          ai_caption: aiCaption,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Meme ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "caption") {
        if (!prompt.trim()) return setError("What is the post about?");
        const res = await generateCaption({ topic: prompt.trim(), platform, tone, count: 5 });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Captions ready — copy your favorite below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "story_idea") {
        const res = await generateStoryIdeas({ genre, spark: spark.trim(), count: 5 });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Ideas ready — start one with a tap below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "thumbnail") {
        if (!prompt.trim()) return setError("Describe the thumbnail image first.");
        const res = await generateThumbnail({
          prompt: prompt.trim(), style, title_text: titleText.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Thumbnail ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "book_cover") {
        if (!prompt.trim()) return setError("Describe the cover art first.");
        const res = await generateBookCover({
          prompt: prompt.trim(), style,
          title_text: titleText.trim(), author: author.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Book cover ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "ringtone") {
        if (!prompt.trim()) return setError("What should the voice say?");
        const res = await generateRingtone({ phrase: prompt.trim() });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Ringtone ready — press play, then download the MP3.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "name_gen") {
        const res = await generateNames({ category, vibe: prompt.trim(), count: 10 });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Names ready — copy your favorite below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "prompt_enhance") {
        if (!prompt.trim()) return setError("Paste the prompt you want stronger.");
        const res = await generatePromptEnhance({ prompt: prompt.trim(), target });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Enhanced prompts ready — copy one below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "coloring_page") {
        if (!prompt.trim()) return setError("What should the coloring page show?");
        const res = await generateColoringPage({ prompt: prompt.trim(), style });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Coloring page ready — download and print it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "flyer") {
        if (!prompt.trim()) return setError("Describe the flyer art first.");
        const res = await generateFlyer({
          prompt: prompt.trim(), style,
          headline: titleText.trim(), details: details.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Flyer ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "business_card") {
        if (!prompt.trim()) return setError("Describe the card design first.");
        const res = await generateBusinessCard({
          prompt: prompt.trim(), style,
          name: cardName.trim(), role_line: roleLine.trim(), contact: contact.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Business card ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "poem") {
        if (!prompt.trim()) return setError("What should the poem be about?");
        const res = await generatePoem({ topic: prompt.trim(), form: poemForm, mood: poemMood });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Your poem is ready below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "recipe") {
        if (!prompt.trim()) return setError("What ingredients do you have?");
        const res = await generateRecipe({
          ingredients: prompt.trim(), cuisine, diet, servings,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Recipe ready — happy cooking!");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "greeting_card") {
        if (!prompt.trim()) return setError("Describe the card art first.");
        const res = await generateGreetingCard({
          prompt: prompt.trim(), style,
          message: cardMessage.trim(), from_line: fromLine.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Greeting card ready — download and send it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "tattoo_design") {
        if (!prompt.trim()) return setError("Describe the tattoo design first.");
        const res = await generateTattooDesign({ prompt: prompt.trim(), style });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Tattoo design ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "interior_design") {
        if (!prompt.trim()) return setError("Describe the room first.");
        const res = await generateInteriorDesign({ prompt: prompt.trim(), style });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Room design ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "pet_portrait") {
        if (!prompt.trim()) return setError("Describe your pet first.");
        const res = await generatePetPortrait({ prompt: prompt.trim(), style });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Pet portrait ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "icon_pack") {
        if (!prompt.trim()) return setError("Describe your icon pack first.");
        const res = await generateIconPack({ prompt: prompt.trim(), style });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Icon pack ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "launcher_theme") {
        if (!prompt.trim()) return setError("Describe your home-screen theme first.");
        const res = await generateLauncherTheme({ prompt: prompt.trim(), style });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Launcher theme pack ready — download the ZIP below (wallpaper + icons + widget styling).");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "workout_plan") {
        const res = await generateWorkoutPlan({
          goal: workoutGoal, level: workoutLevel, days_per_week: workoutDays,
          equipment: workoutEquipment, focus: prompt.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Workout plan ready below — you got this!");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "resume") {
        if (!prompt.trim()) return setError("What job are you applying for?");
        if (!experience.trim()) return setError("Tell it what you have done — a few lines is plenty.");
        const res = await generateResume({
          role: prompt.trim(), experience: experience.trim(), style: resumeStyle,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Resume draft ready below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "outfit") {
        if (!prompt.trim()) return setError("Describe the outfit first.");
        const res = await generateOutfit({ prompt: prompt.trim(), style });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Outfit ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "translate") {
        if (!prompt.trim()) return setError("What do you want translated?");
        const res = await generateTranslation({
          text: prompt.trim(), target_language: translateLang, tone: translateTone,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Translation ready below — pronunciation included.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "brand_kit") {
        if (!prompt.trim()) return setError("Describe your logo first.");
        const res = await generateBrandKit({
          prompt: prompt.trim(), style,
          brand_name: brandName.trim(), tagline: tagline.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Brand kit ready — download the ZIP below (logo, avatar, banner, favicons, palette, guidelines).");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "daily_idea") {
        const res = await generateDailyIdea({ focus: prompt.trim() });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, res.data.cached
            ? "That's today's idea — a fresh one lands tomorrow."
            : "Your idea of the day is ready below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "dream_journal") {
        if (prompt.trim().length < 10) return setError("Tell the dream in a little more detail — at least a sentence.");
        const res = await generateDreamJournal({
          dream: prompt.trim(), lens: dreamLens, mood: dreamMood,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Dream interpretation ready below — saved to your journal gallery.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "presentation") {
        if (!prompt.trim()) return setError("What is the presentation about?");
        const res = await generatePresentation({
          topic: prompt.trim(), audience: presAudience,
          slides: presSlides, notes: presNotes.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Presentation ready below — download the text file for your slides.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "social_calendar") {
        if (!prompt.trim()) return setError("What should the posts be about?");
        const res = await generateSocialCalendar({
          topic: prompt.trim(), platform, goal: socialGoal, days: socialDays,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Draft calendar ready below — nothing was published; copy and post each draft yourself.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "comic_page") {
        if (!prompt.trim()) return setError("Describe the comic scene first.");
        const res = await generateComicPage({ prompt: prompt.trim(), style });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Comic page ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "meal_planner") {
        if (!prompt.trim()) return setError("What do you like to eat?");
        const res = await generateMealPlanner({
          preferences: prompt.trim(), days: mealDays, diet, people: mealPeople,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Meal plan ready below — grocery list included.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "travel_plan") {
        if (!prompt.trim()) return setError("Where are you going?");
        const res = await generateTravelPlan({
          destination: prompt.trim(), days: travelDays,
          pace: travelPace, interests: travelInterests.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Itinerary ready below — trip ideas to verify; nothing was booked.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "gift_ideas") {
        if (!prompt.trim()) return setError("Who is the gift for?");
        const res = await generateGiftIdeas({
          recipient: prompt.trim(), occasion: giftOccasion, budget: giftBudget,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Gift ideas ready below — ideas only; nothing was bought.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "bedtime_story") {
        if (!prompt.trim()) return setError("Who is the story about?");
        const res = await generateBedtimeStory({
          hero: prompt.trim(), age_group: bedtimeAge,
          mood: bedtimeMood, length: bedtimeLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Bedtime story ready below — download it to read aloud tonight.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "affirmation") {
        if (!prompt.trim()) return setError("What are you focused on?");
        const res = await generateAffirmation({
          focus: prompt.trim(), theme: affTheme, count: affCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Affirmations ready below — say them out loud each morning.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "joke") {
        if (!prompt.trim()) return setError("What should the jokes be about?");
        const res = await generateJoke({
          topic: prompt.trim(), style: jokeStyle, count: jokeCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Jokes ready below — clean and family-friendly.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "cosmic_reading") {
        const res = await generateCosmicReading({
          sign: cosmicSign, focus: cosmicFocus,
          timeframe: cosmicTimeframe, question: prompt.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Cosmic reading ready below — entertainment only, enjoy the stars.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "movie_poster") {
        if (!prompt.trim()) return setError("Describe the poster scene first.");
        const res = await generateMoviePoster({
          prompt: prompt.trim(), style,
          title_text: titleText.trim(), tagline: details.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Movie poster ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "album_cover") {
        if (!prompt.trim()) return setError("Describe the album art first.");
        const res = await generateAlbumCover({
          prompt: prompt.trim(), style,
          title_text: titleText.trim(), artist: author.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Album cover ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "quiz_trivia") {
        if (!prompt.trim()) return setError("What should the trivia be about?");
        const res = await generateQuizTrivia({
          topic: prompt.trim(), difficulty: quizDifficulty,
          format: quizFormat, count: quizCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Trivia quiz ready below — answer key at the end.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "riddle") {
        if (!prompt.trim()) return setError("What should the riddles be about?");
        const res = await generateRiddle({
          topic: prompt.trim(), style: riddleStyle, count: riddleCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Riddles ready below — answers stay at the end.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "speech_writer") {
        if (!prompt.trim()) return setError("Who or what is the speech for?");
        const res = await generateSpeech({
          subject: prompt.trim(), occasion: speechOccasion,
          tone: speechTone, length: speechLength,
          details: speechDetails.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Speech ready below — make it yours before you deliver it.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "product_description") {
        if (!prompt.trim()) return setError("What product are you selling?");
        const res = await generateProductDescription({
          product: prompt.trim(), platform: productPlatform,
          tone: productTone, audience: productAudience.trim(),
          features: productFeatures.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Product description ready below — draft copy, review claims before posting.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "voice_lines") {
        if (!prompt.trim()) return setError("Describe your character first.");
        const res = await generateVoiceLines({
          character: prompt.trim(), mood: voiceMood, count: voiceCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Voice lines ready — play or download the MP3 below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "cover_letter") {
        if (!prompt.trim()) return setError("What job are you applying for?");
        const res = await generateCoverLetter({
          job: prompt.trim(), experience: coverExperience.trim(),
          tone: coverTone, length: coverLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Cover letter ready below — draft only, review every claim before using it.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "email_writer") {
        if (!prompt.trim()) return setError("What is the email for?");
        const res = await generateEmailWriter({
          purpose: prompt.trim(), recipient: emailRecipient.trim(),
          tone: emailTone, length: emailLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Email draft ready below — nothing was sent; review and send it yourself.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "story_blurb") {
        if (!prompt.trim()) return setError("Tell me what your story is about first.");
        const res = await generateStoryBlurb({
          summary: prompt.trim(), genre: blurbGenre,
          style: blurbStyle, count: blurbCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Title options and blurb ready below — pick a favorite.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "workout_playlist") {
        if (!prompt.trim()) return setError("What workout is the playlist for?");
        const res = await generateWorkoutPlaylist({
          workout: prompt.trim(), genre: playlistGenre,
          energy: playlistEnergy, count: playlistCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Playlist ideas ready below — search each track in your music app.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "trading_card") {
        if (!prompt.trim()) return setError("Describe your card character first.");
        const res = await generateTradingCard({
          prompt: prompt.trim(), style,
          card_name: titleText.trim(), power_line: cardPower.trim(),
          rarity: cardRarity,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Trading card ready — download it below.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "thank_you_note") {
        if (!prompt.trim()) return setError("What are you thanking them for?");
        const res = await generateThankYouNote({
          thanks: prompt.trim(), recipient: thanksRecipient.trim(),
          tone: thanksTone, length: thanksLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Thank-you note ready below — draft only, nothing was sent.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "invitation") {
        if (!prompt.trim()) return setError("What is the event?");
        const res = await generateInvitation({
          event: prompt.trim(), details: inviteDetails.trim(),
          occasion: inviteOccasion, style: inviteStyle, count: inviteCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Invitation wording ready below — draft only, check the date and place.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "social_bio") {
        if (!prompt.trim()) return setError("Tell me about you first.");
        const res = await generateSocialBio({
          about: prompt.trim(), platform: bioPlatform,
          tone: bioTone, count: bioCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Bio options ready below — drafts only, nothing was posted.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "username_gen") {
        if (!prompt.trim()) return setError("What vibe should the usernames have?");
        const res = await generateUsernameGen({
          vibe: prompt.trim(), style: usernameStyle, count: usernameCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Username ideas ready below — availability was not checked.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "chapter_outline") {
        if (!prompt.trim()) return setError("What is your story about?");
        const res = await generateChapterOutline({
          premise: prompt.trim(), genre: outlineGenre,
          style: outlineStyle, count: outlineCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Chapter outline ready below — make it yours.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "dialogue_scene") {
        if (!prompt.trim()) return setError("Set up the scene first — who is talking, and about what?");
        const res = await generateDialogueScene({
          scene: prompt.trim(), genre: dialogueGenre,
          mood: dialogueMood, length: dialogueLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Dialogue scene ready below — read it aloud and tune the voices.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "apology_letter") {
        if (!prompt.trim()) return setError("What happened that you want to apologize for?");
        const res = await generateApologyLetter({
          situation: prompt.trim(), recipient: apologyRecipient.trim(),
          tone: apologyTone, length: apologyLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Apology letter ready below — draft only, nothing was sent.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "congrats_message") {
        if (!prompt.trim()) return setError("What are you congratulating them for?");
        const res = await generateCongratsMessage({
          achievement: prompt.trim(), recipient: congratsRecipient.trim(),
          occasion: congratsOccasion, tone: congratsTone, count: congratsCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Congratulations options ready below — drafts only, nothing was sent.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "welcome_message") {
        if (!prompt.trim()) return setError("Who or what are you welcoming people to?");
        const res = await generateWelcomeMessage({
          welcome: prompt.trim(), audience: welcomeAudience,
          tone: welcomeTone, count: welcomeCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Welcome options ready below — drafts only, nothing was sent or posted.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "event_description") {
        if (!prompt.trim()) return setError("What is the event?");
        const res = await generateEventDescription({
          event: prompt.trim(), details: eventDetails.trim(),
          style: eventStyle, length: eventLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Event description ready below — draft only, check the date, place, and price.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "character_backstory") {
        if (!prompt.trim()) return setError("Who is your character?");
        const res = await generateCharacterBackstory({
          character: prompt.trim(), genre: backstoryGenre,
          style: backstoryStyle, length: backstoryLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Backstory ready below — keep what feels true.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "world_lore") {
        if (!prompt.trim()) return setError("What is your world about?");
        const res = await generateWorldLore({
          world: prompt.trim(), genre: loreGenre,
          entry_type: loreType, style: loreStyle,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Lore entry ready below — add it to your story bible.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "farewell_message") {
        if (!prompt.trim()) return setError("Why are you saying goodbye?");
        const res = await generateFarewellMessage({
          farewell: prompt.trim(), recipient: farewellRecipient.trim(),
          tone: farewellTone, length: farewellLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Farewell message ready below — draft only, nothing was sent.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "get_well_message") {
        if (!prompt.trim()) return setError("Who is unwell, and what happened?");
        const res = await generateGetWellMessage({
          situation: prompt.trim(), recipient: getWellRecipient.trim(),
          tone: getWellTone, count: getWellCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Get-well options ready below — drafts only, nothing was sent.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "holiday_greeting") {
        if (!prompt.trim()) return setError("Who is the greeting for?");
        const res = await generateHolidayGreeting({
          context: prompt.trim(), recipient: holidayRecipient.trim(),
          holiday: holidayKind, tone: holidayTone, count: holidayCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Holiday greeting options ready below — drafts only, nothing was sent.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "new_year_transition") {
        const res = await generateNewYearTransition({
          option: newYearOption, output: newYearOutput,
          recipient: newYearRecipient.trim(), message: prompt.trim(),
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "New Year result ready below — download it anytime.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "review_helper") {
        if (!prompt.trim()) return setError("What product or place are you reviewing?");
        const res = await generateReviewHelper({
          subject: prompt.trim(), experience: reviewExperience.trim(),
          stars: reviewStars, tone: reviewTone, length: reviewLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Review draft ready below — nothing was posted; use it only if it matches your real experience.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "faq_generator") {
        if (!prompt.trim()) return setError("What is the FAQ about?");
        const res = await generateFaqGenerator({
          topic: prompt.trim(), details: faqDetails.trim(),
          style: faqStyle, count: faqCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "FAQ draft ready below — check every fact and price before you post it.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "mission_statement") {
        if (!prompt.trim()) return setError("What is your business or project?");
        const res = await generateMissionStatement({
          project: prompt.trim(), values: missionValues.trim(),
          style: missionStyle, count: missionCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Mission statement options ready below — drafts only, nothing was published.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "slogan_tagline") {
        if (!prompt.trim()) return setError("What is your brand or project?");
        const res = await generateSloganTagline({
          project: prompt.trim(), audience: sloganAudience.trim(),
          style: sloganStyle, count: sloganCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Slogan options ready below — drafts only, check your favorite is not already in use.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "birthday_message") {
        if (!prompt.trim()) return setError("Who is the birthday message for?");
        const res = await generateBirthdayMessage({
          context: prompt.trim(), recipient: birthdayRecipient.trim(),
          tone: birthdayTone, count: birthdayCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Birthday message options ready below — drafts only, nothing was sent.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "study_flashcards") {
        if (!prompt.trim()) return setError("What are you studying?");
        const res = await generateStudyFlashcards({
          topic: prompt.trim(), notes: flashcardNotes.trim(),
          level: flashcardLevel, count: flashcardCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Study flashcards ready below — check them against your course material.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "packing_list") {
        if (!prompt.trim()) return setError("Where are you going?");
        const res = await generatePackingList({
          trip: prompt.trim(), details: packingDetails.trim(),
          style: packingStyle, days: packingDays,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Packing list ready below — draft only, check weather and documents.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "habit_plan") {
        if (!prompt.trim()) return setError("What habit do you want to build?");
        const res = await generateHabitPlan({
          habit: prompt.trim(), routine: habitRoutine.trim(),
          pace: habitPace, duration: habitDuration,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Habit plan ready below — draft only, not medical advice; start small.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "newsletter_draft") {
        if (!prompt.trim()) return setError("What is the newsletter about?");
        const res = await generateNewsletterDraft({
          topic: prompt.trim(), updates: newsletterUpdates.trim(),
          tone: newsletterTone, length: newsletterLength,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Newsletter draft ready below — nothing was sent or published; check facts and links.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "interview_prep") {
        if (!prompt.trim()) return setError("What role are you interviewing for?");
        const res = await generateInterviewPrep({
          role: prompt.trim(), background: interviewBackground.trim(),
          level: interviewLevel, count: interviewCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Interview practice questions ready below — answer from your own real experience.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "pros_cons") {
        if (!prompt.trim()) return setError("What decision are you weighing?");
        const res = await generateProsCons({
          decision: prompt.trim(), context: prosConsContext.trim(),
          style: prosConsStyle, count: prosConsCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Pros and cons ready below — a thinking aid, not professional advice.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "movie_picker") {
        if (!prompt.trim()) return setError("What kind of movie night is it?");
        const res = await generateMoviePicker({
          mood: prompt.trim(), favorites: movieFavorites.trim(),
          vibe: movieVibe, count: movieCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Movie picks ready below — check rating and where to watch yourself.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "meeting_agenda") {
        if (!prompt.trim()) return setError("What is the meeting about?");
        const res = await generateMeetingAgenda({
          meeting: prompt.trim(), goals: agendaGoals.trim(),
          style: agendaStyle, count: agendaCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Agenda draft ready below — nothing was sent or scheduled.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "elevator_pitch") {
        if (!prompt.trim()) return setError("What are you pitching?");
        const res = await generateElevatorPitch({
          project: prompt.trim(), audience: pitchAudience.trim(),
          style: pitchStyle, count: pitchCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Pitch options ready below — drafts only, check every claim.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "icebreaker") {
        if (!prompt.trim()) return setError("Who is the group?");
        const res = await generateIcebreaker({
          group: prompt.trim(), setting: icebreakerSetting.trim(),
          tone: icebreakerTone, count: icebreakerCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Icebreaker questions ready below — keep it kind, anyone can pass.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "book_picker") {
        if (!prompt.trim()) return setError("What kind of reading mood is it?");
        const res = await generateBookPicker({
          mood: prompt.trim(), favorites: bookFavorites.trim(),
          vibe: bookVibe, count: bookCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Book picks ready below — check content notes and where to get one yourself.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "study_plan") {
        if (!prompt.trim()) return setError("What are you studying for?");
        const res = await generateStudyPlan({
          topic: prompt.trim(), materials: studyMaterials.trim(),
          pace: studyPace, count: studyCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Study plan ready below — check it against your course material.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "date_ideas") {
        if (!prompt.trim()) return setError("What is the occasion?");
        const res = await generateDateIdeas({
          occasion: prompt.trim(), details: dateDetails.trim(),
          style: dateStyle, count: dateCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Date ideas ready below — check opening hours and prices yourself.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "scavenger_hunt") {
        if (!prompt.trim()) return setError("Where is the hunt?");
        const res = await generateScavengerHunt({
          setting: prompt.trim(), group: huntGroup.trim(),
          style: huntStyle, count: huntCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Scavenger hunt ready below — stay in safe, allowed areas.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "magic_spell") {
        if (!prompt.trim()) return setError("Who casts the spells?");
        const res = await generateMagicSpell({
          character: prompt.trim(), effect: spellEffect.trim(),
          school: spellSchool, count: spellCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Magic spells ready below — fictional, for stories and games.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "ad_copy") {
        if (!prompt.trim()) return setError("What are you advertising?");
        const res = await generateAdCopy({
          product: prompt.trim(), audience: adAudience.trim(),
          tone: adTone, count: adCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Ad copy options ready below — drafts only, check every claim.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "magic_item") {
        if (!prompt.trim()) return setError("Who is the item for?");
        const res = await generateMagicItem({
          character: prompt.trim(), power: itemPower.trim(),
          rarity: itemRarity, count: itemCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Magic items ready below — fictional, for stories and games.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "video_script") {
        if (!prompt.trim()) return setError("What is the video about?");
        const res = await generateVideoScript({
          topic: prompt.trim(), audience: videoAudience.trim(),
          format: videoFormat, count: videoCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Video script draft ready below — nothing was posted, check every claim.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "podcast_outline") {
        if (!prompt.trim()) return setError("What is the episode about?");
        const res = await generatePodcastOutline({
          topic: prompt.trim(), audience: podcastAudience.trim(),
          style: podcastStyle, count: podcastCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Podcast outline draft ready below — nothing was recorded or published.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "journal_prompts") {
        if (!prompt.trim()) return setError("What theme should the prompts explore?");
        const res = await generateJournalPrompts({
          theme: prompt.trim(), focus: journalFocus.trim(),
          style: journalStyle, count: journalCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Journal prompts ready below — writing starters, not therapy.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "lesson_plan") {
        if (!prompt.trim()) return setError("What are you teaching?");
        const res = await generateLessonPlan({
          subject: prompt.trim(), learners: lessonLearners.trim(),
          style: lessonStyle, count: lessonCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Lesson plan ready below — check it against your curriculum.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "quest_maker") {
        if (!prompt.trim()) return setError("Who is the hero?");
        const res = await generateQuestMaker({
          hero: prompt.trim(), world: questWorld.trim(),
          style: questStyle, count: questCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Quests ready below — fictional, for stories and games.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "press_release") {
        if (!prompt.trim()) return setError("What is the announcement?");
        const res = await generatePressRelease({
          announcement: prompt.trim(), audience: pressAudience.trim(),
          tone: pressTone, count: pressCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Press release draft ready below — nothing was sent, check every fact.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "debate_prep") {
        if (!prompt.trim()) return setError("What is the debate topic?");
        const res = await generateDebatePrep({
          topic: prompt.trim(), position: debatePosition.trim(),
          style: debateStyle, count: debateCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Debate prep ready below — check every fact yourself.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "wedding_vows") {
        if (!prompt.trim()) return setError("Who are the vows for?");
        const res = await generateWeddingVows({
          couple: prompt.trim(), story: vowsStory.trim(),
          style: vowsStyle, count: vowsCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Wedding vows ready below — make them your own.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "garden_plan") {
        if (!prompt.trim()) return setError("What space are you planting?");
        const res = await generateGardenPlan({
          space: prompt.trim(), climate: gardenClimate.trim(),
          style: gardenStyle, count: gardenCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Garden plan ready below — check your local climate and season.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "comic_script") {
        if (!prompt.trim()) return setError("What is the comic about?");
        const res = await generateComicScript({
          story: prompt.trim(), world: comicScriptWorld.trim(),
          style: comicScriptStyle, count: comicScriptCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Comic script ready below — fictional, nothing was drawn or published.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "vocabulary_builder") {
        if (!prompt.trim()) return setError("What subject should the words cover?");
        const res = await generateVocabularyBuilder({
          subject: prompt.trim(), focus: vocabFocus.trim(),
          style: vocabStyle, count: vocabCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Vocabulary words ready below — check meanings in a dictionary.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "grant_proposal") {
        if (!prompt.trim()) return setError("What is the project?");
        const res = await generateGrantProposal({
          project: prompt.trim(), funder: grantFunder.trim(),
          style: grantStyle, count: grantCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Grant proposal draft ready below — nothing was submitted, check eligibility and deadlines.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "book_club") {
        if (!prompt.trim()) return setError("What book are you discussing?");
        const res = await generateBookClub({
          book: prompt.trim(), group: bookClubGroup.trim(),
          style: bookClubStyle, count: bookClubCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Book club questions ready below — expect spoilers, share after reading.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "pet_care_plan") {
        if (!prompt.trim()) return setError("Who is the pet?");
        const res = await generatePetCarePlan({
          pet: prompt.trim(), needs: petCareNeeds.trim(),
          style: petCareStyle, count: petCareCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Pet care plan ready below — general ideas only, not vet advice.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "puzzle_maker") {
        if (!prompt.trim()) return setError("What theme should the puzzles use?");
        const res = await generatePuzzleMaker({
          theme: prompt.trim(), audience: puzzleAudience.trim(),
          style: puzzleStyle, count: puzzleCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Puzzles ready below — check every answer before you share them.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "tongue_twister") {
        if (!prompt.trim()) return setError("What theme should the twisters use?");
        const res = await generateTongueTwister({
          theme: prompt.trim(), audience: tongueAudience.trim(),
          style: tongueStyle, count: tongueCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Tongue twisters ready below — start slowly, then speed up.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "time_capsule") {
        if (!prompt.trim()) return setError("What is the occasion?");
        const res = await generateTimeCapsule({
          occasion: prompt.trim(), memories: capsuleMemories.trim(),
          style: capsuleStyle, count: capsuleCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Time capsule list ready below — a draft, nothing was sealed.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "bucket_list") {
        if (!prompt.trim()) return setError("What is the dream?");
        const res = await generateBucketList({
          dream: prompt.trim(), timeframe: bucketTimeframe.trim(),
          style: bucketStyle, count: bucketCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Bucket list ready below — a draft, nothing was booked.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "meditation") {
        if (!prompt.trim()) return setError("What should it focus on?");
        const res = await generateMeditation({
          focus: prompt.trim(), setting: meditationSetting.trim(),
          style: meditationStyle, count: meditationCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Guided meditation ready below — relaxation only, not medical care or therapy.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "magic_trick") {
        if (!prompt.trim()) return setError("What theme or props?");
        const res = await generateMagicTrick({
          theme: prompt.trim(), audience: trickAudience.trim(),
          style: trickStyle, count: trickCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Magic tricks ready below — practice with safe props first.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "board_game") {
        if (!prompt.trim()) return setError("What is the game about?");
        const res = await generateBoardGame({
          theme: prompt.trim(), players: boardPlayers.trim(),
          style: boardStyle, count: boardCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Board game ready below — draft rules, playtest it first.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "hashtag_gen") {
        if (!prompt.trim()) return setError("What is the post about?");
        const res = await generateHashtagGen({
          topic: prompt.trim(), platform: hashtagPlatform.trim(),
          style: hashtagStyle, count: hashtagCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Hashtags ready below — a draft, nothing was posted.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "fundraiser") {
        if (!prompt.trim()) return setError("What is the cause?");
        const res = await generateFundraiser({
          cause: prompt.trim(), goal: fundraiserGoal.trim(),
          style: fundraiserStyle, count: fundraiserCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Fundraiser plan ready below — a draft, no money was collected.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "business_plan") {
        if (!prompt.trim()) return setError("What is the business idea?");
        const res = await generateBusinessPlan({
          idea: prompt.trim(), audience: bizPlanAudience.trim(),
          style: bizPlanStyle, count: bizPlanCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Business plan ready below — a draft, not financial or legal advice.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "coding_challenge") {
        if (!prompt.trim()) return setError("What should the challenges cover?");
        const res = await generateCodingChallenge({
          topic: prompt.trim(), level: codingLevel.trim(),
          style: codingStyle, count: codingCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Coding challenges ready below — a practice draft, check every solution.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "phrasebook") {
        if (!prompt.trim()) return setError("Which language?");
        const res = await generatePhrasebook({
          language: prompt.trim(), situation: phrasebookSituation.trim(),
          style: phrasebookStyle, count: phrasebookCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Phrasebook ready below — a draft, check translations before you rely on them.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "science_experiment") {
        if (!prompt.trim()) return setError("What should the experiments explore?");
        const res = await generateScienceExperiment({
          topic: prompt.trim(), age_group: scienceAge.trim(),
          style: scienceStyle, count: scienceCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Science experiments ready below — adult supervision required, safe materials only.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "art_challenge") {
        if (!prompt.trim()) return setError("What theme should the challenges use?");
        const res = await generateArtChallenge({
          theme: prompt.trim(), medium: artChallengeMedium.trim(),
          style: artChallengeStyle, count: artChallengeCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Art challenges ready below — draft prompts, make original work.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "dance_routine") {
        if (!prompt.trim()) return setError("What kind of dance?");
        const res = await generateDanceRoutine({
          dance: prompt.trim(), music: danceMusic.trim(),
          style: danceStyle, count: danceCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Dance routine ready below — warm up first and stop if anything hurts.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "craft_project") {
        if (!prompt.trim()) return setError("What do you want to make?");
        const res = await generateCraftProject({
          project: prompt.trim(), materials: craftMaterials.trim(),
          style: craftStyle, count: craftCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Craft projects ready below — a draft, use safe tools.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "superhero") {
        if (!prompt.trim()) return setError("What kind of hero?");
        const res = await generateSuperhero({
          hero: prompt.trim(), city: heroCity.trim(),
          style: heroStyle, count: heroCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Superhero ready below — an original hero of your own.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "mocktail") {
        if (!prompt.trim()) return setError("What flavors do you like?");
        const res = await generateMocktail({
          flavor: prompt.trim(), occasion: mocktailOccasion.trim(),
          style: mocktailStyle, count: mocktailCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Mocktails ready below — alcohol-free, check allergies first.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "fortune_cookie") {
        if (!prompt.trim()) return setError("What theme should the fortunes use?");
        const res = await generateFortuneCookie({
          theme: prompt.trim(), audience: fortuneAudience.trim(),
          style: fortuneStyle, count: fortuneCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Fortune cookies ready below — for fun, not predictions.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "camping_guide") {
        if (!prompt.trim()) return setError("Where are you camping?");
        const res = await generateCampingGuide({
          place: prompt.trim(), group: campingGroup.trim(),
          style: campingStyle, count: campingCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Camping guide ready below — check weather and park rules, leave no trace.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "compliment") {
        if (!prompt.trim()) return setError("Who is the compliment for?");
        const res = await generateCompliment({
          person: prompt.trim(), occasion: complimentOccasion.trim(),
          style: complimentStyle, count: complimentCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Compliments ready below — only say what is true.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "picnic_plan") {
        if (!prompt.trim()) return setError("Where is the picnic?");
        const res = await generatePicnicPlan({
          spot: prompt.trim(), group: picnicGroup.trim(),
          style: picnicStyle, count: picnicCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Picnic plan ready below — check weather and food safety, clean up after.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "stargazing") {
        if (!prompt.trim()) return setError("Where will you watch the sky?");
        const res = await generateStargazing({
          place: prompt.trim(), group: stargazingGroup.trim(),
          style: stargazingStyle, count: stargazingCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Stargazing guide ready below — check clouds and a local sky chart first.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "photo_challenge") {
        if (!prompt.trim()) return setError("What theme should the photos use?");
        const res = await generatePhotoChallenge({
          theme: prompt.trim(), camera: photoCamera.trim(),
          style: photoStyle, count: photoCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Photo challenge ready below — ask permission, respect private property.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "kindness_challenge") {
        if (!prompt.trim()) return setError("Who is the kindness for?");
        const res = await generateKindnessChallenge({
          group: prompt.trim(), occasion: kindnessOccasion.trim(),
          style: kindnessStyle, count: kindnessCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Kindness challenge ready below — keep acts safe and welcome.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "karaoke_night") {
        if (!prompt.trim()) return setError("What theme should karaoke night use?");
        const res = await generateKaraokeNight({
          theme: prompt.trim(), group: karaokeGroup.trim(),
          style: karaokeStyle, count: karaokeCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Karaoke night ready below — no lyrics, take turns, mind the volume.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "puppet_show") {
        if (!prompt.trim()) return setError("What is the puppet show about?");
        const res = await generatePuppetShow({
          story: prompt.trim(), audience: puppetAudience.trim(),
          style: puppetStyle, count: puppetCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Puppet show ready below — original characters, safe props.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "party_plan") {
        if (!prompt.trim()) return setError("What is the party for?");
        const res = await generatePartyPlan({
          occasion: prompt.trim(), group: partyGroup.trim(),
          style: partyStyle, count: partyCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Party plan ready below — check allergies, mind the neighbors.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "campfire_story") {
        if (!prompt.trim()) return setError("What is the campfire story about?");
        const res = await generateCampfireStory({
          theme: prompt.trim(), audience: campfireAudience.trim(),
          style: campfireStyle, count: campfireCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Campfire story ready below — original tale, fire safety first.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "treasure_map") {
        if (!prompt.trim()) return setError("Where is the treasure hunt?");
        const res = await generateTreasureMap({
          place: prompt.trim(), group: treasureGroup.trim(),
          style: treasureStyle, count: treasureCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Treasure map ready below — safe familiar places, ask permission first.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "robot_design") {
        if (!prompt.trim()) return setError("What job should the robot do?");
        const res = await generateRobotDesign({
          job: prompt.trim(), trait: robotTrait.trim(),
          style: robotStyle, count: robotCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Robot design ready below — fictional draft, build nothing unsafe.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "game_night") {
        if (!prompt.trim()) return setError("What theme should game night use?");
        const res = await generateGameNight({
          theme: prompt.trim(), group: gameNightGroup.trim(),
          style: gameNightStyle, count: gameNightCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Game night ready below — take turns, keep it friendly.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "lullaby") {
        if (!prompt.trim()) return setError("What is the lullaby about?");
        const res = await generateLullaby({
          theme: prompt.trim(), audience: lullabyAudience.trim(),
          style: lullabyStyle, count: lullabyCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Lullaby ready below — original lyrics, sing it softly.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "talent_show") {
        if (!prompt.trim()) return setError("What theme should the talent show use?");
        const res = await generateTalentShow({
          theme: prompt.trim(), group: talentGroup.trim(),
          style: talentStyle, count: talentCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Talent show ready below — cheer everyone, keep acts safe and kind.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "sleepover_plan") {
        if (!prompt.trim()) return setError("What theme should the sleepover use?");
        const res = await generateSleepoverPlan({
          theme: prompt.trim(), group: sleepoverGroup.trim(),
          style: sleepoverStyle, count: sleepoverCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Sleepover plan ready below — check allergies, set a lights-out time.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "snow_day_plan") {
        if (!prompt.trim()) return setError("What is the snow day like?");
        const res = await generateSnowDayPlan({
          theme: prompt.trim(), group: snowDayGroup.trim(),
          style: snowDayStyle, count: snowDayCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Snow day plan ready below — dress warm, watch for ice.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "treehouse_design") {
        if (!prompt.trim()) return setError("What kind of treehouse?");
        const res = await generateTreehouseDesign({
          theme: prompt.trim(), trait: treehouseTrait.trim(),
          style: treehouseStyle, count: treehouseCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Treehouse design ready below — fictional draft, build nothing unsafe.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "secret_handshake") {
        if (!prompt.trim()) return setError("What club is the handshake for?");
        const res = await generateSecretHandshake({
          club: prompt.trim(), vibe: handshakeVibe.trim(),
          style: handshakeStyle, count: handshakeCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Secret handshake ready below — keep it gentle, include everyone.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "parade_plan") {
        if (!prompt.trim()) return setError("What theme should the parade use?");
        const res = await generateParadePlan({
          theme: prompt.trim(), group: paradeGroup.trim(),
          style: paradeStyle, count: paradeCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Parade plan ready below — check permits, road safety, and weather.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "beach_day_plan") {
        if (!prompt.trim()) return setError("What theme should the beach day use?");
        const res = await generateBeachDayPlan({
          theme: prompt.trim(), group: beachDayGroup.trim(),
          style: beachDayStyle, count: beachDayCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Beach day plan ready below — sunscreen on, swim where a lifeguard watches.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "blanket_fort") {
        if (!prompt.trim()) return setError("What kind of blanket fort?");
        const res = await generateBlanketFort({
          theme: prompt.trim(), trait: blanketFortTrait.trim(),
          style: blanketFortStyle, count: blanketFortCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Blanket fort ready below — keep exits clear, no candles or heaters inside.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "lemonade_stand") {
        if (!prompt.trim()) return setError("What theme should the lemonade stand use?");
        const res = await generateLemonadeStand({
          theme: prompt.trim(), group: lemonadeGroup.trim(),
          style: lemonadeStyle, count: lemonadeCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Lemonade stand ready below — check local rules, adult help, wash hands.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "kite_design") {
        if (!prompt.trim()) return setError("What kind of kite?");
        const res = await generateKiteDesign({
          theme: prompt.trim(), trait: kiteTrait.trim(),
          style: kiteStyle, count: kiteCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Kite design ready below — fictional draft, fly away from power lines and roads.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "rain_day_plan") {
        if (!prompt.trim()) return setError("What is the rain day like?");
        const res = await generateRainDayPlan({
          theme: prompt.trim(), group: rainDayGroup.trim(),
          style: rainDayStyle, count: rainDayCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Rain day plan ready below — stay inside during thunder and lightning.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "club_rules") {
        if (!prompt.trim()) return setError("What club are the rules for?");
        const res = await generateClubRules({
          club: prompt.trim(), vibe: clubRulesVibe.trim(),
          style: clubRulesStyle, count: clubRulesCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Club rules ready below — include everyone, review them together.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "snow_globe") {
        if (!prompt.trim()) return setError("What scene goes in the snow globe?");
        const res = await generateSnowGlobe({
          theme: prompt.trim(), trait: snowGlobeTrait.trim(),
          style: snowGlobeStyle, count: snowGlobeCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Snow globe ready below — fictional design, glass breaks so handle real globes with care.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "paper_airplane") {
        if (!prompt.trim()) return setError("What kind of paper airplane?");
        const res = await generatePaperAirplane({
          theme: prompt.trim(), trait: paperAirplaneTrait.trim(),
          style: paperAirplaneStyle, count: paperAirplaneCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Paper airplane ready below — never throw at faces, mind breakable things.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "fortune_teller") {
        if (!prompt.trim()) return setError("What theme should the fortune teller use?");
        const res = await generateFortuneTeller({
          theme: prompt.trim(), vibe: fortuneTellerVibe.trim(),
          style: fortuneTellerStyle, count: fortuneTellerCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Fortune teller ready below — just for fun, not real predictions.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "magic_potion") {
        if (!prompt.trim()) return setError("What should the magic potion do?");
        const res = await generateMagicPotion({
          theme: prompt.trim(), trait: magicPotionTrait.trim(),
          style: magicPotionStyle, count: magicPotionCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Magic potion ready below — fictional pretend recipe, never drink it.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "dragon_egg") {
        if (!prompt.trim()) return setError("What kind of dragon egg?");
        const res = await generateDragonEgg({
          theme: prompt.trim(), trait: dragonEggTrait.trim(),
          style: dragonEggStyle, count: dragonEggCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Dragon egg ready below — fictional design, leave real eggs alone.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      } else if (tab === "secret_code") {
        if (!prompt.trim()) return setError("What club is the secret code for?");
        const res = await generateSecretCode({
          club: prompt.trim(), vibe: secretCodeVibe.trim(),
          style: secretCodeStyle, count: secretCodeCount,
        });
        if (res.live && res.data) {
          await afterGenerate(res.data.creation, "Secret code ready below — fun for friends, not real security.");
        } else setError(res.error ?? "Generation failed — nothing was made or faked.");
      }
    } finally {
      setBusy(null);
    }
  }

  async function remove(c: MakerCreation) {
    setBusy(`del-${c.id}`);
    setError(null);
    const res = await deleteCreation(c.id);
    setBusy(null);
    if (res.live) setGallery((prev) => prev.filter((x) => x.id !== c.id));
    else setError(res.error ?? "Could not delete that creation.");
  }

  async function applyPfp(c: MakerCreation) {
    setBusy(`pfp-${c.id}`);
    setError(null);
    setNotice(null);
    const res = await applyProfilePicture(c.id);
    setBusy(null);
    if (res.live && res.data?.profile_picture) {
      setProfilePicId(res.data.profile_picture.id);
      setNotice("Set as your profile picture.");
    } else {
      setError(res.error ?? "Could not set that profile picture.");
    }
  }

  async function startStory(c: MakerCreation, index: number) {
    setBusy(`story-${c.id}-${index}`);
    setError(null);
    setNotice(null);
    const res = await startStoryFromIdea(c.id, index);
    setBusy(null);
    if (res.live && res.data) {
      setNotice(`Story started: “${res.data.title}” — find it in Story Studio.`);
      void loadGallery(tab);
    } else {
      setError(res.error ?? "Could not start that story.");
    }
  }

  if (backendDown) {
    return (
      <Card title="Backend not connected">
        <p className="text-sm text-slate-400">
          The AI Makers need the API running to generate and save creations.
          Nothing here is faked — start the backend and reload.
        </p>
      </Card>
    );
  }

  const usageLine =
    tier === "owner"
      ? "Unlimited generations on your account — everything free forever."
      : usage
        ? `Today: ${usage.image_used_today}/${usage.image_limit ?? "∞"} image · ${usage.text_used_today}/${usage.text_limit ?? "∞"} text generations.`
        : "";

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <a href="/tv" className="galaxy-panel block p-4"><span className="font-bold text-white">📺 TV Show Maker</span><span className="block text-sm text-slate-300">Seasons, episodes, script, storyboard, voiceover &amp; trailer.</span></a>
        <a href="/movies" className="galaxy-panel block p-4"><span className="font-bold text-white">🎬 Movie Maker</span><span className="block text-sm text-slate-300">Acts, scenes, script, storyboard, voiceover &amp; trailer.</span></a>
      </div>
      <a href="/crypto-agents" className="galaxy-panel block p-4"><span className="font-bold text-white">🪙 Crypto Investment &amp; Trading Agents</span><span className="block text-sm text-slate-300">Market Scout, Analyst, Risk Guardian, Planner, Trading Agent &amp; News Sentiment — live prices, paper trading only.</span></a>
      <a href="/companions-3d" className="galaxy-panel block p-4">
        <span className="font-bold text-white">🧙 AI 3D Companion Maker</span>
        <span className="block text-sm text-slate-300">Create an interactive 3D companion — chat &amp; talk voice-to-voice, with memory. Creator/trial.</span>
      </a>
      <a href="/companions-2d" className="galaxy-panel block p-4">
        <span className="font-bold text-white">🎨 AI 2D Character &amp; Companion Maker</span>
        <span className="block text-sm text-slate-300">Realistic, cartoon, anime, chibi, comic, painterly or pixel — generate art in style, chat &amp; talk, saved to Universe. Creator/trial/Studio.</span>
      </a>
      {/* Maker search — filters the maker tabs below by name or job */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="mk-search">Search makers</label>
        <input
          id="mk-search"
          type="search"
          className="input min-w-0 flex-1"
          placeholder="Search makers… e.g. logo, comic, resume, birthday"
          value={makerSearch}
          onChange={(e) => setMakerSearch(e.target.value)}
        />
        {makerSearch && (
          <button type="button" className="btn-ghost btn-sm min-h-[48px]" onClick={() => setMakerSearch("")}>
            Clear
          </button>
        )}
        <span className="text-xs text-slate-500" aria-live="polite">
          {catalog ? `${visibleMakers.length} of ${catalog.makers.length} makers` : "Loading makers…"}
        </span>
      </div>

      {/* Maker tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="AI makers">
        {visibleMakers.map((mk) => (
          <button
            key={mk.kind}
            type="button"
            role="tab"
            aria-selected={tab === mk.kind}
            onClick={() => switchTab(mk.kind)}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition-[border-color,background-color] ${
              tab === mk.kind
                ? "border-fuchsia-400/70 bg-fuchsia-500/15 text-white"
                : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-fuchsia-500/40"
            }`}
          >
            {TAB_ICONS[mk.kind]} {mk.label.replace("AI ", "").replace(" Generator", "")}
            {!mk.unlocked ? " · Starter" : ""}
          </button>
        ))}
      </div>

      {catalog && visibleMakers.length === 0 && (
        <p className="rounded-xl border border-dashed border-violet-400/30 bg-violet-500/[0.06] px-4 py-3 text-sm text-slate-300">
          No maker matches “{makerSearch.trim()}” — try a shorter word, or clear the search to see every maker.
        </p>
      )}

      <Card title={maker?.label ?? "AI Makers"} sub={`${maker?.blurb ?? ""} ${usageLine}`}>
        {!maker?.unlocked ? (
          <p className="text-sm text-slate-400">
            The AI Makers are included with{" "}
            <span className="font-semibold text-white">Starter ($5/mo)</span> — every
            maker, core styles, 5 image + 10 text generations/day.{" "}
            <span className="font-semibold text-white">Creator ($10/mo)</span> adds
            every style and 50 image + 100 text generations/day.
          </p>
        ) : (
          <div className="space-y-4">
            {tab !== "story_idea" && (
              <div>
                <label className="label" htmlFor="mk-prompt">
                  {tab === "caption"
                    ? "What is the post about?"
                    : tab === "ringtone"
                      ? "What should the voice say?"
                      : tab === "name_gen"
                        ? "The vibe (optional)"
                        : tab === "prompt_enhance"
                          ? "Your rough prompt"
                          : tab === "poem"
                            ? "What is it about?"
                            : tab === "recipe"
                              ? "Your ingredients"
                              : tab === "workout_plan"
                                ? "Extra focus (optional)"
                                : tab === "resume"
                                  ? "Job you're applying for"
                                  : tab === "translate"
                                    ? "Text to translate"
                                    : tab === "daily_idea"
                                      ? "Focus for today's idea (optional)"
                                      : tab === "brand_kit"
                                        ? "Describe your logo"
                                        : tab === "dream_journal"
                                          ? "What did you dream?"
                                          : tab === "presentation"
                                            ? "Presentation topic"
                                            : tab === "social_calendar"
                                              ? "What are the posts about?"
                                              : tab === "comic_page"
                                                ? "Your comic scene, panel by panel"
                                                : tab === "meal_planner"
                                                  ? "Foods you love (and any to avoid)"
                                                  : tab === "travel_plan"
                                                    ? "Where are you going?"
                                                    : tab === "gift_ideas"
                                                      ? "Who is it for, and what do they love?"
                                                      : tab === "bedtime_story"
                                                        ? "Who is the story about?"
                                                        : tab === "affirmation"
                                                          ? "What are you focused on?"
                                                          : tab === "joke"
                                                            ? "What should the jokes be about?"
                                                            : tab === "cosmic_reading"
                                                              ? "Your question for the stars (optional)"
                                                              : tab === "quiz_trivia"
                                                                ? "Trivia topic"
                                                                : tab === "riddle"
                                                                  ? "Riddle topic"
                                                                  : tab === "speech_writer"
                                                                    ? "Who or what is it for?"
                                                                    : tab === "product_description"
                                                                      ? "Your product"
                                                                      : tab === "voice_lines"
                                                                        ? "Your character"
                                                                        : tab === "cover_letter"
                                                                          ? "Job you're applying for"
                                                                          : tab === "email_writer"
                                                                            ? "What is the email for?"
                                                                            : tab === "story_blurb"
                                                                              ? "What is your story about?"
                                                                              : tab === "workout_playlist"
                                                                                ? "Your workout"
                                                                                : tab === "trading_card"
                                                                                  ? "Your card character"
                                                                                  : tab === "thank_you_note"
                                                                                    ? "What are you thanking them for?"
                                                                                    : tab === "invitation"
                                                                                      ? "What is the event?"
                                                                                      : tab === "social_bio"
                                                                                        ? "About you"
                                                                                        : tab === "username_gen"
                                                                                          ? "Your vibe and interests"
                                                                                          : tab === "chapter_outline"
                                                                                            ? "Your story premise"
                                                                                            : tab === "dialogue_scene"
                                                                                              ? "Scene setup — who is talking?"
                                                                                              : tab === "apology_letter"
                                                                                                ? "What happened?"
                                                                                                : tab === "congrats_message"
                                                                                                  ? "What are you congratulating them for?"
                                                                                                  : tab === "welcome_message"
                                                                                                    ? "Welcoming people to what?"
                                                                                                    : tab === "event_description"
                                                                                                      ? "What is the event?"
                                                                                                      : tab === "character_backstory"
                                                                                                        ? "Who is your character?"
                                                                                                        : tab === "world_lore"
                                                                                                          ? "What is your world about?"
                                                                                                          : tab === "farewell_message"
                                                                                                            ? "Why are you saying goodbye?"
                                                                                                            : tab === "get_well_message"
                                                                                                              ? "Who is unwell, and what happened?"
                                                                                                              : tab === "holiday_greeting"
                                                                                                                ? "Who is the greeting for?"
                                                                                                                : tab === "review_helper"
                                                                                                                  ? "Product or place you're reviewing"
                                                                                                                  : tab === "faq_generator"
                                                                                                                    ? "What is the FAQ about?"
                                                                                                                    : tab === "mission_statement"
                                                                                                                      ? "Your business or project"
                                                                                                                      : tab === "slogan_tagline"
                                                                                                                        ? "Your brand or project"
                                                                                                                        : tab === "birthday_message"
                                                                                                                          ? "Who is it for, and what do they love?"
                                                                                                                          : tab === "study_flashcards"
                                                                                                                            ? "What are you studying?"
                                                                                                                            : tab === "packing_list"
                                                                                                                              ? "Where are you going?"
                                                                                                                              : tab === "habit_plan"
                                                                                                                                ? "What habit do you want to build?"
                                                                                                                                : tab === "newsletter_draft"
                                                                                                                                  ? "What is the newsletter about?"
                                                                                                                                  : tab === "interview_prep"
                                                                                                                                    ? "What role is the interview for?"
                                                                                                                                    : tab === "pros_cons"
                                                                                                                                      ? "What decision are you weighing?"
                                                                                                                                      : tab === "movie_picker"
                                                                                                                                        ? "What kind of movie night is it?"
                                                                                                                                        : tab === "meeting_agenda"
                                                                                                                                          ? "What is the meeting about?"
                                                                                                                                          : tab === "elevator_pitch"
                                                                                                                                            ? "What are you pitching?"
                                                                                                                                            : tab === "icebreaker"
                                                                                                                                              ? "Who is the group?"
                                                                                                                                                : tab === "book_picker"
                                                                                                                                                ? "What kind of reading mood is it?"
                                                                                                                                                  : tab === "study_plan"
                                                                                                                                                  ? "What are you studying for?"
                                                                                                                                                    : tab === "date_ideas"
                                                                                                                                                    ? "What is the occasion?"
                                                                                                                                                      : tab === "scavenger_hunt"
                                                                                                                                                      ? "Where is the hunt?"
                                                                                                                                                        : tab === "magic_spell"
                                                                                                                                                        ? "Who casts the spells?"
                                                                                                                                                          : tab === "ad_copy"
                                                                                          ? "What are you advertising?"
                                                                                          : tab === "magic_item"
                                                                                          ? "Who is the item for?"
                                                                                          : tab === "video_script"
                                                                                          ? "What is the video about?"
                                                                                          : tab === "podcast_outline"
                                                                                          ? "What is the episode about?"
                                                                                          : tab === "journal_prompts"
                                                                                          ? "What theme should the prompts explore?"
                                                                                          : tab === "lesson_plan"
                                                                                          ? "What are you teaching?"
                          : tab === "press_release"
                          ? "What is the announcement?"
                          : tab === "debate_prep"
                          ? "What is the debate topic?"
                          : tab === "wedding_vows"
                          ? "Who are the vows for?"
                          : tab === "garden_plan"
                          ? "What space are you planting?"
                          : tab === "comic_script"
                          ? "What is the comic about?"
                          : tab === "vocabulary_builder"
                          ? "What subject should the words cover?"
                          : tab === "grant_proposal"
                          ? "What is the project?"
                          : tab === "book_club"
                          ? "What book are you discussing?"
                          : tab === "pet_care_plan"
                          ? "Who is the pet?"
                          : tab === "puzzle_maker"
                          ? "What theme should the puzzles use?"
                          : tab === "tongue_twister"
                          ? "What theme should the twisters use?"
                          : tab === "time_capsule"
                          ? "What is the occasion?"
                          : tab === "bucket_list"
                          ? "What is the dream?"
                          : tab === "meditation"
                          ? "What should it focus on?"
                          : tab === "magic_trick"
                          ? "What theme or props?"
                          : tab === "board_game"
                          ? "What is the game about?"
                          : tab === "hashtag_gen"
                          ? "What is the post about?"
                          : tab === "fundraiser"
                          ? "What is the cause?"
                          : tab === "business_plan"
                          ? "What is the business idea?"
                          : tab === "coding_challenge"
                          ? "What should the challenges cover?"
                          : tab === "phrasebook"
                          ? "Which language?"
                          : tab === "science_experiment"
                          ? "What should the experiments explore?"
                          : tab === "art_challenge"
                          ? "What theme should the challenges use?"
                          : tab === "dance_routine"
                          ? "What kind of dance?"
                          : tab === "craft_project"
                          ? "What do you want to make?"
                          : tab === "superhero"
                          ? "What kind of hero?"
                          : tab === "mocktail"
                          ? "What flavors do you like?"
                          : tab === "fortune_cookie"
                          ? "What theme should the fortunes use?"
                          : tab === "camping_guide"
                          ? "Where are you camping?"
                          : tab === "compliment"
                          ? "Who is the compliment for?"
                          : tab === "picnic_plan"
                          ? "Where is the picnic?"
                          : tab === "stargazing"
                          ? "Where will you watch the sky?"
                          : tab === "photo_challenge"
                          ? "What theme should the photos use?"
                          : tab === "kindness_challenge"
                          ? "Who is the kindness for?"
                          : tab === "karaoke_night"
                          ? "What theme should karaoke night use?"
                          : tab === "puppet_show"
                          ? "What is the puppet show about?"
                          : tab === "party_plan"
                          ? "What is the party for?"
                          : tab === "campfire_story"
                          ? "What is the campfire story about?"
                          : tab === "treasure_map"
                          ? "Where is the treasure hunt?"
                          : tab === "robot_design"
                          ? "What job should the robot do?"
                          : tab === "game_night"
                          ? "What theme should game night use?"
                          : tab === "lullaby"
                          ? "What is the lullaby about?"
                          : tab === "talent_show"
                          ? "What theme should the talent show use?"
                          : tab === "sleepover_plan"
                          ? "What theme should the sleepover use?"
                          : tab === "snow_day_plan"
                          ? "What is the snow day like?"
                          : tab === "treehouse_design"
                          ? "What kind of treehouse?"
                          : tab === "secret_handshake"
                          ? "What club is the handshake for?"
                          : tab === "parade_plan"
                          ? "What theme should the parade use?"
                          : tab === "beach_day_plan"
                          ? "What theme should the beach day use?"
                          : tab === "blanket_fort"
                          ? "What kind of blanket fort?"
                          : tab === "lemonade_stand"
                          ? "What theme should the lemonade stand use?"
                          : tab === "kite_design"
                          ? "What kind of kite?"
                          : tab === "rain_day_plan"
                          ? "What is the rain day like?"
                          : tab === "club_rules"
                          ? "What club are the rules for?"
                          : tab === "snow_globe"
                          ? "What scene goes in the snow globe?"
                          : tab === "paper_airplane"
                          ? "What kind of paper airplane?"
                          : tab === "fortune_teller"
                          ? "What theme should the fortune teller use?"
                          : tab === "magic_potion"
                          ? "What should the magic potion do?"
                          : tab === "dragon_egg"
                          ? "What kind of dragon egg?"
                          : tab === "secret_code"
                          ? "What club is the secret code for?"
                                                                                          : tab === "quest_maker"
                                                                                          ? "Who is the hero?"
                                                                                          : "Describe it"}
                </label>
                <input
                  id="mk-prompt"
                  className="input"
                  placeholder={PROMPT_HINTS[tab] ?? "Describe what you want…"}
                  value={prompt}
                  maxLength={tab === "ringtone" ? 200 : tab === "dream_journal" ? 1500 : 400}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void generate();
                  }}
                />
              </div>
            )}

            {(tab === "thumbnail" || tab === "book_cover" || tab === "flyer" || tab === "movie_poster" || tab === "album_cover") && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="mk-title">
                    {tab === "thumbnail"
                      ? "Title on the thumbnail"
                      : tab === "flyer"
                        ? "Headline on the flyer"
                        : tab === "movie_poster"
                          ? "Movie title"
                          : tab === "album_cover"
                            ? "Album title"
                            : "Book title"}
                  </label>
                  <input id="mk-title" className="input" maxLength={80}
                         value={titleText} onChange={(e) => setTitleText(e.target.value)}
                         placeholder={tab === "thumbnail"
                           ? "e.g. I CAST THE GALAXY SPELL!"
                           : tab === "flyer"
                             ? "e.g. GALAXY BIRTHDAY BASH!"
                             : tab === "movie_poster"
                               ? "e.g. GALAXY WIZARD"
                               : tab === "album_cover"
                                 ? "e.g. Nebula Dreams"
                                 : "e.g. The Great Leprechaun Sage"} />
                </div>
                {(tab === "book_cover" || tab === "album_cover") && (
                  <div>
                    <label className="label" htmlFor="mk-author">
                      {tab === "album_cover" ? "Artist name" : "Author name"}
                    </label>
                    <input id="mk-author" className="input" maxLength={60}
                           value={author} onChange={(e) => setAuthor(e.target.value)}
                           placeholder="e.g. James Fannin" />
                  </div>
                )}
                {(tab === "flyer" || tab === "movie_poster") && (
                  <div>
                    <label className="label" htmlFor="mk-details">
                      {tab === "movie_poster" ? "Tagline" : "Date, place, details"}
                    </label>
                    <input id="mk-details" className="input" maxLength={140}
                           value={details} onChange={(e) => setDetails(e.target.value)}
                           placeholder={tab === "movie_poster" ? "e.g. The stars chose him." : "e.g. Saturday Dec 20, 7 PM · Starlight Hall"} />
                  </div>
                )}
              </div>
            )}

            {tab === "business_card" && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label" htmlFor="mk-card-name">Your name</label>
                  <input id="mk-card-name" className="input" maxLength={60}
                         value={cardName} onChange={(e) => setCardName(e.target.value)}
                         placeholder="e.g. James Fannin" />
                </div>
                <div>
                  <label className="label" htmlFor="mk-role">Role / business</label>
                  <input id="mk-role" className="input" maxLength={80}
                         value={roleLine} onChange={(e) => setRoleLine(e.target.value)}
                         placeholder="e.g. Founder, Magic of AI Multiverse" />
                </div>
                <div>
                  <label className="label" htmlFor="mk-contact">Contact</label>
                  <input id="mk-contact" className="input" maxLength={80}
                         value={contact} onChange={(e) => setContact(e.target.value)}
                         placeholder="e.g. hello@example.com" />
                </div>
              </div>
            )}

            {tab === "poem" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="mk-poem-form">Form</label>
                  <select id="mk-poem-form" className="input" value={poemForm}
                          onChange={(e) => setPoemForm(e.target.value)}>
                    {(catalog?.poem_forms ?? []).map((f) => (
                      <option key={f} value={f}>
                        {f.replace(/_/g, " ")}
                        {(catalog?.poem_creator_forms ?? []).includes(f) && tier === "starter"
                          ? " · Creator"
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="mk-poem-mood">Mood</label>
                  <select id="mk-poem-mood" className="input" value={poemMood}
                          onChange={(e) => setPoemMood(e.target.value)}>
                    {(catalog?.poem_moods ?? []).map((mo) => (
                      <option key={mo} value={mo}>{mo}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {tab === "recipe" && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label" htmlFor="mk-cuisine">Cuisine</label>
                  <select id="mk-cuisine" className="input" value={cuisine}
                          onChange={(e) => setCuisine(e.target.value)}>
                    {(catalog?.recipe_cuisines ?? []).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="mk-diet">Diet</label>
                  <select id="mk-diet" className="input" value={diet}
                          onChange={(e) => setDiet(e.target.value)}>
                    {(catalog?.recipe_diets ?? []).map((d) => (
                      <option key={d} value={d}>
                        {d.replace(/_/g, "-")}
                        {(catalog?.recipe_creator_diets ?? []).includes(d) && tier === "starter"
                          ? " · Creator"
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="mk-servings">Servings</label>
                  <input id="mk-servings" type="number" min={1} max={12} className="input"
                         value={servings}
                         onChange={(e) => setServings(Math.max(1, Math.min(12, Number(e.target.value) || 1)))} />
                </div>
              </div>
            )}

            {tab === "name_gen" && (
              <div>
                <label className="label" htmlFor="mk-category">Names for a…</label>
                <select id="mk-category" className="input" value={category}
                        onChange={(e) => setCategory(e.target.value)}>
                  {(catalog?.name_categories ?? []).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}

            {tab === "greeting_card" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="mk-card-message">Message on the card</label>
                  <input id="mk-card-message" className="input" maxLength={120}
                         value={cardMessage} onChange={(e) => setCardMessage(e.target.value)}
                         placeholder="e.g. Happy Birthday! Hope your day is out of this world" />
                </div>
                <div>
                  <label className="label" htmlFor="mk-from">From</label>
                  <input id="mk-from" className="input" maxLength={60}
                         value={fromLine} onChange={(e) => setFromLine(e.target.value)}
                         placeholder="e.g. Love, James" />
                </div>
              </div>
            )}

            {tab === "workout_plan" && (
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="label" htmlFor="mk-goal">Goal</label>
                  <select id="mk-goal" className="input" value={workoutGoal}
                          onChange={(e) => setWorkoutGoal(e.target.value)}>
                    {(catalog?.workout_goals ?? []).map((g) => (
                      <option key={g} value={g}>{g.replace(/_/g, " ")}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="mk-level">Level</label>
                  <select id="mk-level" className="input" value={workoutLevel}
                          onChange={(e) => setWorkoutLevel(e.target.value)}>
                    {(catalog?.workout_levels ?? []).map((l) => (
                      <option key={l} value={l}>
                        {l}
                        {(catalog?.workout_creator_levels ?? []).includes(l) && tier === "starter"
                          ? " · Creator"
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="mk-days">Days / week</label>
                  <input id="mk-days" type="number" min={2} max={6} className="input"
                         value={workoutDays}
                         onChange={(e) => setWorkoutDays(Math.max(2, Math.min(6, Number(e.target.value) || 3)))} />
                </div>
                <div>
                  <label className="label" htmlFor="mk-equipment">Equipment</label>
                  <select id="mk-equipment" className="input" value={workoutEquipment}
                          onChange={(e) => setWorkoutEquipment(e.target.value)}>
                    {(catalog?.workout_equipment ?? []).map((eq) => (
                      <option key={eq} value={eq}>{eq.replace(/_/g, " ")}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {tab === "resume" && (
              <div className="space-y-3">
                <div>
                  <label className="label" htmlFor="mk-experience">Your experience, in your own words</label>
                  <textarea id="mk-experience" className="input" rows={4} maxLength={1500}
                            value={experience} onChange={(e) => setExperience(e.target.value)}
                            placeholder="e.g. 5 years cooking in busy kitchens, trained new staff, kept the line moving on Friday nights, food handler card" />
                </div>
                <div>
                  <label className="label" htmlFor="mk-resume-style">Style</label>
                  <select id="mk-resume-style" className="input" value={resumeStyle}
                          onChange={(e) => setResumeStyle(e.target.value)}>
                    {(catalog?.resume_styles ?? []).map((s) => (
                      <option key={s} value={s}>
                        {s}
                        {(catalog?.resume_creator_styles ?? []).includes(s) && tier === "starter"
                          ? " · Creator"
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {tab === "translate" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="mk-lang">Translate into</label>
                  <select id="mk-lang" className="input" value={translateLang}
                          onChange={(e) => setTranslateLang(e.target.value)}>
                    {(catalog?.translate_languages ?? []).map((l) => (
                      <option key={l.code} value={l.code}>{l.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="mk-translate-tone">Tone</label>
                  <select id="mk-translate-tone" className="input" value={translateTone}
                          onChange={(e) => setTranslateTone(e.target.value)}>
                    {(catalog?.translate_tones ?? []).map((t) => (
                      <option key={t} value={t}>
                        {t}
                        {(catalog?.translate_creator_tones ?? []).includes(t) && tier === "starter"
                          ? " · Creator"
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {tab === "brand_kit" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="mk-brand-name">Brand name</label>
                  <input id="mk-brand-name" className="input" maxLength={80}
                         value={brandName} onChange={(e) => setBrandName(e.target.value)}
                         placeholder="e.g. Magic of AI Multiverse" />
                </div>
                <div>
                  <label className="label" htmlFor="mk-tagline">Tagline</label>
                  <input id="mk-tagline" className="input" maxLength={140}
                         value={tagline} onChange={(e) => setTagline(e.target.value)}
                         placeholder="e.g. Create anything with AI" />
                </div>
              </div>
            )}

            {tab === "daily_idea" && (
              <p className="text-sm text-slate-400">
                Today&apos;s theme:{" "}
                <span className="font-semibold text-white">
                  {catalog?.daily_idea_theme_today ?? "a fresh idea"}
                </span>
                . One idea per day, free for everyone — it stays yours all day,
                and a new theme lands tomorrow.
              </p>
            )}

            {tab === "dream_journal" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-dream-lens">Lens</label>
                    <select id="mk-dream-lens" className="input" value={dreamLens}
                            onChange={(e) => setDreamLens(e.target.value)}>
                      {(catalog?.dream_lenses ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.dream_creator_lenses ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-dream-mood">How it felt</label>
                    <select id="mk-dream-mood" className="input" value={dreamMood}
                            onChange={(e) => setDreamMood(e.target.value)}>
                      {(catalog?.dream_moods ?? []).map((mo) => (
                        <option key={mo} value={mo}>{mo}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Reflection for journaling — not medical or psychological advice.
                </p>
              </div>
            )}

            {tab === "presentation" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-pres-audience">Audience</label>
                    <select id="mk-pres-audience" className="input" value={presAudience}
                            onChange={(e) => setPresAudience(e.target.value)}>
                      {(catalog?.presentation_audiences ?? []).map((a) => (
                        <option key={a} value={a}>
                          {a}
                          {(catalog?.presentation_creator_audiences ?? []).includes(a) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-pres-slides">
                      Slides{tier === "starter" ? ` (up to ${catalog?.presentation_starter_max_slides ?? 8} on Starter)` : ""}
                    </label>
                    <input id="mk-pres-slides" type="number" min={3}
                           max={catalog?.presentation_max_slides ?? 12} className="input"
                           value={presSlides}
                           onChange={(e) => setPresSlides(Math.max(3, Math.min(12, Number(e.target.value) || 6)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-pres-notes">Points to include (optional)</label>
                  <input id="mk-pres-notes" className="input" maxLength={500}
                         value={presNotes} onChange={(e) => setPresNotes(e.target.value)}
                         placeholder="e.g. mention the 41 AI makers and the daily idea (maker generations cost credits shown first, owner free)" />
                </div>
              </div>
            )}

            {tab === "social_calendar" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-social-platform">Platform</label>
                    <select id="mk-social-platform" className="input" value={platform}
                            onChange={(e) => setPlatform(e.target.value)}>
                      {(catalog?.social_platforms ?? []).map((pf) => (
                        <option key={pf} value={pf}>{pf}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-social-goal">Goal</label>
                    <select id="mk-social-goal" className="input" value={socialGoal}
                            onChange={(e) => setSocialGoal(e.target.value)}>
                      {(catalog?.social_goals ?? []).map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-social-days">
                      Days{tier === "starter" ? ` (up to ${catalog?.social_starter_max_days ?? 7} on Starter)` : ""}
                    </label>
                    <input id="mk-social-days" type="number" min={1}
                           max={catalog?.social_max_days ?? 14} className="input"
                           value={socialDays}
                           onChange={(e) => setSocialDays(Math.max(1, Math.min(14, Number(e.target.value) || 7)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is published for you. Review each draft,
                  copy it, and post it yourself when you are ready.
                </p>
              </div>
            )}


            {tab === "meal_planner" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-meal-days">
                      Days{tier === "starter" ? ` (up to ${catalog?.meal_starter_max_days ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-meal-days" type="number" min={1}
                           max={catalog?.meal_max_days ?? 7} className="input"
                           value={mealDays}
                           onChange={(e) => setMealDays(Math.max(1, Math.min(7, Number(e.target.value) || 3)))} />
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-meal-diet">Diet</label>
                    <select id="mk-meal-diet" className="input" value={diet}
                            onChange={(e) => setDiet(e.target.value)}>
                      {(catalog?.recipe_diets ?? []).map((d) => (
                        <option key={d} value={d}>
                          {d.replace("_", " ")}
                          {(catalog?.recipe_creator_diets ?? []).includes(d) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-meal-people">People</label>
                    <input id="mk-meal-people" type="number" min={1} max={12} className="input"
                           value={mealPeople}
                           onChange={(e) => setMealPeople(Math.max(1, Math.min(12, Number(e.target.value) || 2)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  General meal planning help — not medical or nutrition advice.
                </p>
              </div>
            )}

            {tab === "travel_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-travel-days">
                      Days{tier === "starter" ? ` (up to ${catalog?.travel_starter_max_days ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-travel-days" type="number" min={1}
                           max={catalog?.travel_max_days ?? 7} className="input"
                           value={travelDays}
                           onChange={(e) => setTravelDays(Math.max(1, Math.min(7, Number(e.target.value) || 3)))} />
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-travel-pace">Pace</label>
                    <select id="mk-travel-pace" className="input" value={travelPace}
                            onChange={(e) => setTravelPace(e.target.value)}>
                      {(catalog?.travel_paces ?? []).map((pa) => (
                        <option key={pa} value={pa}>
                          {pa}
                          {(catalog?.travel_creator_paces ?? []).includes(pa) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-travel-interests">Interests (optional)</label>
                  <input id="mk-travel-interests" className="input" maxLength={300}
                         value={travelInterests} onChange={(e) => setTravelInterests(e.target.value)}
                         placeholder="e.g. space, beaches, good food, kid-friendly" />
                </div>
                <p className="text-xs text-slate-500">
                  Trip ideas to verify — prices, hours, and availability are not
                  checked live and nothing is booked for you.
                </p>
              </div>
            )}

            {tab === "gift_ideas" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-gift-occasion">Occasion</label>
                    <select id="mk-gift-occasion" className="input" value={giftOccasion}
                            onChange={(e) => setGiftOccasion(e.target.value)}>
                      {(catalog?.gift_occasions ?? []).map((o) => (
                        <option key={o} value={o}>{o.replace("_", " ")}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-gift-budget">Budget</label>
                    <select id="mk-gift-budget" className="input" value={giftBudget}
                            onChange={(e) => setGiftBudget(e.target.value)}>
                      {(catalog?.gift_budgets ?? []).map((b) => (
                        <option key={b} value={b}>
                          {b.replaceAll("_", " ")}
                          {(catalog?.gift_creator_budgets ?? []).includes(b) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Ideas only — nothing is bought or ordered for you.
                </p>
              </div>
            )}

            {tab === "bedtime_story" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-bedtime-age">Age group</label>
                    <select id="mk-bedtime-age" className="input" value={bedtimeAge}
                            onChange={(e) => setBedtimeAge(e.target.value)}>
                      {(catalog?.bedtime_age_groups ?? []).map((a) => (
                        <option key={a} value={a}>{a.replace("_", " ")}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-bedtime-mood">Mood</label>
                    <select id="mk-bedtime-mood" className="input" value={bedtimeMood}
                            onChange={(e) => setBedtimeMood(e.target.value)}>
                      {(catalog?.bedtime_moods ?? []).map((mo) => (
                        <option key={mo} value={mo}>{mo}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-bedtime-length">Length</label>
                    <select id="mk-bedtime-length" className="input" value={bedtimeLength}
                            onChange={(e) => setBedtimeLength(e.target.value)}>
                      {(catalog?.bedtime_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.bedtime_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  A read-aloud text story with a calming ending — download it
                  for tonight. (No audio is generated here.)
                </p>
              </div>
            )}

            {tab === "affirmation" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-aff-theme">Theme</label>
                    <select id="mk-aff-theme" className="input" value={affTheme}
                            onChange={(e) => setAffTheme(e.target.value)}>
                      {(catalog?.affirmation_themes ?? []).map((th) => (
                        <option key={th} value={th}>{th.replace("_", " ")}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-aff-count">
                      How many{tier === "starter" ? ` (up to ${catalog?.affirmation_starter_max ?? 10} on Starter)` : ""}
                    </label>
                    <input id="mk-aff-count" type="number" min={1}
                           max={catalog?.affirmation_max ?? 30} className="input"
                           value={affCount}
                           onChange={(e) => setAffCount(Math.max(1, Math.min(30, Number(e.target.value) || 7)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Motivational affirmations for your day — not medical or
                  therapy advice.
                </p>
              </div>
            )}

            {tab === "joke" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-joke-style">Style</label>
                    <select id="mk-joke-style" className="input" value={jokeStyle}
                            onChange={(e) => setJokeStyle(e.target.value)}>
                      {(catalog?.joke_styles ?? []).map((s) => (
                        <option key={s} value={s}>
                          {s.replace("_", " ")}
                          {(catalog?.joke_creator_styles ?? []).includes(s) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-joke-count">
                      How many{tier === "starter" ? ` (up to ${catalog?.joke_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-joke-count" type="number" min={1}
                           max={catalog?.joke_max ?? 10} className="input"
                           value={jokeCount}
                           onChange={(e) => setJokeCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Every style stays clean and family-friendly — gentle
                  roasts only ever tease kindly.
                </p>
              </div>
            )}

            {tab === "cosmic_reading" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-cosmic-sign">Star sign</label>
                    <select id="mk-cosmic-sign" className="input" value={cosmicSign}
                            onChange={(e) => setCosmicSign(e.target.value)}>
                      {(catalog?.cosmic_signs ?? []).map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-cosmic-focus">Focus</label>
                    <select id="mk-cosmic-focus" className="input" value={cosmicFocus}
                            onChange={(e) => setCosmicFocus(e.target.value)}>
                      {(catalog?.cosmic_focuses ?? []).map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-cosmic-timeframe">Timeframe</label>
                    <select id="mk-cosmic-timeframe" className="input" value={cosmicTimeframe}
                            onChange={(e) => setCosmicTimeframe(e.target.value)}>
                      {(catalog?.cosmic_timeframes ?? []).map((tf) => (
                        <option key={tf} value={tf}>
                          {tf.replace("_", " ")}
                          {(catalog?.cosmic_creator_timeframes ?? []).includes(tf) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  A playful Galaxy reading — entertainment only, not a
                  prediction and not advice for real decisions.
                </p>
              </div>
            )}

            {tab === "quiz_trivia" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-quiz-difficulty">Difficulty</label>
                    <select id="mk-quiz-difficulty" className="input" value={quizDifficulty}
                            onChange={(e) => setQuizDifficulty(e.target.value)}>
                      {(catalog?.quiz_difficulties ?? []).map((d) => (
                        <option key={d} value={d}>
                          {d}
                          {(catalog?.quiz_creator_difficulties ?? []).includes(d) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-quiz-format">Format</label>
                    <select id="mk-quiz-format" className="input" value={quizFormat}
                            onChange={(e) => setQuizFormat(e.target.value)}>
                      {(catalog?.quiz_formats ?? []).map((f) => (
                        <option key={f} value={f}>
                          {f.replace("_", " ")}
                          {(catalog?.quiz_creator_formats ?? []).includes(f) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-quiz-count">
                      Questions{tier === "starter" ? ` (up to ${catalog?.quiz_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-quiz-count" type="number" min={1}
                           max={catalog?.quiz_max ?? 10} className="input"
                           value={quizCount}
                           onChange={(e) => setQuizCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Game-night trivia with the answer key at the end —
                  double-check answers before a scored game.
                </p>
              </div>
            )}

            {tab === "riddle" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-riddle-style">Style</label>
                    <select id="mk-riddle-style" className="input" value={riddleStyle}
                            onChange={(e) => setRiddleStyle(e.target.value)}>
                      {(catalog?.riddle_styles ?? []).map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, " ")}
                          {(catalog?.riddle_creator_styles ?? []).includes(s) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-riddle-count">
                      How many{tier === "starter" ? ` (up to ${catalog?.riddle_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-riddle-count" type="number" min={1}
                           max={catalog?.riddle_max ?? 10} className="input"
                           value={riddleCount}
                           onChange={(e) => setRiddleCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Answers stay at the end — ask the riddles out loud first.
                </p>
              </div>
            )}

            {tab === "speech_writer" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-speech-occasion">Occasion</label>
                    <select id="mk-speech-occasion" className="input" value={speechOccasion}
                            onChange={(e) => setSpeechOccasion(e.target.value)}>
                      {(catalog?.speech_occasions ?? []).map((o) => (
                        <option key={o} value={o}>
                          {o.replace("_", " ")}
                          {(catalog?.speech_creator_occasions ?? []).includes(o) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-speech-tone">Tone</label>
                    <select id="mk-speech-tone" className="input" value={speechTone}
                            onChange={(e) => setSpeechTone(e.target.value)}>
                      {(catalog?.speech_tones ?? []).map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-speech-length">Length</label>
                    <select id="mk-speech-length" className="input" value={speechLength}
                            onChange={(e) => setSpeechLength(e.target.value)}>
                      {(catalog?.speech_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.speech_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-speech-details">Details to weave in (optional)</label>
                  <input id="mk-speech-details" className="input" maxLength={500}
                         value={speechDetails} onChange={(e) => setSpeechDetails(e.target.value)}
                         placeholder="e.g. he taught me to fish, always tells the dragon joke" />
                </div>
                <p className="text-xs text-slate-500">
                  A ready-to-read draft — make it yours with your own
                  memories before you deliver it.
                </p>
              </div>
            )}

            {tab === "product_description" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-product-platform">Platform</label>
                    <select id="mk-product-platform" className="input" value={productPlatform}
                            onChange={(e) => setProductPlatform(e.target.value)}>
                      {(catalog?.product_platforms ?? []).map((p) => (
                        <option key={p} value={p}>
                          {p}
                          {(catalog?.product_creator_platforms ?? []).includes(p) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-product-tone">Tone</label>
                    <select id="mk-product-tone" className="input" value={productTone}
                            onChange={(e) => setProductTone(e.target.value)}>
                      {(catalog?.product_tones ?? []).map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-product-audience">Buyers (optional)</label>
                    <input id="mk-product-audience" className="input" maxLength={200}
                           value={productAudience} onChange={(e) => setProductAudience(e.target.value)}
                           placeholder="e.g. fantasy fans decorating a game room" />
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-product-features">True features (optional)</label>
                    <input id="mk-product-features" className="input" maxLength={500}
                           value={productFeatures} onChange={(e) => setProductFeatures(e.target.value)}
                           placeholder="e.g. USB powered, 7 color modes, handmade resin" />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Draft copy only — nothing is published or listed.
                  Review every claim before posting.
                </p>
              </div>
            )}

            {tab === "voice_lines" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-voice-mood">Mood</label>
                    <select id="mk-voice-mood" className="input" value={voiceMood}
                            onChange={(e) => setVoiceMood(e.target.value)}>
                      {(catalog?.voice_line_moods ?? []).map((md) => (
                        <option key={md} value={md}>
                          {md}
                          {(catalog?.voice_line_creator_moods ?? []).includes(md) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-voice-count">
                      Lines{tier === "starter" ? ` (up to ${catalog?.voice_line_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-voice-count" type="number" min={1}
                           max={catalog?.voice_line_max ?? 8} className="input"
                           value={voiceCount}
                           onChange={(e) => setVoiceCount(Math.max(1, Math.min(8, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  AI writes the lines, the real AI voice speaks them
                  into a downloadable MP3 (premade voice, not a clone).
                </p>
              </div>
            )}

            {tab === "cover_letter" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-cover-tone">Tone</label>
                    <select id="mk-cover-tone" className="input" value={coverTone}
                            onChange={(e) => setCoverTone(e.target.value)}>
                      {(catalog?.cover_letter_tones ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.cover_letter_creator_tones ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-cover-length">Length</label>
                    <select id="mk-cover-length" className="input" value={coverLength}
                            onChange={(e) => setCoverLength(e.target.value)}>
                      {(catalog?.cover_letter_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.cover_letter_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-cover-experience">Your true experience (optional)</label>
                  <input id="mk-cover-experience" className="input" maxLength={1000}
                         value={coverExperience} onChange={(e) => setCoverExperience(e.target.value)}
                         placeholder="e.g. 3 years line cook, fast on the grill, food handler card" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — nothing is sent or submitted. Review
                  every claim and add your name before using it.
                </p>
              </div>
            )}

            {tab === "email_writer" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-email-tone">Tone</label>
                    <select id="mk-email-tone" className="input" value={emailTone}
                            onChange={(e) => setEmailTone(e.target.value)}>
                      {(catalog?.email_tones ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.email_creator_tones ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-email-length">Length</label>
                    <select id="mk-email-length" className="input" value={emailLength}
                            onChange={(e) => setEmailLength(e.target.value)}>
                      {(catalog?.email_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.email_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-email-recipient">Who is it to? (optional)</label>
                  <input id="mk-email-recipient" className="input" maxLength={200}
                         value={emailRecipient} onChange={(e) => setEmailRecipient(e.target.value)}
                         placeholder="e.g. my manager at the restaurant" />
                </div>
                <p className="text-xs text-slate-500">
                  Subject lines plus a draft email — nothing is sent.
                  Review it, fill any [brackets], and send it yourself.
                </p>
              </div>
            )}

            {tab === "story_blurb" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-blurb-genre">Genre</label>
                    <select id="mk-blurb-genre" className="input" value={blurbGenre}
                            onChange={(e) => setBlurbGenre(e.target.value)}>
                      {(catalog?.story_genres ?? []).map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-blurb-style">Style</label>
                    <select id="mk-blurb-style" className="input" value={blurbStyle}
                            onChange={(e) => setBlurbStyle(e.target.value)}>
                      {(catalog?.blurb_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.blurb_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-blurb-count">
                      Title options{tier === "starter" ? ` (up to ${catalog?.blurb_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-blurb-count" type="number" min={1}
                           max={catalog?.blurb_max ?? 10} className="input"
                           value={blurbCount}
                           onChange={(e) => setBlurbCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Title options, a back-cover blurb, and a tagline —
                  pick a favorite and make it yours.
                </p>
              </div>
            )}

            {tab === "workout_playlist" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-playlist-genre">Genre</label>
                    <select id="mk-playlist-genre" className="input" value={playlistGenre}
                            onChange={(e) => setPlaylistGenre(e.target.value)}>
                      {(catalog?.playlist_genres ?? []).map((g) => (
                        <option key={g} value={g}>
                          {g.replace("_", "-")}
                          {(catalog?.playlist_creator_genres ?? []).includes(g) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-playlist-energy">Energy</label>
                    <select id="mk-playlist-energy" className="input" value={playlistEnergy}
                            onChange={(e) => setPlaylistEnergy(e.target.value)}>
                      {(catalog?.playlist_energies ?? []).map((en) => (
                        <option key={en} value={en}>
                          {en}
                          {(catalog?.playlist_creator_energies ?? []).includes(en) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-playlist-count">
                      Tracks{tier === "starter" ? ` (up to ${catalog?.playlist_starter_max ?? 10} on Starter)` : ""}
                    </label>
                    <input id="mk-playlist-count" type="number" min={1}
                           max={catalog?.playlist_max ?? 20} className="input"
                           value={playlistCount}
                           onChange={(e) => setPlaylistCount(Math.max(1, Math.min(20, Number(e.target.value) || 10)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Playlist ideas only — nothing is played, downloaded,
                  or added anywhere. Search each track in your music
                  app and check availability.
                </p>
              </div>
            )}

            {tab === "trading_card" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-card-title">Card name</label>
                    <input id="mk-card-title" className="input" maxLength={60}
                           value={titleText} onChange={(e) => setTitleText(e.target.value)}
                           placeholder="e.g. GALAXY WIZARD KNIGHT" />
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-card-power">Power line</label>
                    <input id="mk-card-power" className="input" maxLength={80}
                           value={cardPower} onChange={(e) => setCardPower(e.target.value)}
                           placeholder="e.g. Nebula Orb Blast · Power 9000" />
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-card-rarity">Rarity</label>
                    <select id="mk-card-rarity" className="input" value={cardRarity}
                            onChange={(e) => setCardRarity(e.target.value)}>
                      {(catalog?.card_rarities ?? []).map((r) => (
                        <option key={r} value={r}>
                          {r}
                          {(catalog?.card_creator_rarities ?? []).includes(r) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Portrait collectible card — the name, rarity, and
                  power line are baked into the art.
                </p>
              </div>
            )}

            {tab === "thank_you_note" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-thanks-tone">Tone</label>
                    <select id="mk-thanks-tone" className="input" value={thanksTone}
                            onChange={(e) => setThanksTone(e.target.value)}>
                      {(catalog?.thank_you_tones ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.thank_you_creator_tones ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-thanks-length">Length</label>
                    <select id="mk-thanks-length" className="input" value={thanksLength}
                            onChange={(e) => setThanksLength(e.target.value)}>
                      {(catalog?.thank_you_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.thank_you_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-thanks-recipient">Who is it for? (optional)</label>
                  <input id="mk-thanks-recipient" className="input" maxLength={200}
                         value={thanksRecipient} onChange={(e) => setThanksRecipient(e.target.value)}
                         placeholder="e.g. my neighbor Mrs. Lee" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — nothing is sent. Add a personal
                  detail, then send it yourself.
                </p>
              </div>
            )}

            {tab === "invitation" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-invite-occasion">Occasion</label>
                    <select id="mk-invite-occasion" className="input" value={inviteOccasion}
                            onChange={(e) => setInviteOccasion(e.target.value)}>
                      {(catalog?.invite_occasions ?? []).map((o) => (
                        <option key={o} value={o}>{o.replace(/_/g, " ")}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-invite-style">Style</label>
                    <select id="mk-invite-style" className="input" value={inviteStyle}
                            onChange={(e) => setInviteStyle(e.target.value)}>
                      {(catalog?.invite_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.invite_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-invite-count">
                      Wording options{tier === "starter" ? ` (up to ${catalog?.invite_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-invite-count" type="number" min={1}
                           max={catalog?.invite_max ?? 5} className="input"
                           value={inviteCount}
                           onChange={(e) => setInviteCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-invite-details">Date, place, details (optional)</label>
                  <input id="mk-invite-details" className="input" maxLength={300}
                         value={inviteDetails} onChange={(e) => setInviteDetails(e.target.value)}
                         placeholder="e.g. Saturday Dec 20, 7 PM · Starlight Hall" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft wording only — nothing is sent or printed.
                  Double-check the date, time, and place before you
                  share it. Want invitation art too? Try the Flyer Maker.
                </p>
              </div>
            )}

            {tab === "social_bio" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-bio-platform">Platform</label>
                    <select id="mk-bio-platform" className="input" value={bioPlatform}
                            onChange={(e) => setBioPlatform(e.target.value)}>
                      {(catalog?.bio_platforms ?? []).map((pf) => (
                        <option key={pf} value={pf}>
                          {pf}
                          {(catalog?.bio_creator_platforms ?? []).includes(pf) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-bio-tone">Tone</label>
                    <select id="mk-bio-tone" className="input" value={bioTone}
                            onChange={(e) => setBioTone(e.target.value)}>
                      {(catalog?.bio_tones ?? []).map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-bio-count">
                      Bio options{tier === "starter" ? ` (up to ${catalog?.bio_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-bio-count" type="number" min={1}
                           max={catalog?.bio_max ?? 10} className="input"
                           value={bioCount}
                           onChange={(e) => setBioCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Draft bios only — nothing is posted anywhere.
                  Check your platform&apos;s character limit before
                  pasting one in.
                </p>
              </div>
            )}

            {tab === "username_gen" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-username-style">Style</label>
                    <select id="mk-username-style" className="input" value={usernameStyle}
                            onChange={(e) => setUsernameStyle(e.target.value)}>
                      {(catalog?.username_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.username_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-username-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.username_starter_max ?? 10} on Starter)` : ""}
                    </label>
                    <input id="mk-username-count" type="number" min={1}
                           max={catalog?.username_max ?? 20} className="input"
                           value={usernameCount}
                           onChange={(e) => setUsernameCount(Math.max(1, Math.min(20, Number(e.target.value) || 10)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Username ideas only — availability on any platform
                  is not checked, so try your favorite and tweak it
                  if it is taken.
                </p>
              </div>
            )}

            {tab === "chapter_outline" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-outline-genre">Genre</label>
                    <select id="mk-outline-genre" className="input" value={outlineGenre}
                            onChange={(e) => setOutlineGenre(e.target.value)}>
                      {(catalog?.story_genres ?? []).map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-outline-style">Structure</label>
                    <select id="mk-outline-style" className="input" value={outlineStyle}
                            onChange={(e) => setOutlineStyle(e.target.value)}>
                      {(catalog?.outline_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st.replace(/_/g, " ")}
                          {(catalog?.outline_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-outline-count">
                      Chapters{tier === "starter" ? ` (up to ${catalog?.outline_starter_max ?? 8} on Starter)` : ""}
                    </label>
                    <input id="mk-outline-count" type="number" min={1}
                           max={catalog?.outline_max ?? 15} className="input"
                           value={outlineCount}
                           onChange={(e) => setOutlineCount(Math.max(1, Math.min(15, Number(e.target.value) || 8)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  A chapter-by-chapter outline with hooks — rename
                  chapters and move beats until it feels like your story.
                </p>
              </div>
            )}

            {tab === "dialogue_scene" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-dialogue-genre">Genre</label>
                    <select id="mk-dialogue-genre" className="input" value={dialogueGenre}
                            onChange={(e) => setDialogueGenre(e.target.value)}>
                      {(catalog?.story_genres ?? []).map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-dialogue-mood">Mood</label>
                    <select id="mk-dialogue-mood" className="input" value={dialogueMood}
                            onChange={(e) => setDialogueMood(e.target.value)}>
                      {(catalog?.dialogue_moods ?? []).map((md) => (
                        <option key={md} value={md}>
                          {md}
                          {(catalog?.dialogue_creator_moods ?? []).includes(md) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-dialogue-length">Length</label>
                    <select id="mk-dialogue-length" className="input" value={dialogueLength}
                            onChange={(e) => setDialogueLength(e.target.value)}>
                      {(catalog?.dialogue_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.dialogue_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  A draft scene with light stage directions — read
                  it aloud and tune each voice until it sounds like
                  your characters.
                </p>
              </div>
            )}

            {tab === "apology_letter" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-apology-tone">Tone</label>
                    <select id="mk-apology-tone" className="input" value={apologyTone}
                            onChange={(e) => setApologyTone(e.target.value)}>
                      {(catalog?.apology_tones ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.apology_creator_tones ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-apology-length">Length</label>
                    <select id="mk-apology-length" className="input" value={apologyLength}
                            onChange={(e) => setApologyLength(e.target.value)}>
                      {(catalog?.apology_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.apology_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-apology-recipient">Who is it for? (optional)</label>
                  <input id="mk-apology-recipient" className="input" maxLength={200}
                         value={apologyRecipient} onChange={(e) => setApologyRecipient(e.target.value)}
                         placeholder="e.g. my best friend Dana" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — nothing is sent. Put it in your own
                  words, then send it yourself.
                </p>
              </div>
            )}

            {tab === "congrats_message" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-congrats-occasion">Occasion</label>
                    <select id="mk-congrats-occasion" className="input" value={congratsOccasion}
                            onChange={(e) => setCongratsOccasion(e.target.value)}>
                      {(catalog?.congrats_occasions ?? []).map((o) => (
                        <option key={o} value={o}>
                          {o.replace(/_/g, " ")}
                          {(catalog?.congrats_creator_occasions ?? []).includes(o) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-congrats-tone">Tone</label>
                    <select id="mk-congrats-tone" className="input" value={congratsTone}
                            onChange={(e) => setCongratsTone(e.target.value)}>
                      {(catalog?.congrats_tones ?? []).map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-congrats-count">
                      Options{tier === "starter" ? ` (up to ${catalog?.congrats_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-congrats-count" type="number" min={1}
                           max={catalog?.congrats_max ?? 5} className="input"
                           value={congratsCount}
                           onChange={(e) => setCongratsCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-congrats-recipient">Who is it for? (optional)</label>
                  <input id="mk-congrats-recipient" className="input" maxLength={200}
                         value={congratsRecipient} onChange={(e) => setCongratsRecipient(e.target.value)}
                         placeholder="e.g. my sister Maya" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is sent. Add a personal
                  detail and send your favorite yourself.
                </p>
              </div>
            )}

            {tab === "welcome_message" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-welcome-audience">Audience</label>
                    <select id="mk-welcome-audience" className="input" value={welcomeAudience}
                            onChange={(e) => setWelcomeAudience(e.target.value)}>
                      {(catalog?.welcome_audiences ?? []).map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-welcome-tone">Tone</label>
                    <select id="mk-welcome-tone" className="input" value={welcomeTone}
                            onChange={(e) => setWelcomeTone(e.target.value)}>
                      {(catalog?.welcome_tones ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.welcome_creator_tones ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-welcome-count">
                      Options{tier === "starter" ? ` (up to ${catalog?.welcome_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-welcome-count" type="number" min={1}
                           max={catalog?.welcome_max ?? 5} className="input"
                           value={welcomeCount}
                           onChange={(e) => setWelcomeCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is sent or posted. Add names
                  and real details before you share one.
                </p>
              </div>
            )}

            {tab === "event_description" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-event-style">Style</label>
                    <select id="mk-event-style" className="input" value={eventStyle}
                            onChange={(e) => setEventStyle(e.target.value)}>
                      {(catalog?.event_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.event_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-event-length">Length</label>
                    <select id="mk-event-length" className="input" value={eventLength}
                            onChange={(e) => setEventLength(e.target.value)}>
                      {(catalog?.event_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.event_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-event-details">Date, place, price, details (optional)</label>
                  <input id="mk-event-details" className="input" maxLength={300}
                         value={eventDetails} onChange={(e) => setEventDetails(e.target.value)}
                         placeholder="e.g. Saturday Dec 20, 7 PM · Starlight Hall · $15" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — nothing is published or booked.
                  Double-check the date, time, place, and price
                  before you post it.
                </p>
              </div>
            )}

            {tab === "character_backstory" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-backstory-genre">Genre</label>
                    <select id="mk-backstory-genre" className="input" value={backstoryGenre}
                            onChange={(e) => setBackstoryGenre(e.target.value)}>
                      {(catalog?.story_genres ?? []).map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-backstory-style">Style</label>
                    <select id="mk-backstory-style" className="input" value={backstoryStyle}
                            onChange={(e) => setBackstoryStyle(e.target.value)}>
                      {(catalog?.backstory_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.backstory_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-backstory-length">Length</label>
                    <select id="mk-backstory-length" className="input" value={backstoryLength}
                            onChange={(e) => setBackstoryLength(e.target.value)}>
                      {(catalog?.backstory_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.backstory_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Origin, wound, gift, secret, and hook — keep the
                  parts that feel true and rewrite the rest.
                </p>
              </div>
            )}

            {tab === "world_lore" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-lore-genre">Genre</label>
                    <select id="mk-lore-genre" className="input" value={loreGenre}
                            onChange={(e) => setLoreGenre(e.target.value)}>
                      {(catalog?.story_genres ?? []).map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-lore-type">Entry type</label>
                    <select id="mk-lore-type" className="input" value={loreType}
                            onChange={(e) => setLoreType(e.target.value)}>
                      {(catalog?.lore_types ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.lore_creator_types ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-lore-style">Style</label>
                    <select id="mk-lore-style" className="input" value={loreStyle}
                            onChange={(e) => setLoreStyle(e.target.value)}>
                      {(catalog?.lore_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.lore_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  A lore entry with story hooks — bend it until it
                  fits your world&apos;s rules, then add it to your
                  story bible.
                </p>
              </div>
            )}

            {tab === "farewell_message" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-farewell-tone">Tone</label>
                    <select id="mk-farewell-tone" className="input" value={farewellTone}
                            onChange={(e) => setFarewellTone(e.target.value)}>
                      {(catalog?.farewell_tones ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.farewell_creator_tones ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-farewell-length">Length</label>
                    <select id="mk-farewell-length" className="input" value={farewellLength}
                            onChange={(e) => setFarewellLength(e.target.value)}>
                      {(catalog?.farewell_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.farewell_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-farewell-recipient">Who is it for? (optional)</label>
                  <input id="mk-farewell-recipient" className="input" maxLength={200}
                         value={farewellRecipient} onChange={(e) => setFarewellRecipient(e.target.value)}
                         placeholder="e.g. my team at the studio" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — nothing is sent. Put it in your own
                  words, then send it yourself.
                </p>
              </div>
            )}

            {tab === "get_well_message" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-getwell-tone">Tone</label>
                    <select id="mk-getwell-tone" className="input" value={getWellTone}
                            onChange={(e) => setGetWellTone(e.target.value)}>
                      {(catalog?.get_well_tones ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.get_well_creator_tones ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-getwell-count">
                      Options{tier === "starter" ? ` (up to ${catalog?.get_well_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-getwell-count" type="number" min={1}
                           max={catalog?.get_well_max ?? 5} className="input"
                           value={getWellCount}
                           onChange={(e) => setGetWellCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-getwell-recipient">Who is it for? (optional)</label>
                  <input id="mk-getwell-recipient" className="input" maxLength={200}
                         value={getWellRecipient} onChange={(e) => setGetWellRecipient(e.target.value)}
                         placeholder="e.g. my aunt Rosa" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is sent, and this is not
                  medical advice. Add a personal detail and send
                  your favorite yourself.
                </p>
              </div>
            )}

            {tab === "holiday_greeting" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-holiday-kind">Holiday</label>
                    <select id="mk-holiday-kind" className="input" value={holidayKind}
                            onChange={(e) => setHolidayKind(e.target.value)}>
                      {(catalog?.holiday_kinds ?? []).map((hd) => (
                        <option key={hd} value={hd}>
                          {hd.replace(/_/g, " ")}
                          {(catalog?.holiday_creator_kinds ?? []).includes(hd) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-holiday-tone">Tone</label>
                    <select id="mk-holiday-tone" className="input" value={holidayTone}
                            onChange={(e) => setHolidayTone(e.target.value)}>
                      {(catalog?.holiday_tones ?? []).map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-holiday-count">
                      Options{tier === "starter" ? ` (up to ${catalog?.holiday_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-holiday-count" type="number" min={1}
                           max={catalog?.holiday_max ?? 5} className="input"
                           value={holidayCount}
                           onChange={(e) => setHolidayCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-holiday-recipient">Who is it for? (optional)</label>
                  <input id="mk-holiday-recipient" className="input" maxLength={200}
                         value={holidayRecipient} onChange={(e) => setHolidayRecipient(e.target.value)}
                         placeholder="e.g. my customers and their families" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is sent. Add a personal
                  detail and send your favorite yourself.
                </p>
              </div>
            )}

            {tab === "new_year_transition" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div><label className="label" htmlFor="mk-newyear-option">Celebration</label>
                    <select id="mk-newyear-option" className="input" value={newYearOption} onChange={(e) => setNewYearOption(e.target.value)}>
                      <option value="goodbye_2026">Goodbye 2026</option>
                      <option value="welcome_2027">Welcome 2027</option>
                    </select></div>
                  <div><label className="label" htmlFor="mk-newyear-output">Make a</label>
                    <select id="mk-newyear-output" className="input" value={newYearOutput} onChange={(e) => setNewYearOutput(e.target.value)}>
                      <option value="card">Greeting card (PNG)</option>
                      <option value="clip">Transition clip (GIF)</option>
                    </select></div>
                </div>
                <div><label className="label" htmlFor="mk-newyear-recipient">Who is it for? (optional)</label>
                  <input id="mk-newyear-recipient" className="input" maxLength={200} value={newYearRecipient}
                         onChange={(e) => setNewYearRecipient(e.target.value)} placeholder="e.g. my family" /></div>
                <p className="text-xs text-slate-500">Galaxy fireworks card or clip — every result downloads. A photo of a person needs their consent first.</p>
              </div>
            )}

            {tab === "review_helper" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="mk-review-stars">Stars (1–5)</label>
                    <input id="mk-review-stars" type="number" min={1} max={5}
                           className="input" value={reviewStars}
                           onChange={(e) => setReviewStars(Math.max(1, Math.min(5, Number(e.target.value) || 5)))} />
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-review-tone">Tone</label>
                    <select id="mk-review-tone" className="input" value={reviewTone}
                            onChange={(e) => setReviewTone(e.target.value)}>
                      {(catalog?.review_tones ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.review_creator_tones ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-review-length">Length</label>
                    <select id="mk-review-length" className="input" value={reviewLength}
                            onChange={(e) => setReviewLength(e.target.value)}>
                      {(catalog?.review_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.review_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-review-experience">Your own experience (what actually happened)</label>
                  <input id="mk-review-experience" className="input" maxLength={400}
                         value={reviewExperience} onChange={(e) => setReviewExperience(e.target.value)}
                         placeholder="e.g. visited Saturday, staff were kind, the galaxy cake was fresh" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — nothing is posted. Post it only if
                  every line matches your own real experience, in
                  your own words.
                </p>
              </div>
            )}

            {tab === "faq_generator" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-faq-style">Style</label>
                    <select id="mk-faq-style" className="input" value={faqStyle}
                            onChange={(e) => setFaqStyle(e.target.value)}>
                      {(catalog?.faq_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.faq_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-faq-count">
                      Questions{tier === "starter" ? ` (up to ${catalog?.faq_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-faq-count" type="number" min={1}
                           max={catalog?.faq_max ?? 10} className="input"
                           value={faqCount}
                           onChange={(e) => setFaqCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-faq-details">True details to use (optional)</label>
                  <input id="mk-faq-details" className="input" maxLength={400}
                         value={faqDetails} onChange={(e) => setFaqDetails(e.target.value)}
                         placeholder="e.g. commissions start at $40, 2-week turnaround, order by message" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — nothing is published. Check every
                  fact, price, and policy (and fill the [brackets])
                  before you post it.
                </p>
              </div>
            )}

            {tab === "mission_statement" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-mission-style">Style</label>
                    <select id="mk-mission-style" className="input" value={missionStyle}
                            onChange={(e) => setMissionStyle(e.target.value)}>
                      {(catalog?.mission_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.mission_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-mission-count">
                      Options{tier === "starter" ? ` (up to ${catalog?.mission_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-mission-count" type="number" min={1}
                           max={catalog?.mission_max ?? 5} className="input"
                           value={missionCount}
                           onChange={(e) => setMissionCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-mission-values">Values to reflect (optional)</label>
                  <input id="mk-mission-values" className="input" maxLength={300}
                         value={missionValues} onChange={(e) => setMissionValues(e.target.value)}
                         placeholder="e.g. creativity for everyone, owner control, honest pricing" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is published. Pick a
                  favorite and sharpen it until it sounds like you.
                </p>
              </div>
            )}

            {tab === "slogan_tagline" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-slogan-style">Style</label>
                    <select id="mk-slogan-style" className="input" value={sloganStyle}
                            onChange={(e) => setSloganStyle(e.target.value)}>
                      {(catalog?.slogan_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.slogan_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-slogan-count">
                      Options{tier === "starter" ? ` (up to ${catalog?.slogan_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-slogan-count" type="number" min={1}
                           max={catalog?.slogan_max ?? 10} className="input"
                           value={sloganCount}
                           onChange={(e) => setSloganCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-slogan-audience">Who is it for? (optional)</label>
                  <input id="mk-slogan-audience" className="input" maxLength={200}
                         value={sloganAudience} onChange={(e) => setSloganAudience(e.target.value)}
                         placeholder="e.g. everyday creators and small businesses" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is published. Check your
                  favorite is not already in use before you put
                  it on anything.
                </p>
              </div>
            )}

            {tab === "birthday_message" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-birthday-tone">Tone</label>
                    <select id="mk-birthday-tone" className="input" value={birthdayTone}
                            onChange={(e) => setBirthdayTone(e.target.value)}>
                      {(catalog?.birthday_tones ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.birthday_creator_tones ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-birthday-count">
                      Options{tier === "starter" ? ` (up to ${catalog?.birthday_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-birthday-count" type="number" min={1}
                           max={catalog?.birthday_max ?? 5} className="input"
                           value={birthdayCount}
                           onChange={(e) => setBirthdayCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-birthday-recipient">Who is it for? (optional)</label>
                  <input id="mk-birthday-recipient" className="input" maxLength={200}
                         value={birthdayRecipient} onChange={(e) => setBirthdayRecipient(e.target.value)}
                         placeholder="e.g. my sister Maya" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is sent. Add a personal
                  detail and send your favorite yourself.
                </p>
              </div>
            )}

            {tab === "study_flashcards" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-flashcard-level">Level</label>
                    <select id="mk-flashcard-level" className="input" value={flashcardLevel}
                            onChange={(e) => setFlashcardLevel(e.target.value)}>
                      {(catalog?.flashcard_levels ?? []).map((lv) => (
                        <option key={lv} value={lv}>
                          {lv}
                          {(catalog?.flashcard_creator_levels ?? []).includes(lv) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-flashcard-count">
                      Cards{tier === "starter" ? ` (up to ${catalog?.flashcard_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-flashcard-count" type="number" min={1}
                           max={catalog?.flashcard_max ?? 10} className="input"
                           value={flashcardCount}
                           onChange={(e) => setFlashcardCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-flashcard-notes">Your notes to use (optional)</label>
                  <input id="mk-flashcard-notes" className="input" maxLength={400}
                         value={flashcardNotes} onChange={(e) => setFlashcardNotes(e.target.value)}
                         placeholder="e.g. Mars is the red planet; Jupiter is the largest" />
                </div>
                <p className="text-xs text-slate-500">
                  A study aid only — check every card against
                  your course material before a test.
                </p>
              </div>
            )}

            {tab === "packing_list" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-packing-style">Style</label>
                    <select id="mk-packing-style" className="input" value={packingStyle}
                            onChange={(e) => setPackingStyle(e.target.value)}>
                      {(catalog?.packing_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.packing_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-packing-days">
                      Days{tier === "starter" ? ` (up to ${catalog?.packing_starter_max_days ?? 7} on Starter)` : ""}
                    </label>
                    <input id="mk-packing-days" type="number" min={1}
                           max={catalog?.packing_max_days ?? 30} className="input"
                           value={packingDays}
                           onChange={(e) => setPackingDays(Math.max(1, Math.min(30, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-packing-details">Trip details (optional)</label>
                  <input id="mk-packing-details" className="input" maxLength={300}
                         value={packingDetails} onChange={(e) => setPackingDetails(e.target.value)}
                         placeholder="e.g. flying with two kids, hotel has a pool" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — check the weather, your
                  documents, and airline baggage rules yourself.
                </p>
              </div>
            )}

            {tab === "habit_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-habit-pace">Pace</label>
                    <select id="mk-habit-pace" className="input" value={habitPace}
                            onChange={(e) => setHabitPace(e.target.value)}>
                      {(catalog?.habit_paces ?? []).map((pc) => (
                        <option key={pc} value={pc}>
                          {pc}
                          {(catalog?.habit_creator_paces ?? []).includes(pc) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-habit-duration">Duration</label>
                    <select id="mk-habit-duration" className="input" value={habitDuration}
                            onChange={(e) => setHabitDuration(e.target.value)}>
                      {(catalog?.habit_durations ?? []).map((d) => (
                        <option key={d} value={d}>
                          {d.replace(/_/g, " ")}
                          {(catalog?.habit_creator_durations ?? []).includes(d) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-habit-routine">Your current routine (optional)</label>
                  <input id="mk-habit-routine" className="input" maxLength={300}
                         value={habitRoutine} onChange={(e) => setHabitRoutine(e.target.value)}
                         placeholder="e.g. I wake at 7 and drink coffee first" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — not medical advice. Start
                  small and skip anything that hurts.
                </p>
              </div>
            )}

            {tab === "newsletter_draft" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-newsletter-tone">Tone</label>
                    <select id="mk-newsletter-tone" className="input" value={newsletterTone}
                            onChange={(e) => setNewsletterTone(e.target.value)}>
                      {(catalog?.newsletter_tones ?? []).map((t) => (
                        <option key={t} value={t}>
                          {t}
                          {(catalog?.newsletter_creator_tones ?? []).includes(t) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-newsletter-length">Length</label>
                    <select id="mk-newsletter-length" className="input" value={newsletterLength}
                            onChange={(e) => setNewsletterLength(e.target.value)}>
                      {(catalog?.newsletter_lengths ?? []).map((l) => (
                        <option key={l} value={l}>
                          {l}
                          {(catalog?.newsletter_creator_lengths ?? []).includes(l) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-newsletter-updates">True updates to include (optional)</label>
                  <input id="mk-newsletter-updates" className="input" maxLength={400}
                         value={newsletterUpdates} onChange={(e) => setNewsletterUpdates(e.target.value)}
                         placeholder="e.g. new galaxy prints this Friday, studio open Saturday" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — nothing is sent or published.
                  Check every fact and link before you send it.
                </p>
              </div>
            )}

            {tab === "interview_prep" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-interview-level">Level</label>
                    <select id="mk-interview-level" className="input" value={interviewLevel}
                            onChange={(e) => setInterviewLevel(e.target.value)}>
                      {(catalog?.interview_levels ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.interview_creator_levels ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-interview-count">
                      Questions{tier === "starter" ? ` (up to ${catalog?.interview_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-interview-count" type="number" min={1}
                           max={catalog?.interview_max ?? 10} className="input"
                           value={interviewCount}
                           onChange={(e) => setInterviewCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-interview-background">Your background (optional)</label>
                  <input id="mk-interview-background" className="input" maxLength={300}
                         value={interviewBackground} onChange={(e) => setInterviewBackground(e.target.value)}
                         placeholder="e.g. two years in a diner kitchen, food handler card" />
                </div>
                <p className="text-xs text-slate-500">
                  Practice only — nothing is submitted. Answer from your own real experience.
                </p>
              </div>
            )}

            {tab === "pros_cons" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-pros-cons-style">Style</label>
                    <select id="mk-pros-cons-style" className="input" value={prosConsStyle}
                            onChange={(e) => setProsConsStyle(e.target.value)}>
                      {(catalog?.pros_cons_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.pros_cons_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-pros-cons-count">
                      Points per side{tier === "starter" ? ` (up to ${catalog?.pros_cons_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-pros-cons-count" type="number" min={1}
                           max={catalog?.pros_cons_max ?? 5} className="input"
                           value={prosConsCount}
                           onChange={(e) => setProsConsCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-pros-cons-context">Context (optional)</label>
                  <input id="mk-pros-cons-context" className="input" maxLength={300}
                         value={prosConsContext} onChange={(e) => setProsConsContext(e.target.value)}
                         placeholder="e.g. rent is higher but the commute is half" />
                </div>
                <p className="text-xs text-slate-500">
                  A thinking aid only — not financial, medical, or legal advice.
                </p>
              </div>
            )}

            {tab === "movie_picker" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-movie-vibe">Vibe</label>
                    <select id="mk-movie-vibe" className="input" value={movieVibe}
                            onChange={(e) => setMovieVibe(e.target.value)}>
                      {(catalog?.movie_vibes ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.movie_creator_vibes ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-movie-count">
                      Picks{tier === "starter" ? ` (up to ${catalog?.movie_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-movie-count" type="number" min={1}
                           max={catalog?.movie_max ?? 5} className="input"
                           value={movieCount}
                           onChange={(e) => setMovieCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-movie-favorites">Movies you already love (optional)</label>
                  <input id="mk-movie-favorites" className="input" maxLength={300}
                         value={movieFavorites} onChange={(e) => setMovieFavorites(e.target.value)}
                         placeholder="e.g. we love animated space adventures" />
                </div>
                <p className="text-xs text-slate-500">
                  Suggestions only — check the rating and where to watch yourself.
                </p>
              </div>
            )}

            {tab === "meeting_agenda" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-agenda-style">Style</label>
                    <select id="mk-agenda-style" className="input" value={agendaStyle}
                            onChange={(e) => setAgendaStyle(e.target.value)}>
                      {(catalog?.agenda_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.agenda_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-agenda-count">
                      Items{tier === "starter" ? ` (up to ${catalog?.agenda_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-agenda-count" type="number" min={1}
                           max={catalog?.agenda_max ?? 10} className="input"
                           value={agendaCount}
                           onChange={(e) => setAgendaCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-agenda-goals">Goals and people (optional)</label>
                  <input id="mk-agenda-goals" className="input" maxLength={300}
                         value={agendaGoals} onChange={(e) => setAgendaGoals(e.target.value)}
                         placeholder="e.g. decide Friday prints, Maya and Jordan attending" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — nothing is sent or scheduled. Fill the [brackets] and share it yourself.
                </p>
              </div>
            )}

            {tab === "elevator_pitch" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-pitch-style">Style</label>
                    <select id="mk-pitch-style" className="input" value={pitchStyle}
                            onChange={(e) => setPitchStyle(e.target.value)}>
                      {(catalog?.pitch_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.pitch_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-pitch-count">
                      Options{tier === "starter" ? ` (up to ${catalog?.pitch_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-pitch-count" type="number" min={1}
                           max={catalog?.pitch_max ?? 5} className="input"
                           value={pitchCount}
                           onChange={(e) => setPitchCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-pitch-audience">Who is it pitched to? (optional)</label>
                  <input id="mk-pitch-audience" className="input" maxLength={200}
                         value={pitchAudience} onChange={(e) => setPitchAudience(e.target.value)}
                         placeholder="e.g. everyday creators and small businesses" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is published. Check every claim before you say one out loud.
                </p>
              </div>
            )}

            {tab === "icebreaker" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-icebreaker-tone">Tone</label>
                    <select id="mk-icebreaker-tone" className="input" value={icebreakerTone}
                            onChange={(e) => setIcebreakerTone(e.target.value)}>
                      {(catalog?.icebreaker_tones ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.icebreaker_creator_tones ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-icebreaker-count">
                      Questions{tier === "starter" ? ` (up to ${catalog?.icebreaker_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-icebreaker-count" type="number" min={1}
                           max={catalog?.icebreaker_max ?? 10} className="input"
                           value={icebreakerCount}
                           onChange={(e) => setIcebreakerCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-icebreaker-setting">Setting (optional)</label>
                  <input id="mk-icebreaker-setting" className="input" maxLength={200}
                         value={icebreakerSetting} onChange={(e) => setIcebreakerSetting(e.target.value)}
                         placeholder="e.g. first Discord call, about ten people" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — keep it kind, go first yourself, and let anyone pass.
                </p>
              </div>
            )}


            {tab === "book_picker" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-book-vibe">Vibe</label>
                    <select id="mk-book-vibe" className="input" value={bookVibe}
                            onChange={(e) => setBookVibe(e.target.value)}>
                      {(catalog?.book_vibes ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.book_creator_vibes ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-book-count">
                      Picks{tier === "starter" ? ` (up to ${catalog?.book_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-book-count" type="number" min={1}
                           max={catalog?.book_max ?? 5} className="input"
                           value={bookCount}
                           onChange={(e) => setBookCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-book-favorites">Books you already love (optional)</label>
                  <input id="mk-book-favorites" className="input" maxLength={300}
                         value={bookFavorites} onChange={(e) => setBookFavorites(e.target.value)}
                         placeholder="e.g. we love cozy mysteries and space adventures" />
                </div>
                <p className="text-xs text-slate-500">
                  Suggestions only — check content notes and where to get a book yourself.
                </p>
              </div>
            )}

            {tab === "study_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-study-pace">Pace</label>
                    <select id="mk-study-pace" className="input" value={studyPace}
                            onChange={(e) => setStudyPace(e.target.value)}>
                      {(catalog?.study_paces ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.study_creator_paces ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-study-count">
                      Sessions{tier === "starter" ? ` (up to ${catalog?.study_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-study-count" type="number" min={1}
                           max={catalog?.study_max ?? 10} className="input"
                           value={studyCount}
                           onChange={(e) => setStudyCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-study-materials">Materials and deadline (optional)</label>
                  <input id="mk-study-materials" className="input" maxLength={300}
                         value={studyMaterials} onChange={(e) => setStudyMaterials(e.target.value)}
                         placeholder="e.g. textbook chapters 1-4, exam in two weeks" />
                </div>
                <p className="text-xs text-slate-500">
                  A study aid only — check it against your course material and real deadlines.
                </p>
              </div>
            )}

            {tab === "date_ideas" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-date-style">Style</label>
                    <select id="mk-date-style" className="input" value={dateStyle}
                            onChange={(e) => setDateStyle(e.target.value)}>
                      {(catalog?.date_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.date_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-date-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.date_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-date-count" type="number" min={1}
                           max={catalog?.date_max ?? 5} className="input"
                           value={dateCount}
                           onChange={(e) => setDateCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-date-details">Details (optional)</label>
                  <input id="mk-date-details" className="input" maxLength={300}
                         value={dateDetails} onChange={(e) => setDateDetails(e.target.value)}
                         placeholder="e.g. Friday evening, small budget, both love the stars" />
                </div>
                <p className="text-xs text-slate-500">
                  Suggestions only — check opening hours, prices, and booking yourself.
                </p>
              </div>
            )}

            {tab === "scavenger_hunt" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-hunt-style">Style</label>
                    <select id="mk-hunt-style" className="input" value={huntStyle}
                            onChange={(e) => setHuntStyle(e.target.value)}>
                      {(catalog?.hunt_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.hunt_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-hunt-count">
                      Clues{tier === "starter" ? ` (up to ${catalog?.hunt_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-hunt-count" type="number" min={1}
                           max={catalog?.hunt_max ?? 10} className="input"
                           value={huntCount}
                           onChange={(e) => setHuntCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-hunt-group">Who is playing? (optional)</label>
                  <input id="mk-hunt-group" className="input" maxLength={200}
                         value={huntGroup} onChange={(e) => setHuntGroup(e.target.value)}
                         placeholder="e.g. my kids, ages 7 and 10, with two friends" />
                </div>
                <p className="text-xs text-slate-500">
                  A draft only — stay in safe, allowed areas, no trespassing, take nothing.
                </p>
              </div>
            )}

            {tab === "magic_spell" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-spell-school">School</label>
                    <select id="mk-spell-school" className="input" value={spellSchool}
                            onChange={(e) => setSpellSchool(e.target.value)}>
                      {(catalog?.spell_schools ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.spell_creator_schools ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-spell-count">
                      Spells{tier === "starter" ? ` (up to ${catalog?.spell_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-spell-count" type="number" min={1}
                           max={catalog?.spell_max ?? 5} className="input"
                           value={spellCount}
                           onChange={(e) => setSpellCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-spell-effect">What should the magic do? (optional)</label>
                  <input id="mk-spell-effect" className="input" maxLength={200}
                         value={spellEffect} onChange={(e) => setSpellEffect(e.target.value)}
                         placeholder="e.g. shield friends with starlight, but only at night" />
                </div>
                <p className="text-xs text-slate-500">
                  Fictional spells for stories and games only — invented names and words.
                </p>
              </div>
            )}

            {tab === "ad_copy" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-ad-tone">Tone</label>
                    <select id="mk-ad-tone" className="input" value={adTone}
                            onChange={(e) => setAdTone(e.target.value)}>
                      {(catalog?.ad_tones ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.ad_creator_tones ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-ad-count">
                      Options{tier === "starter" ? ` (up to ${catalog?.ad_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-ad-count" type="number" min={1}
                           max={catalog?.ad_max ?? 5} className="input"
                           value={adCount}
                           onChange={(e) => setAdCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-ad-audience">Who is it for? (optional)</label>
                  <input id="mk-ad-audience" className="input" maxLength={200}
                         value={adAudience} onChange={(e) => setAdAudience(e.target.value)}
                         placeholder="e.g. everyday creators and small businesses" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is published. Check every claim before you run one.
                </p>
              </div>
            )}


            {tab === "magic_item" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-item-rarity">Rarity</label>
                    <select id="mk-item-rarity" className="input" value={itemRarity}
                            onChange={(e) => setItemRarity(e.target.value)}>
                      {(catalog?.item_rarities ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.item_creator_rarities ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-item-rarity-count">
                      Items{tier === "starter" ? ` (up to ${catalog?.item_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-item-rarity-count" type="number" min={1}
                           max={catalog?.item_max ?? 5} className="input"
                           value={itemCount}
                           onChange={(e) => setItemCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-item-power">What should the items help with? (optional)</label>
                  <input id="mk-item-power" className="input" maxLength={200}
                         value={itemPower} onChange={(e) => setItemPower(e.target.value)}
                         placeholder="e.g. shield friends with starlight, but only at night" />
                </div>
                <p className="text-xs text-slate-500">
                  Fictional magic items for stories and games only — invented names and powers.
                </p>
              </div>
            )}

            {tab === "video_script" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-video-format">Format</label>
                    <select id="mk-video-format" className="input" value={videoFormat}
                            onChange={(e) => setVideoFormat(e.target.value)}>
                      {(catalog?.video_formats ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.video_creator_formats ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-video-format-count">
                      Sections{tier === "starter" ? ` (up to ${catalog?.video_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-video-format-count" type="number" min={1}
                           max={catalog?.video_max ?? 10} className="input"
                           value={videoCount}
                           onChange={(e) => setVideoCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-video-audience">Who is it for? (optional)</label>
                  <input id="mk-video-audience" className="input" maxLength={200}
                         value={videoAudience} onChange={(e) => setVideoAudience(e.target.value)}
                         placeholder="e.g. beginners who love galaxy art" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is posted. Check every claim before you film or publish.
                </p>
              </div>
            )}

            {tab === "podcast_outline" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-podcast-style">Style</label>
                    <select id="mk-podcast-style" className="input" value={podcastStyle}
                            onChange={(e) => setPodcastStyle(e.target.value)}>
                      {(catalog?.podcast_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.podcast_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-podcast-style-count">
                      Segments{tier === "starter" ? ` (up to ${catalog?.podcast_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-podcast-style-count" type="number" min={1}
                           max={catalog?.podcast_max ?? 10} className="input"
                           value={podcastCount}
                           onChange={(e) => setPodcastCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-podcast-audience">Who is it for? (optional)</label>
                  <input id="mk-podcast-audience" className="input" maxLength={200}
                         value={podcastAudience} onChange={(e) => setPodcastAudience(e.target.value)}
                         placeholder="e.g. everyday creators starting with AI" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is recorded or published. Check facts and get guest permission.
                </p>
              </div>
            )}

            {tab === "journal_prompts" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-journal-style">Style</label>
                    <select id="mk-journal-style" className="input" value={journalStyle}
                            onChange={(e) => setJournalStyle(e.target.value)}>
                      {(catalog?.journal_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.journal_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-journal-style-count">
                      Prompts{tier === "starter" ? ` (up to ${catalog?.journal_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-journal-style-count" type="number" min={1}
                           max={catalog?.journal_max ?? 10} className="input"
                           value={journalCount}
                           onChange={(e) => setJournalCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-journal-focus">Focus (optional)</label>
                  <input id="mk-journal-focus" className="input" maxLength={200}
                         value={journalFocus} onChange={(e) => setJournalFocus(e.target.value)}
                         placeholder="e.g. small wins and what I am learning" />
                </div>
                <p className="text-xs text-slate-500">
                  Writing starters for reflection — not therapy or medical advice.
                </p>
              </div>
            )}

            {tab === "lesson_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-lesson-style">Style</label>
                    <select id="mk-lesson-style" className="input" value={lessonStyle}
                            onChange={(e) => setLessonStyle(e.target.value)}>
                      {(catalog?.lesson_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.lesson_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-lesson-style-count">
                      Activities{tier === "starter" ? ` (up to ${catalog?.lesson_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-lesson-style-count" type="number" min={1}
                           max={catalog?.lesson_max ?? 10} className="input"
                           value={lessonCount}
                           onChange={(e) => setLessonCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-lesson-learners">Who are the learners? (optional)</label>
                  <input id="mk-lesson-learners" className="input" maxLength={200}
                         value={lessonLearners} onChange={(e) => setLessonLearners(e.target.value)}
                         placeholder="e.g. kids ages 8-10, 45 minute class" />
                </div>
                <p className="text-xs text-slate-500">
                  A teaching aid only — check it against your curriculum and learners' needs.
                </p>
              </div>
            )}

            {tab === "quest_maker" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-quest-style">Style</label>
                    <select id="mk-quest-style" className="input" value={questStyle}
                            onChange={(e) => setQuestStyle(e.target.value)}>
                      {(catalog?.quest_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.quest_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-quest-style-count">
                      Quests{tier === "starter" ? ` (up to ${catalog?.quest_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-quest-style-count" type="number" min={1}
                           max={catalog?.quest_max ?? 5} className="input"
                           value={questCount}
                           onChange={(e) => setQuestCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-quest-world">The world (optional)</label>
                  <input id="mk-quest-world" className="input" maxLength={200}
                         value={questWorld} onChange={(e) => setQuestWorld(e.target.value)}
                         placeholder="e.g. a floating kingdom above a violet ocean" />
                </div>
                <p className="text-xs text-slate-500">
                  Fictional quests for stories and games only — invented goals and rewards.
                </p>
              </div>
            )}

            {tab === "press_release" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-press-tone">Tone</label>
                    <select id="mk-press-tone" className="input" value={pressTone}
                            onChange={(e) => setPressTone(e.target.value)}>
                      {(catalog?.press_tones ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.press_creator_tones ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-press-tone-count">
                      Paragraphs{tier === "starter" ? ` (up to ${catalog?.press_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-press-tone-count" type="number" min={1}
                           max={catalog?.press_max ?? 5} className="input"
                           value={pressCount}
                           onChange={(e) => setPressCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-press-audience">Who is it for? (optional)</label>
                  <input id="mk-press-audience" className="input" maxLength={200}
                         value={pressAudience} onChange={(e) => setPressAudience(e.target.value)}
                         placeholder="e.g. local creators and small businesses" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is sent or published. Check every fact before you share it.
                </p>
              </div>
            )}

            {tab === "debate_prep" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-debate-style">Style</label>
                    <select id="mk-debate-style" className="input" value={debateStyle}
                            onChange={(e) => setDebateStyle(e.target.value)}>
                      {(catalog?.debate_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.debate_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-debate-style-count">
                      Points{tier === "starter" ? ` (up to ${catalog?.debate_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-debate-style-count" type="number" min={1}
                           max={catalog?.debate_max ?? 10} className="input"
                           value={debateCount}
                           onChange={(e) => setDebateCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-debate-position">Your position (optional)</label>
                  <input id="mk-debate-position" className="input" maxLength={200}
                         value={debatePosition} onChange={(e) => setDebatePosition(e.target.value)}
                         placeholder="e.g. yes, later starts help teens sleep" />
                </div>
                <p className="text-xs text-slate-500">
                  A practice aid only — check every fact and keep the debate respectful.
                </p>
              </div>
            )}

            {tab === "wedding_vows" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-vows-style">Style</label>
                    <select id="mk-vows-style" className="input" value={vowsStyle}
                            onChange={(e) => setVowsStyle(e.target.value)}>
                      {(catalog?.vows_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.vows_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-vows-style-count">
                      Options{tier === "starter" ? ` (up to ${catalog?.vows_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-vows-style-count" type="number" min={1}
                           max={catalog?.vows_max ?? 5} className="input"
                           value={vowsCount}
                           onChange={(e) => setVowsCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-vows-story">Your story (optional)</label>
                  <input id="mk-vows-story" className="input" maxLength={200}
                         value={vowsStory} onChange={(e) => setVowsStory(e.target.value)}
                         placeholder="e.g. met at a galaxy art show, love stargazing" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — make them your own and only promise what you mean.
                </p>
              </div>
            )}

            {tab === "garden_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-garden-style">Style</label>
                    <select id="mk-garden-style" className="input" value={gardenStyle}
                            onChange={(e) => setGardenStyle(e.target.value)}>
                      {(catalog?.garden_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.garden_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-garden-style-count">
                      Plants{tier === "starter" ? ` (up to ${catalog?.garden_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-garden-style-count" type="number" min={1}
                           max={catalog?.garden_max ?? 10} className="input"
                           value={gardenCount}
                           onChange={(e) => setGardenCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-garden-climate">Climate and season (optional)</label>
                  <input id="mk-garden-climate" className="input" maxLength={200}
                         value={gardenClimate} onChange={(e) => setGardenClimate(e.target.value)}
                         placeholder="e.g. warm spring, last frost in April" />
                </div>
                <p className="text-xs text-slate-500">
                  Ideas only — nothing was ordered. Check local frost dates and plant safety.
                </p>
              </div>
            )}

            {tab === "comic_script" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-comicScript-style">Style</label>
                    <select id="mk-comicScript-style" className="input" value={comicScriptStyle}
                            onChange={(e) => setComicScriptStyle(e.target.value)}>
                      {(catalog?.comic_script_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.comic_script_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-comicScript-style-count">
                      Panels{tier === "starter" ? ` (up to ${catalog?.comic_script_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-comicScript-style-count" type="number" min={1}
                           max={catalog?.comic_script_max ?? 10} className="input"
                           value={comicScriptCount}
                           onChange={(e) => setComicScriptCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-comicScript-world">The world (optional)</label>
                  <input id="mk-comicScript-world" className="input" maxLength={200}
                         value={comicScriptWorld} onChange={(e) => setComicScriptWorld(e.target.value)}
                         placeholder="e.g. a floating kingdom above a violet ocean" />
                </div>
                <p className="text-xs text-slate-500">
                  Fictional script draft only — invented panels and dialogue.
                </p>
              </div>
            )}

            {tab === "vocabulary_builder" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-vocab-style">Style</label>
                    <select id="mk-vocab-style" className="input" value={vocabStyle}
                            onChange={(e) => setVocabStyle(e.target.value)}>
                      {(catalog?.vocab_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.vocab_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-vocab-style-count">
                      Words{tier === "starter" ? ` (up to ${catalog?.vocab_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-vocab-style-count" type="number" min={1}
                           max={catalog?.vocab_max ?? 10} className="input"
                           value={vocabCount}
                           onChange={(e) => setVocabCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-vocab-focus">Focus (optional)</label>
                  <input id="mk-vocab-focus" className="input" maxLength={200}
                         value={vocabFocus} onChange={(e) => setVocabFocus(e.target.value)}
                         placeholder="e.g. words for describing stars and planets" />
                </div>
                <p className="text-xs text-slate-500">
                  A study aid only — check meanings and spellings in a dictionary.
                </p>
              </div>
            )}


            {tab === "grant_proposal" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-grant-style">Style</label>
                    <select id="mk-grant-style" className="input" value={grantStyle}
                            onChange={(e) => setGrantStyle(e.target.value)}>
                      {(catalog?.grant_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.grant_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-grant-style-count">
                      Sections{tier === "starter" ? ` (up to ${catalog?.grant_starter_max ?? 3} on Starter)` : ""}
                    </label>
                    <input id="mk-grant-style-count" type="number" min={1}
                           max={catalog?.grant_max ?? 5} className="input"
                           value={grantCount}
                           onChange={(e) => setGrantCount(Math.max(1, Math.min(5, Number(e.target.value) || 3)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-grant-opt">Who is it for? (optional)</label>
                  <input id="mk-grant-opt" className="input" maxLength={200}
                         value={grantFunder} onChange={(e) => setGrantFunder(e.target.value)}
                         placeholder="e.g. a local community arts foundation" />
                </div>
                <p className="text-xs text-slate-500">
                  Drafts only — nothing is submitted. Check eligibility, deadlines, and every figure.
                </p>
              </div>
            )}

            {tab === "book_club" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-bookClub-style">Style</label>
                    <select id="mk-bookClub-style" className="input" value={bookClubStyle}
                            onChange={(e) => setBookClubStyle(e.target.value)}>
                      {(catalog?.book_club_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.book_club_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-bookClub-style-count">
                      Questions{tier === "starter" ? ` (up to ${catalog?.book_club_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-bookClub-style-count" type="number" min={1}
                           max={catalog?.book_club_max ?? 10} className="input"
                           value={bookClubCount}
                           onChange={(e) => setBookClubCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-bookClub-opt">Your group (optional)</label>
                  <input id="mk-bookClub-opt" className="input" maxLength={200}
                         value={bookClubGroup} onChange={(e) => setBookClubGroup(e.target.value)}
                         placeholder="e.g. six friends meeting monthly" />
                </div>
                <p className="text-xs text-slate-500">
                  Discussion draft only — questions may contain spoilers, share them after reading.
                </p>
              </div>
            )}

            {tab === "pet_care_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-petCare-style">Style</label>
                    <select id="mk-petCare-style" className="input" value={petCareStyle}
                            onChange={(e) => setPetCareStyle(e.target.value)}>
                      {(catalog?.pet_care_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.pet_care_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-petCare-style-count">
                      Care tasks{tier === "starter" ? ` (up to ${catalog?.pet_care_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-petCare-style-count" type="number" min={1}
                           max={catalog?.pet_care_max ?? 10} className="input"
                           value={petCareCount}
                           onChange={(e) => setPetCareCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-petCare-opt">Special needs (optional)</label>
                  <input id="mk-petCare-opt" className="input" maxLength={200}
                         value={petCareNeeds} onChange={(e) => setPetCareNeeds(e.target.value)}
                         placeholder="e.g. shy with strangers, loves morning walks" />
                </div>
                <p className="text-xs text-slate-500">
                  General care ideas only — this is not vet advice. Ask a vet about health and food.
                </p>
              </div>
            )}

            {tab === "puzzle_maker" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-puzzle-style">Style</label>
                    <select id="mk-puzzle-style" className="input" value={puzzleStyle}
                            onChange={(e) => setPuzzleStyle(e.target.value)}>
                      {(catalog?.puzzle_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.puzzle_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-puzzle-style-count">
                      Puzzles{tier === "starter" ? ` (up to ${catalog?.puzzle_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-puzzle-style-count" type="number" min={1}
                           max={catalog?.puzzle_max ?? 10} className="input"
                           value={puzzleCount}
                           onChange={(e) => setPuzzleCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-puzzle-opt">Who are they for? (optional)</label>
                  <input id="mk-puzzle-opt" className="input" maxLength={200}
                         value={puzzleAudience} onChange={(e) => setPuzzleAudience(e.target.value)}
                         placeholder="e.g. family game night, ages 8 and up" />
                </div>
                <p className="text-xs text-slate-500">
                  Puzzle draft only — check every answer before you share them.
                </p>
              </div>
            )}

            {tab === "tongue_twister" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-tongue-style">Style</label>
                    <select id="mk-tongue-style" className="input" value={tongueStyle}
                            onChange={(e) => setTongueStyle(e.target.value)}>
                      {(catalog?.tongue_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.tongue_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-tongue-style-count">
                      Twisters{tier === "starter" ? ` (up to ${catalog?.tongue_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-tongue-style-count" type="number" min={1}
                           max={catalog?.tongue_max ?? 10} className="input"
                           value={tongueCount}
                           onChange={(e) => setTongueCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-tongue-opt">Who are they for? (optional)</label>
                  <input id="mk-tongue-opt" className="input" maxLength={200}
                         value={tongueAudience} onChange={(e) => setTongueAudience(e.target.value)}
                         placeholder="e.g. kids practicing the letter S" />
                </div>
                <p className="text-xs text-slate-500">
                  Clean practice lines only — start slowly, then speed up gently.
                </p>
              </div>
            )}

            {tab === "time_capsule" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-capsule-style">Style</label>
                    <select id="mk-capsule-style" className="input" value={capsuleStyle}
                            onChange={(e) => setCapsuleStyle(e.target.value)}>
                      {(catalog?.capsule_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.capsule_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-capsule-style-count">
                      Items{tier === "starter" ? ` (up to ${catalog?.capsule_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-capsule-style-count" type="number" min={1}
                           max={catalog?.capsule_max ?? 10} className="input"
                           value={capsuleCount}
                           onChange={(e) => setCapsuleCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-capsule-opt">Memories to include (optional)</label>
                  <input id="mk-capsule-opt" className="input" maxLength={200}
                         value={capsuleMemories} onChange={(e) => setCapsuleMemories(e.target.value)}
                         placeholder="e.g. first day of school, our galaxy art show" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft list only — nothing was stored or sealed. Keep keepsakes safe and dry.
                </p>
              </div>
            )}

            {tab === "bucket_list" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-bucket-style">Style</label>
                    <select id="mk-bucket-style" className="input" value={bucketStyle}
                            onChange={(e) => setBucketStyle(e.target.value)}>
                      {(catalog?.bucket_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.bucket_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-bucket-style-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.bucket_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-bucket-style-count" type="number" min={1}
                           max={catalog?.bucket_max ?? 10} className="input"
                           value={bucketCount}
                           onChange={(e) => setBucketCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-bucket-opt">Timeframe (optional)</label>
                  <input id="mk-bucket-opt" className="input" maxLength={200}
                         value={bucketTimeframe} onChange={(e) => setBucketTimeframe(e.target.value)}
                         placeholder="e.g. this year, before I turn 40" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — nothing was booked. Check safety, costs, seasons, and availability yourself.
                </p>
              </div>
            )}

            {tab === "meditation" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-meditation-style">Style</label>
                    <select id="mk-meditation-style" className="input" value={meditationStyle}
                            onChange={(e) => setMeditationStyle(e.target.value)}>
                      {(catalog?.meditation_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.meditation_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-meditation-style-count">
                      Steps{tier === "starter" ? ` (up to ${catalog?.meditation_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-meditation-style-count" type="number" min={1}
                           max={catalog?.meditation_max ?? 10} className="input"
                           value={meditationCount}
                           onChange={(e) => setMeditationCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-meditation-opt">Setting (optional)</label>
                  <input id="mk-meditation-opt" className="input" maxLength={200}
                         value={meditationSetting} onChange={(e) => setMeditationSetting(e.target.value)}
                         placeholder="e.g. a quiet beach at sunset" />
                </div>
                <p className="text-xs text-slate-500">
                  Relaxation script only — not medical care or therapy. Stop if uncomfortable; never while driving.
                </p>
              </div>
            )}

            {tab === "magic_trick" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-trick-style">Style</label>
                    <select id="mk-trick-style" className="input" value={trickStyle}
                            onChange={(e) => setTrickStyle(e.target.value)}>
                      {(catalog?.trick_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.trick_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-trick-style-count">
                      Tricks{tier === "starter" ? ` (up to ${catalog?.trick_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-trick-style-count" type="number" min={1}
                           max={catalog?.trick_max ?? 10} className="input"
                           value={trickCount}
                           onChange={(e) => setTrickCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-trick-opt">Who are they for? (optional)</label>
                  <input id="mk-trick-opt" className="input" maxLength={200}
                         value={trickAudience} onChange={(e) => setTrickAudience(e.target.value)}
                         placeholder="e.g. kids at a birthday party" />
                </div>
                <p className="text-xs text-slate-500">
                  Safe props only — practice first, and never use tricks to cheat or scare anyone.
                </p>
              </div>
            )}

            {tab === "board_game" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-board-style">Style</label>
                    <select id="mk-board-style" className="input" value={boardStyle}
                            onChange={(e) => setBoardStyle(e.target.value)}>
                      {(catalog?.board_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.board_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-board-style-count">
                      Elements{tier === "starter" ? ` (up to ${catalog?.board_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-board-style-count" type="number" min={1}
                           max={catalog?.board_max ?? 10} className="input"
                           value={boardCount}
                           onChange={(e) => setBoardCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-board-opt">Players (optional)</label>
                  <input id="mk-board-opt" className="input" maxLength={200}
                         value={boardPlayers} onChange={(e) => setBoardPlayers(e.target.value)}
                         placeholder="e.g. 2-4 players, ages 8 and up" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft rules only — playtest and adjust for balance and age safety.
                </p>
              </div>
            )}

            {tab === "hashtag_gen" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-hashtag-style">Style</label>
                    <select id="mk-hashtag-style" className="input" value={hashtagStyle}
                            onChange={(e) => setHashtagStyle(e.target.value)}>
                      {(catalog?.hashtag_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.hashtag_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-hashtag-style-count">
                      Hashtags{tier === "starter" ? ` (up to ${catalog?.hashtag_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-hashtag-style-count" type="number" min={1}
                           max={catalog?.hashtag_max ?? 10} className="input"
                           value={hashtagCount}
                           onChange={(e) => setHashtagCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-hashtag-opt">Platform (optional)</label>
                  <input id="mk-hashtag-opt" className="input" maxLength={200}
                         value={hashtagPlatform} onChange={(e) => setHashtagPlatform(e.target.value)}
                         placeholder="e.g. Instagram, TikTok" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — nothing was posted. Check each tag and the platform rules yourself.
                </p>
              </div>
            )}

            {tab === "fundraiser" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-fundraiser-style">Style</label>
                    <select id="mk-fundraiser-style" className="input" value={fundraiserStyle}
                            onChange={(e) => setFundraiserStyle(e.target.value)}>
                      {(catalog?.fundraiser_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.fundraiser_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-fundraiser-style-count">
                      Steps{tier === "starter" ? ` (up to ${catalog?.fundraiser_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-fundraiser-style-count" type="number" min={1}
                           max={catalog?.fundraiser_max ?? 10} className="input"
                           value={fundraiserCount}
                           onChange={(e) => setFundraiserCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-fundraiser-opt">Goal (optional)</label>
                  <input id="mk-fundraiser-opt" className="input" maxLength={200}
                         value={fundraiserGoal} onChange={(e) => setFundraiserGoal(e.target.value)}
                         placeholder="e.g. stock the art room for a year" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — nothing was launched and no money was collected. Check local charity rules and permits.
                </p>
              </div>
            )}

{tab === "business_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-business_plan-style">Style</label>
                    <select id="mk-business_plan-style" className="input" value={bizPlanStyle}
                            onChange={(e) => setBizPlanStyle(e.target.value)}>
                      {(catalog?.business_plan_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.business_plan_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-business_plan-count">
                      Sections{tier === "starter" ? ` (up to ${catalog?.business_plan_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-business_plan-count" type="number" min={1}
                           max={catalog?.business_plan_max ?? 10} className="input"
                           value={bizPlanCount}
                           onChange={(e) => setBizPlanCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-business_plan-opt">Audience (optional)</label>
                  <input id="mk-business_plan-opt" className="input" maxLength={200}
                         value={bizPlanAudience} onChange={(e) => setBizPlanAudience(e.target.value)}
                         placeholder="e.g. galaxy art fans and gift shoppers" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — not financial or legal advice. Check licenses, taxes, and real costs yourself.
                </p>
              </div>
            )}

            {tab === "coding_challenge" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-coding_challenge-style">Style</label>
                    <select id="mk-coding_challenge-style" className="input" value={codingStyle}
                            onChange={(e) => setCodingStyle(e.target.value)}>
                      {(catalog?.coding_challenge_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.coding_challenge_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-coding_challenge-count">
                      Challenges{tier === "starter" ? ` (up to ${catalog?.coding_challenge_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-coding_challenge-count" type="number" min={1}
                           max={catalog?.coding_challenge_max ?? 10} className="input"
                           value={codingCount}
                           onChange={(e) => setCodingCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-coding_challenge-opt">Level (optional)</label>
                  <input id="mk-coding_challenge-opt" className="input" maxLength={200}
                         value={codingLevel} onChange={(e) => setCodingLevel(e.target.value)}
                         placeholder="e.g. beginner, knows variables and loops" />
                </div>
                <p className="text-xs text-slate-500">
                  Practice draft — run code safely in your own sandbox and check every solution yourself.
                </p>
              </div>
            )}

            {tab === "phrasebook" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-phrasebook-style">Style</label>
                    <select id="mk-phrasebook-style" className="input" value={phrasebookStyle}
                            onChange={(e) => setPhrasebookStyle(e.target.value)}>
                      {(catalog?.phrasebook_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.phrasebook_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-phrasebook-count">
                      Phrases{tier === "starter" ? ` (up to ${catalog?.phrasebook_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-phrasebook-count" type="number" min={1}
                           max={catalog?.phrasebook_max ?? 10} className="input"
                           value={phrasebookCount}
                           onChange={(e) => setPhrasebookCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-phrasebook-opt">Situation (optional)</label>
                  <input id="mk-phrasebook-opt" className="input" maxLength={200}
                         value={phrasebookSituation} onChange={(e) => setPhrasebookSituation(e.target.value)}
                         placeholder="e.g. ordering food and asking directions" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — translations can err. Check each phrase with a dictionary or native speaker.
                </p>
              </div>
            )}

            {tab === "science_experiment" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-science_experiment-style">Style</label>
                    <select id="mk-science_experiment-style" className="input" value={scienceStyle}
                            onChange={(e) => setScienceStyle(e.target.value)}>
                      {(catalog?.science_experiment_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.science_experiment_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-science_experiment-count">
                      Experiments{tier === "starter" ? ` (up to ${catalog?.science_experiment_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-science_experiment-count" type="number" min={1}
                           max={catalog?.science_experiment_max ?? 10} className="input"
                           value={scienceCount}
                           onChange={(e) => setScienceCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-science_experiment-opt">Age group (optional)</label>
                  <input id="mk-science_experiment-opt" className="input" maxLength={200}
                         value={scienceAge} onChange={(e) => setScienceAge(e.target.value)}
                         placeholder="e.g. ages 7 to 10" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — adult supervision required, safe materials only. Stop if anything feels unsafe.
                </p>
              </div>
            )}

            {tab === "art_challenge" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-art_challenge-style">Style</label>
                    <select id="mk-art_challenge-style" className="input" value={artChallengeStyle}
                            onChange={(e) => setArtChallengeStyle(e.target.value)}>
                      {(catalog?.art_challenge_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.art_challenge_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-art_challenge-count">
                      Challenges{tier === "starter" ? ` (up to ${catalog?.art_challenge_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-art_challenge-count" type="number" min={1}
                           max={catalog?.art_challenge_max ?? 10} className="input"
                           value={artChallengeCount}
                           onChange={(e) => setArtChallengeCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-art_challenge-opt">Medium (optional)</label>
                  <input id="mk-art_challenge-opt" className="input" maxLength={200}
                         value={artChallengeMedium} onChange={(e) => setArtChallengeMedium(e.target.value)}
                         placeholder="e.g. colored pencils and markers" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft prompts — use safe materials and make original work of your own.
                </p>
              </div>
            )}

            {tab === "dance_routine" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-dance_routine-style">Style</label>
                    <select id="mk-dance_routine-style" className="input" value={danceStyle}
                            onChange={(e) => setDanceStyle(e.target.value)}>
                      {(catalog?.dance_routine_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.dance_routine_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-dance_routine-count">
                      Steps{tier === "starter" ? ` (up to ${catalog?.dance_routine_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-dance_routine-count" type="number" min={1}
                           max={catalog?.dance_routine_max ?? 10} className="input"
                           value={danceCount}
                           onChange={(e) => setDanceCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-dance_routine-opt">Music (optional)</label>
                  <input id="mk-dance_routine-opt" className="input" maxLength={200}
                         value={danceMusic} onChange={(e) => setDanceMusic(e.target.value)}
                         placeholder="e.g. upbeat pop with a strong beat" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft routine — warm up first, clear your space, wear safe shoes, stop if anything hurts.
                </p>
              </div>
            )}

            {tab === "craft_project" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-craft_project-style">Style</label>
                    <select id="mk-craft_project-style" className="input" value={craftStyle}
                            onChange={(e) => setCraftStyle(e.target.value)}>
                      {(catalog?.craft_project_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.craft_project_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-craft_project-count">
                      Projects{tier === "starter" ? ` (up to ${catalog?.craft_project_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-craft_project-count" type="number" min={1}
                           max={catalog?.craft_project_max ?? 10} className="input"
                           value={craftCount}
                           onChange={(e) => setCraftCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-craft_project-opt">Materials (optional)</label>
                  <input id="mk-craft_project-opt" className="input" maxLength={200}
                         value={craftMaterials} onChange={(e) => setCraftMaterials(e.target.value)}
                         placeholder="e.g. cardboard, paint, and glue" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — use safe tools, get adult help for anything sharp or hot.
                </p>
              </div>
            )}

            {tab === "superhero" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-superhero-style">Style</label>
                    <select id="mk-superhero-style" className="input" value={heroStyle}
                            onChange={(e) => setHeroStyle(e.target.value)}>
                      {(catalog?.superhero_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.superhero_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-superhero-count">
                      Powers{tier === "starter" ? ` (up to ${catalog?.superhero_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-superhero-count" type="number" min={1}
                           max={catalog?.superhero_max ?? 10} className="input"
                           value={heroCount}
                           onChange={(e) => setHeroCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-superhero-opt">City / setting (optional)</label>
                  <input id="mk-superhero-opt" className="input" maxLength={200}
                         value={heroCity} onChange={(e) => setHeroCity(e.target.value)}
                         placeholder="e.g. a floating city above the clouds" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — a fictional hero of your own. Copy no existing character.
                </p>
              </div>
            )}

            {tab === "mocktail" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-mocktail-style">Style</label>
                    <select id="mk-mocktail-style" className="input" value={mocktailStyle}
                            onChange={(e) => setMocktailStyle(e.target.value)}>
                      {(catalog?.mocktail_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.mocktail_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-mocktail-count">
                      Recipes{tier === "starter" ? ` (up to ${catalog?.mocktail_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-mocktail-count" type="number" min={1}
                           max={catalog?.mocktail_max ?? 10} className="input"
                           value={mocktailCount}
                           onChange={(e) => setMocktailCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-mocktail-opt">Occasion (optional)</label>
                  <input id="mk-mocktail-opt" className="input" maxLength={200}
                         value={mocktailOccasion} onChange={(e) => setMocktailOccasion(e.target.value)}
                         placeholder="e.g. a galaxy birthday party" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — alcohol-free recipes. Check allergies and wash fresh fruit.
                </p>
              </div>
            )}

            {tab === "fortune_cookie" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-fortune_cookie-style">Style</label>
                    <select id="mk-fortune_cookie-style" className="input" value={fortuneStyle}
                            onChange={(e) => setFortuneStyle(e.target.value)}>
                      {(catalog?.fortune_cookie_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.fortune_cookie_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-fortune_cookie-count">
                      Fortunes{tier === "starter" ? ` (up to ${catalog?.fortune_cookie_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-fortune_cookie-count" type="number" min={1}
                           max={catalog?.fortune_cookie_max ?? 10} className="input"
                           value={fortuneCount}
                           onChange={(e) => setFortuneCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-fortune_cookie-opt">Audience (optional)</label>
                  <input id="mk-fortune_cookie-opt" className="input" maxLength={200}
                         value={fortuneAudience} onChange={(e) => setFortuneAudience(e.target.value)}
                         placeholder="e.g. friends at a birthday dinner" />
                </div>
                <p className="text-xs text-slate-500">
                  For fun only — fortunes are not predictions and not advice.
                </p>
              </div>
            )}

            {tab === "camping_guide" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-camping_guide-style">Style</label>
                    <select id="mk-camping_guide-style" className="input" value={campingStyle}
                            onChange={(e) => setCampingStyle(e.target.value)}>
                      {(catalog?.camping_guide_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.camping_guide_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-camping_guide-count">
                      Tips{tier === "starter" ? ` (up to ${catalog?.camping_guide_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-camping_guide-count" type="number" min={1}
                           max={catalog?.camping_guide_max ?? 10} className="input"
                           value={campingCount}
                           onChange={(e) => setCampingCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-camping_guide-opt">Group (optional)</label>
                  <input id="mk-camping_guide-opt" className="input" maxLength={200}
                         value={campingGroup} onChange={(e) => setCampingGroup(e.target.value)}
                         placeholder="e.g. family with two kids" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — check weather and park and fire rules, leave no trace.
                </p>
              </div>
            )}

            {tab === "compliment" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-compliment-style">Style</label>
                    <select id="mk-compliment-style" className="input" value={complimentStyle}
                            onChange={(e) => setComplimentStyle(e.target.value)}>
                      {(catalog?.compliment_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.compliment_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-compliment-count">
                      Compliments{tier === "starter" ? ` (up to ${catalog?.compliment_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-compliment-count" type="number" min={1}
                           max={catalog?.compliment_max ?? 10} className="input"
                           value={complimentCount}
                           onChange={(e) => setComplimentCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-compliment-opt">Occasion (optional)</label>
                  <input id="mk-compliment-opt" className="input" maxLength={200}
                         value={complimentOccasion} onChange={(e) => setComplimentOccasion(e.target.value)}
                         placeholder="e.g. her graduation day" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft wording — only say what is true and respect boundaries.
                </p>
              </div>
            )}


            {tab === "picnic_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-picnic_plan-style">Style</label>
                    <select id="mk-picnic_plan-style" className="input" value={picnicStyle}
                            onChange={(e) => setPicnicStyle(e.target.value)}>
                      {(catalog?.picnic_plan_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.picnic_plan_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-picnic_plan-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.picnic_plan_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-picnic_plan-count" type="number" min={1}
                           max={catalog?.picnic_plan_max ?? 10} className="input"
                           value={picnicCount}
                           onChange={(e) => setPicnicCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-picnic_plan-opt">Group (optional)</label>
                  <input id="mk-picnic_plan-opt" className="input" maxLength={200}
                         value={picnicGroup} onChange={(e) => setPicnicGroup(e.target.value)}
                         placeholder="e.g. family of five" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — check weather, keep cold food cold, check allergies, clean up.
                </p>
              </div>
            )}

            {tab === "stargazing" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-stargazing-style">Style</label>
                    <select id="mk-stargazing-style" className="input" value={stargazingStyle}
                            onChange={(e) => setStargazingStyle(e.target.value)}>
                      {(catalog?.stargazing_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.stargazing_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-stargazing-count">
                      Targets{tier === "starter" ? ` (up to ${catalog?.stargazing_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-stargazing-count" type="number" min={1}
                           max={catalog?.stargazing_max ?? 10} className="input"
                           value={stargazingCount}
                           onChange={(e) => setStargazingCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-stargazing-opt">Group (optional)</label>
                  <input id="mk-stargazing-opt" className="input" maxLength={200}
                         value={stargazingGroup} onChange={(e) => setStargazingGroup(e.target.value)}
                         placeholder="e.g. kids seeing Saturn for the first time" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft guide — check clouds and a local sky chart; never look directly at the sun.
                </p>
              </div>
            )}

            {tab === "photo_challenge" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-photo_challenge-style">Style</label>
                    <select id="mk-photo_challenge-style" className="input" value={photoStyle}
                            onChange={(e) => setPhotoStyle(e.target.value)}>
                      {(catalog?.photo_challenge_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.photo_challenge_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-photo_challenge-count">
                      Prompts{tier === "starter" ? ` (up to ${catalog?.photo_challenge_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-photo_challenge-count" type="number" min={1}
                           max={catalog?.photo_challenge_max ?? 10} className="input"
                           value={photoCount}
                           onChange={(e) => setPhotoCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-photo_challenge-opt">Camera (optional)</label>
                  <input id="mk-photo_challenge-opt" className="input" maxLength={200}
                         value={photoCamera} onChange={(e) => setPhotoCamera(e.target.value)}
                         placeholder="e.g. my phone camera" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft prompts — ask permission before photographing people, respect private property.
                </p>
              </div>
            )}

            {tab === "kindness_challenge" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-kindness_challenge-style">Style</label>
                    <select id="mk-kindness_challenge-style" className="input" value={kindnessStyle}
                            onChange={(e) => setKindnessStyle(e.target.value)}>
                      {(catalog?.kindness_challenge_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.kindness_challenge_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-kindness_challenge-count">
                      Acts{tier === "starter" ? ` (up to ${catalog?.kindness_challenge_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-kindness_challenge-count" type="number" min={1}
                           max={catalog?.kindness_challenge_max ?? 10} className="input"
                           value={kindnessCount}
                           onChange={(e) => setKindnessCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-kindness_challenge-opt">Occasion (optional)</label>
                  <input id="mk-kindness_challenge-opt" className="input" maxLength={200}
                         value={kindnessOccasion} onChange={(e) => setKindnessOccasion(e.target.value)}
                         placeholder="e.g. a busy week at work" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft ideas — keep acts safe and welcome, respect boundaries.
                </p>
              </div>
            )}

            {tab === "karaoke_night" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-karaoke_night-style">Style</label>
                    <select id="mk-karaoke_night-style" className="input" value={karaokeStyle}
                            onChange={(e) => setKaraokeStyle(e.target.value)}>
                      {(catalog?.karaoke_night_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.karaoke_night_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-karaoke_night-count">
                      Rounds{tier === "starter" ? ` (up to ${catalog?.karaoke_night_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-karaoke_night-count" type="number" min={1}
                           max={catalog?.karaoke_night_max ?? 10} className="input"
                           value={karaokeCount}
                           onChange={(e) => setKaraokeCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-karaoke_night-opt">Group (optional)</label>
                  <input id="mk-karaoke_night-opt" className="input" maxLength={200}
                         value={karaokeGroup} onChange={(e) => setKaraokeGroup(e.target.value)}
                         placeholder="e.g. cousins aged 8 to 40" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft plan, no song lyrics — take turns, mind the volume and venue rules.
                </p>
              </div>
            )}

            {tab === "puppet_show" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-puppet_show-style">Style</label>
                    <select id="mk-puppet_show-style" className="input" value={puppetStyle}
                            onChange={(e) => setPuppetStyle(e.target.value)}>
                      {(catalog?.puppet_show_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.puppet_show_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-puppet_show-count">
                      Scenes{tier === "starter" ? ` (up to ${catalog?.puppet_show_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-puppet_show-count" type="number" min={1}
                           max={catalog?.puppet_show_max ?? 10} className="input"
                           value={puppetCount}
                           onChange={(e) => setPuppetCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-puppet_show-opt">Audience (optional)</label>
                  <input id="mk-puppet_show-opt" className="input" maxLength={200}
                         value={puppetAudience} onChange={(e) => setPuppetAudience(e.target.value)}
                         placeholder="e.g. kids aged 4 to 7" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft script — invent your own characters, use safe props.
                </p>
              </div>
            )}


            {tab === "party_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-party_plan-style">Style</label>
                    <select id="mk-party_plan-style" className="input" value={partyStyle}
                            onChange={(e) => setPartyStyle(e.target.value)}>
                      {(catalog?.party_plan_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.party_plan_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-party_plan-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.party_plan_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-party_plan-count" type="number" min={1}
                           max={catalog?.party_plan_max ?? 10} className="input"
                           value={partyCount}
                           onChange={(e) => setPartyCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-party_plan-opt">Group (optional)</label>
                  <input id="mk-party_plan-opt" className="input" maxLength={200}
                         value={partyGroup} onChange={(e) => setPartyGroup(e.target.value)}
                         placeholder="e.g. family and friends, about twenty people" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft only — check allergies, mind the neighbors and venue rules.
                </p>
              </div>
            )}

            {tab === "campfire_story" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-campfire_story-style">Style</label>
                    <select id="mk-campfire_story-style" className="input" value={campfireStyle}
                            onChange={(e) => setCampfireStyle(e.target.value)}>
                      {(catalog?.campfire_story_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.campfire_story_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-campfire_story-count">
                      Beats{tier === "starter" ? ` (up to ${catalog?.campfire_story_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-campfire_story-count" type="number" min={1}
                           max={catalog?.campfire_story_max ?? 10} className="input"
                           value={campfireCount}
                           onChange={(e) => setCampfireCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-campfire_story-opt">Audience (optional)</label>
                  <input id="mk-campfire_story-opt" className="input" maxLength={200}
                         value={campfireAudience} onChange={(e) => setCampfireAudience(e.target.value)}
                         placeholder="e.g. kids aged 6 to 10" />
                </div>
                <p className="text-xs text-slate-500">
                  Original draft story — fire safety first, never leave a fire unattended.
                </p>
              </div>
            )}

            {tab === "treasure_map" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-treasure_map-style">Style</label>
                    <select id="mk-treasure_map-style" className="input" value={treasureStyle}
                            onChange={(e) => setTreasureStyle(e.target.value)}>
                      {(catalog?.treasure_map_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.treasure_map_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-treasure_map-count">
                      Clues{tier === "starter" ? ` (up to ${catalog?.treasure_map_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-treasure_map-count" type="number" min={1}
                           max={catalog?.treasure_map_max ?? 10} className="input"
                           value={treasureCount}
                           onChange={(e) => setTreasureCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-treasure_map-opt">Group (optional)</label>
                  <input id="mk-treasure_map-opt" className="input" maxLength={200}
                         value={treasureGroup} onChange={(e) => setTreasureGroup(e.target.value)}
                         placeholder="e.g. cousins aged 5 to 9" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft clues — safe, familiar places only; ask permission, respect private property.
                </p>
              </div>
            )}

            {tab === "robot_design" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-robot_design-style">Style</label>
                    <select id="mk-robot_design-style" className="input" value={robotStyle}
                            onChange={(e) => setRobotStyle(e.target.value)}>
                      {(catalog?.robot_design_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.robot_design_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-robot_design-count">
                      Features{tier === "starter" ? ` (up to ${catalog?.robot_design_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-robot_design-count" type="number" min={1}
                           max={catalog?.robot_design_max ?? 10} className="input"
                           value={robotCount}
                           onChange={(e) => setRobotCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-robot_design-opt">Trait (optional)</label>
                  <input id="mk-robot_design-opt" className="input" maxLength={200}
                         value={robotTrait} onChange={(e) => setRobotTrait(e.target.value)}
                         placeholder="e.g. cheerful and a little clumsy" />
                </div>
                <p className="text-xs text-slate-500">
                  Fictional draft design — build nothing unsafe; adult help for batteries and tools.
                </p>
              </div>
            )}

            {tab === "game_night" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-game_night-style">Style</label>
                    <select id="mk-game_night-style" className="input" value={gameNightStyle}
                            onChange={(e) => setGameNightStyle(e.target.value)}>
                      {(catalog?.game_night_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.game_night_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-game_night-count">
                      Rounds{tier === "starter" ? ` (up to ${catalog?.game_night_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-game_night-count" type="number" min={1}
                           max={catalog?.game_night_max ?? 10} className="input"
                           value={gameNightCount}
                           onChange={(e) => setGameNightCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-game_night-opt">Group (optional)</label>
                  <input id="mk-game_night-opt" className="input" maxLength={200}
                         value={gameNightGroup} onChange={(e) => setGameNightGroup(e.target.value)}
                         placeholder="e.g. cousins aged 8 to 40" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft plan — take turns, keep it friendly, mind the volume.
                </p>
              </div>
            )}

            {tab === "lullaby" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-lullaby-style">Style</label>
                    <select id="mk-lullaby-style" className="input" value={lullabyStyle}
                            onChange={(e) => setLullabyStyle(e.target.value)}>
                      {(catalog?.lullaby_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.lullaby_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-lullaby-count">
                      Verses{tier === "starter" ? ` (up to ${catalog?.lullaby_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-lullaby-count" type="number" min={1}
                           max={catalog?.lullaby_max ?? 10} className="input"
                           value={lullabyCount}
                           onChange={(e) => setLullabyCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-lullaby-opt">Audience (optional)</label>
                  <input id="mk-lullaby-opt" className="input" maxLength={200}
                         value={lullabyAudience} onChange={(e) => setLullabyAudience(e.target.value)}
                         placeholder="e.g. a baby who loves stars" />
                </div>
                <p className="text-xs text-slate-500">
                  Original draft lyrics — copy no existing song, sing it softly.
                </p>
              </div>
            )}

            {tab === "talent_show" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-talent_show-style">Style</label>
                    <select id="mk-talent_show-style" className="input" value={talentStyle}
                            onChange={(e) => setTalentStyle(e.target.value)}>
                      {(catalog?.talent_show_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.talent_show_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-talent_show-count">
                      Acts{tier === "starter" ? ` (up to ${catalog?.talent_show_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-talent_show-count" type="number" min={1}
                           max={catalog?.talent_show_max ?? 10} className="input"
                           value={talentCount}
                           onChange={(e) => setTalentCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-talent_show-opt">Group (optional)</label>
                  <input id="mk-talent_show-opt" className="input" maxLength={200}
                         value={talentGroup} onChange={(e) => setTalentGroup(e.target.value)}
                         placeholder="e.g. cousins and neighbors of all ages" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft lineup — cheer every performer, keep acts safe and kind, mind the volume.
                </p>
              </div>
            )}

            {tab === "sleepover_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-sleepover_plan-style">Style</label>
                    <select id="mk-sleepover_plan-style" className="input" value={sleepoverStyle}
                            onChange={(e) => setSleepoverStyle(e.target.value)}>
                      {(catalog?.sleepover_plan_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.sleepover_plan_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-sleepover_plan-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.sleepover_plan_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-sleepover_plan-count" type="number" min={1}
                           max={catalog?.sleepover_plan_max ?? 10} className="input"
                           value={sleepoverCount}
                           onChange={(e) => setSleepoverCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-sleepover_plan-opt">Group (optional)</label>
                  <input id="mk-sleepover_plan-opt" className="input" maxLength={200}
                         value={sleepoverGroup} onChange={(e) => setSleepoverGroup(e.target.value)}
                         placeholder="e.g. four friends aged 9 to 11" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft plan — check allergies, agree a lights-out time, supervise the fun.
                </p>
              </div>
            )}

            {tab === "snow_day_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-snow_day_plan-style">Style</label>
                    <select id="mk-snow_day_plan-style" className="input" value={snowDayStyle}
                            onChange={(e) => setSnowDayStyle(e.target.value)}>
                      {(catalog?.snow_day_plan_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.snow_day_plan_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-snow_day_plan-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.snow_day_plan_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-snow_day_plan-count" type="number" min={1}
                           max={catalog?.snow_day_plan_max ?? 10} className="input"
                           value={snowDayCount}
                           onChange={(e) => setSnowDayCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-snow_day_plan-opt">Group (optional)</label>
                  <input id="mk-snow_day_plan-opt" className="input" maxLength={200}
                         value={snowDayGroup} onChange={(e) => setSnowDayGroup(e.target.value)}
                         placeholder="e.g. two kids and a grandparent" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft ideas — dress in warm layers, watch for ice, take warm-up breaks.
                </p>
              </div>
            )}

            {tab === "treehouse_design" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-treehouse_design-style">Style</label>
                    <select id="mk-treehouse_design-style" className="input" value={treehouseStyle}
                            onChange={(e) => setTreehouseStyle(e.target.value)}>
                      {(catalog?.treehouse_design_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.treehouse_design_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-treehouse_design-count">
                      Features{tier === "starter" ? ` (up to ${catalog?.treehouse_design_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-treehouse_design-count" type="number" min={1}
                           max={catalog?.treehouse_design_max ?? 10} className="input"
                           value={treehouseCount}
                           onChange={(e) => setTreehouseCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-treehouse_design-opt">Must-have (optional)</label>
                  <input id="mk-treehouse_design-opt" className="input" maxLength={200}
                         value={treehouseTrait} onChange={(e) => setTreehouseTrait(e.target.value)}
                         placeholder="e.g. a reading nook and a snack pulley" />
                </div>
                <p className="text-xs text-slate-500">
                  Fictional draft design — build nothing unsafe; adult help for tools and heights.
                </p>
              </div>
            )}

            {tab === "secret_handshake" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-secret_handshake-style">Style</label>
                    <select id="mk-secret_handshake-style" className="input" value={handshakeStyle}
                            onChange={(e) => setHandshakeStyle(e.target.value)}>
                      {(catalog?.secret_handshake_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.secret_handshake_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-secret_handshake-count">
                      Moves{tier === "starter" ? ` (up to ${catalog?.secret_handshake_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-secret_handshake-count" type="number" min={1}
                           max={catalog?.secret_handshake_max ?? 10} className="input"
                           value={handshakeCount}
                           onChange={(e) => setHandshakeCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-secret_handshake-opt">Vibe (optional)</label>
                  <input id="mk-secret_handshake-opt" className="input" maxLength={200}
                         value={handshakeVibe} onChange={(e) => setHandshakeVibe(e.target.value)}
                         placeholder="e.g. starry, speedy, and a little silly" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft moves — keep them gentle, include everyone who wants in.
                </p>
              </div>
            )}

            {tab === "parade_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-parade_plan-style">Style</label>
                    <select id="mk-parade_plan-style" className="input" value={paradeStyle}
                            onChange={(e) => setParadeStyle(e.target.value)}>
                      {(catalog?.parade_plan_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.parade_plan_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-parade_plan-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.parade_plan_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-parade_plan-count" type="number" min={1}
                           max={catalog?.parade_plan_max ?? 10} className="input"
                           value={paradeCount}
                           onChange={(e) => setParadeCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-parade_plan-opt">Group (optional)</label>
                  <input id="mk-parade_plan-opt" className="input" maxLength={200}
                         value={paradeGroup} onChange={(e) => setParadeGroup(e.target.value)}
                         placeholder="e.g. our street, kids and grandparents" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft plan — check permits and local rules, keep the route safe, watch the weather.
                </p>
              </div>
            )}

            {tab === "beach_day_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-beach_day_plan-style">Style</label>
                    <select id="mk-beach_day_plan-style" className="input" value={beachDayStyle}
                            onChange={(e) => setBeachDayStyle(e.target.value)}>
                      {(catalog?.beach_day_plan_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.beach_day_plan_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-beach_day_plan-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.beach_day_plan_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-beach_day_plan-count" type="number" min={1}
                           max={catalog?.beach_day_plan_max ?? 10} className="input"
                           value={beachDayCount}
                           onChange={(e) => setBeachDayCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-beach_day_plan-opt">Group (optional)</label>
                  <input id="mk-beach_day_plan-opt" className="input" maxLength={200}
                         value={beachDayGroup} onChange={(e) => setBeachDayGroup(e.target.value)}
                         placeholder="e.g. two kids and a grandparent" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft plan — sunscreen on, swim only where a lifeguard watches, check weather and water.
                </p>
              </div>
            )}

            {tab === "blanket_fort" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-blanket_fort-style">Style</label>
                    <select id="mk-blanket_fort-style" className="input" value={blanketFortStyle}
                            onChange={(e) => setBlanketFortStyle(e.target.value)}>
                      {(catalog?.blanket_fort_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.blanket_fort_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-blanket_fort-count">
                      Features{tier === "starter" ? ` (up to ${catalog?.blanket_fort_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-blanket_fort-count" type="number" min={1}
                           max={catalog?.blanket_fort_max ?? 10} className="input"
                           value={blanketFortCount}
                           onChange={(e) => setBlanketFortCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-blanket_fort-opt">Must-have (optional)</label>
                  <input id="mk-blanket_fort-opt" className="input" maxLength={200}
                         value={blanketFortTrait} onChange={(e) => setBlanketFortTrait(e.target.value)}
                         placeholder="e.g. a reading corner and a snack window" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft design — keep exits clear, no candles or heaters inside, nothing heavy overhead.
                </p>
              </div>
            )}

            {tab === "lemonade_stand" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-lemonade_stand-style">Style</label>
                    <select id="mk-lemonade_stand-style" className="input" value={lemonadeStyle}
                            onChange={(e) => setLemonadeStyle(e.target.value)}>
                      {(catalog?.lemonade_stand_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.lemonade_stand_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-lemonade_stand-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.lemonade_stand_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-lemonade_stand-count" type="number" min={1}
                           max={catalog?.lemonade_stand_max ?? 10} className="input"
                           value={lemonadeCount}
                           onChange={(e) => setLemonadeCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-lemonade_stand-opt">Group (optional)</label>
                  <input id="mk-lemonade_stand-opt" className="input" maxLength={200}
                         value={lemonadeGroup} onChange={(e) => setLemonadeGroup(e.target.value)}
                         placeholder="e.g. two siblings and a neighbor" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft plan — check local rules, get adult help, wash hands, keep drinks cold and covered.
                </p>
              </div>
            )}

            {tab === "kite_design" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-kite_design-style">Style</label>
                    <select id="mk-kite_design-style" className="input" value={kiteStyle}
                            onChange={(e) => setKiteStyle(e.target.value)}>
                      {(catalog?.kite_design_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.kite_design_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-kite_design-count">
                      Features{tier === "starter" ? ` (up to ${catalog?.kite_design_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-kite_design-count" type="number" min={1}
                           max={catalog?.kite_design_max ?? 10} className="input"
                           value={kiteCount}
                           onChange={(e) => setKiteCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-kite_design-opt">Must-have (optional)</label>
                  <input id="mk-kite_design-opt" className="input" maxLength={200}
                         value={kiteTrait} onChange={(e) => setKiteTrait(e.target.value)}
                         placeholder="e.g. a long ribbon tail and a star pattern" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft design — fictional kite; fly away from power lines and roads, check the weather.
                </p>
              </div>
            )}

            {tab === "rain_day_plan" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-rain_day_plan-style">Style</label>
                    <select id="mk-rain_day_plan-style" className="input" value={rainDayStyle}
                            onChange={(e) => setRainDayStyle(e.target.value)}>
                      {(catalog?.rain_day_plan_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.rain_day_plan_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-rain_day_plan-count">
                      Ideas{tier === "starter" ? ` (up to ${catalog?.rain_day_plan_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-rain_day_plan-count" type="number" min={1}
                           max={catalog?.rain_day_plan_max ?? 10} className="input"
                           value={rainDayCount}
                           onChange={(e) => setRainDayCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-rain_day_plan-opt">Group (optional)</label>
                  <input id="mk-rain_day_plan-opt" className="input" maxLength={200}
                         value={rainDayGroup} onChange={(e) => setRainDayGroup(e.target.value)}
                         placeholder="e.g. three cousins stuck indoors" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft plan — stay inside during thunder and lightning, keep floors dry.
                </p>
              </div>
            )}

            {tab === "club_rules" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-club_rules-style">Style</label>
                    <select id="mk-club_rules-style" className="input" value={clubRulesStyle}
                            onChange={(e) => setClubRulesStyle(e.target.value)}>
                      {(catalog?.club_rules_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.club_rules_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-club_rules-count">
                      Rules{tier === "starter" ? ` (up to ${catalog?.club_rules_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-club_rules-count" type="number" min={1}
                           max={catalog?.club_rules_max ?? 10} className="input"
                           value={clubRulesCount}
                           onChange={(e) => setClubRulesCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-club_rules-opt">Vibe (optional)</label>
                  <input id="mk-club_rules-opt" className="input" maxLength={200}
                         value={clubRulesVibe} onChange={(e) => setClubRulesVibe(e.target.value)}
                         placeholder="e.g. kind, silly, and fair" />
                </div>
                <p className="text-xs text-slate-500">
                  Draft rules — include everyone, review them together, keep them kind.
                </p>
              </div>
            )}

            {tab === "snow_globe" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-snow_globe-style">Style</label>
                    <select id="mk-snow_globe-style" className="input" value={snowGlobeStyle}
                            onChange={(e) => setSnowGlobeStyle(e.target.value)}>
                      {(catalog?.snow_globe_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.snow_globe_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-snow_globe-count">
                      Features{tier === "starter" ? ` (up to ${catalog?.snow_globe_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-snow_globe-count" type="number" min={1}
                           max={catalog?.snow_globe_max ?? 10} className="input"
                           value={snowGlobeCount}
                           onChange={(e) => setSnowGlobeCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-snow_globe-opt">Must-have (optional)</label>
                  <input id="mk-snow_globe-opt" className="input" maxLength={200}
                         value={snowGlobeTrait} onChange={(e) => setSnowGlobeTrait(e.target.value)}
                         placeholder="e.g. falling star snow and a tiny lighthouse" />
                </div>
                <p className="text-xs text-slate-500">
                  Fictional design, glass breaks so handle real globes with care.
                </p>
              </div>
            )}

            {tab === "paper_airplane" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-paper_airplane-style">Style</label>
                    <select id="mk-paper_airplane-style" className="input" value={paperAirplaneStyle}
                            onChange={(e) => setPaperAirplaneStyle(e.target.value)}>
                      {(catalog?.paper_airplane_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.paper_airplane_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-paper_airplane-count">
                      Features{tier === "starter" ? ` (up to ${catalog?.paper_airplane_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-paper_airplane-count" type="number" min={1}
                           max={catalog?.paper_airplane_max ?? 10} className="input"
                           value={paperAirplaneCount}
                           onChange={(e) => setPaperAirplaneCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-paper_airplane-opt">Must-have (optional)</label>
                  <input id="mk-paper_airplane-opt" className="input" maxLength={200}
                         value={paperAirplaneTrait} onChange={(e) => setPaperAirplaneTrait(e.target.value)}
                         placeholder="e.g. wide wings and a galaxy stripe" />
                </div>
                <p className="text-xs text-slate-500">
                  Never throw at faces, mind breakable things.
                </p>
              </div>
            )}

            {tab === "fortune_teller" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-fortune_teller-style">Style</label>
                    <select id="mk-fortune_teller-style" className="input" value={fortuneTellerStyle}
                            onChange={(e) => setFortuneTellerStyle(e.target.value)}>
                      {(catalog?.fortune_teller_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.fortune_teller_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-fortune_teller-count">
                      Fortunes{tier === "starter" ? ` (up to ${catalog?.fortune_teller_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-fortune_teller-count" type="number" min={1}
                           max={catalog?.fortune_teller_max ?? 10} className="input"
                           value={fortuneTellerCount}
                           onChange={(e) => setFortuneTellerCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-fortune_teller-opt">Vibe (optional)</label>
                  <input id="mk-fortune_teller-opt" className="input" maxLength={200}
                         value={fortuneTellerVibe} onChange={(e) => setFortuneTellerVibe(e.target.value)}
                         placeholder="e.g. silly, kind, and encouraging" />
                </div>
                <p className="text-xs text-slate-500">
                  Just for fun, not real predictions.
                </p>
              </div>
            )}

            {tab === "magic_potion" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-magic_potion-style">Style</label>
                    <select id="mk-magic_potion-style" className="input" value={magicPotionStyle}
                            onChange={(e) => setMagicPotionStyle(e.target.value)}>
                      {(catalog?.magic_potion_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.magic_potion_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-magic_potion-count">
                      Ingredients{tier === "starter" ? ` (up to ${catalog?.magic_potion_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-magic_potion-count" type="number" min={1}
                           max={catalog?.magic_potion_max ?? 10} className="input"
                           value={magicPotionCount}
                           onChange={(e) => setMagicPotionCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-magic_potion-opt">Must-have (optional)</label>
                  <input id="mk-magic_potion-opt" className="input" maxLength={200}
                         value={magicPotionTrait} onChange={(e) => setMagicPotionTrait(e.target.value)}
                         placeholder="e.g. purple bubbles and floating stars" />
                </div>
                <p className="text-xs text-slate-500">
                  Fictional pretend recipe, never drink it.
                </p>
              </div>
            )}

            {tab === "dragon_egg" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-dragon_egg-style">Style</label>
                    <select id="mk-dragon_egg-style" className="input" value={dragonEggStyle}
                            onChange={(e) => setDragonEggStyle(e.target.value)}>
                      {(catalog?.dragon_egg_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.dragon_egg_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-dragon_egg-count">
                      Features{tier === "starter" ? ` (up to ${catalog?.dragon_egg_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-dragon_egg-count" type="number" min={1}
                           max={catalog?.dragon_egg_max ?? 10} className="input"
                           value={dragonEggCount}
                           onChange={(e) => setDragonEggCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-dragon_egg-opt">Must-have (optional)</label>
                  <input id="mk-dragon_egg-opt" className="input" maxLength={200}
                         value={dragonEggTrait} onChange={(e) => setDragonEggTrait(e.target.value)}
                         placeholder="e.g. violet scales and a golden glow" />
                </div>
                <p className="text-xs text-slate-500">
                  Fictional design, leave real eggs alone.
                </p>
              </div>
            )}

            {tab === "secret_code" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="mk-secret_code-style">Style</label>
                    <select id="mk-secret_code-style" className="input" value={secretCodeStyle}
                            onChange={(e) => setSecretCodeStyle(e.target.value)}>
                      {(catalog?.secret_code_styles ?? []).map((st) => (
                        <option key={st} value={st}>
                          {st}
                          {(catalog?.secret_code_creator_styles ?? []).includes(st) && tier === "starter"
                            ? " · Creator" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="mk-secret_code-count">
                      Symbols{tier === "starter" ? ` (up to ${catalog?.secret_code_starter_max ?? 5} on Starter)` : ""}
                    </label>
                    <input id="mk-secret_code-count" type="number" min={1}
                           max={catalog?.secret_code_max ?? 10} className="input"
                           value={secretCodeCount}
                           onChange={(e) => setSecretCodeCount(Math.max(1, Math.min(10, Number(e.target.value) || 5)))} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="mk-secret_code-opt">Vibe (optional)</label>
                  <input id="mk-secret_code-opt" className="input" maxLength={200}
                         value={secretCodeVibe} onChange={(e) => setSecretCodeVibe(e.target.value)}
                         placeholder="e.g. silly, clever, and fair" />
                </div>
                <p className="text-xs text-slate-500">
                  Fun for friends, not real security.
                </p>
              </div>
            )}

            {tab === "prompt_enhance" && (
              <div>
                <label className="label" htmlFor="mk-target">Prompt for a…</label>
                <select id="mk-target" className="input" value={target}
                        onChange={(e) => setTarget(e.target.value)}>
                  {(catalog?.prompt_targets ?? []).map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            )}

            {maker.media === "image" && maker.styles.length > 0 && (
              <div>
                <p className="label">Style</p>
                <div className="flex flex-wrap gap-2">
                  {maker.styles.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      disabled={s.locked}
                      onClick={() => setStyle(s.id)}
                      aria-pressed={style === s.id}
                      title={s.locked ? "Creator ($10/mo) unlocks every style" : s.label}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-[border-color,background-color] ${
                        style === s.id
                          ? "border-fuchsia-400/70 bg-fuchsia-500/15 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-fuchsia-500/40"
                      } ${s.locked ? "cursor-not-allowed opacity-50" : ""}`}
                    >
                      {s.label}
                      {s.locked ? " · Creator" : ""}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === "meme" && (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={aiCaption}
                    onChange={(e) => setAiCaption(e.target.checked)}
                    className="h-4 w-4 accent-fuchsia-500"
                  />
                  Let AI write the caption
                </label>
                {!aiCaption && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="mk-top">Top text</label>
                      <input id="mk-top" className="input" maxLength={80}
                             value={topText} onChange={(e) => setTopText(e.target.value)}
                             placeholder="WHEN THE SPELL WORKS" />
                    </div>
                    <div>
                      <label className="label" htmlFor="mk-bottom">Bottom text</label>
                      <input id="mk-bottom" className="input" maxLength={80}
                             value={bottomText} onChange={(e) => setBottomText(e.target.value)}
                             placeholder="FIRST TRY" />
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === "caption" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="mk-platform">Platform</label>
                  <select id="mk-platform" className="input" value={platform}
                          onChange={(e) => setPlatform(e.target.value)}>
                    {(catalog?.caption_platforms ?? []).map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="mk-tone">Tone</label>
                  <select id="mk-tone" className="input" value={tone}
                          onChange={(e) => setTone(e.target.value)}>
                    {(catalog?.caption_tones ?? []).map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {tab === "story_idea" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="mk-genre">Genre</label>
                  <select id="mk-genre" className="input" value={genre}
                          onChange={(e) => setGenre(e.target.value)}>
                    {(catalog?.story_genres ?? []).map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="mk-spark">Spark (optional)</label>
                  <input id="mk-spark" className="input" maxLength={300}
                         value={spark} onChange={(e) => setSpark(e.target.value)}
                         placeholder="e.g. a star map that moves" />
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void generate()}
              className="btn-primary"
            >
              {busy === "generate"
                ? "Generating… (up to a minute)"
                : `✨ Generate ${maker.label.replace("AI ", "").replace(" Generator", "").toLowerCase()}`}
            </button>
            <p className="text-xs text-slate-500">
              {maker.media === "image"
                ? `${catalog?.provider_note ?? ""} The free provider allows one image at a time, about 45 seconds apart — if it is busy you will see an honest error, never a fake image.`
                : maker.media === "audio"
                  ? "Spoken by a real AI voice and saved as an MP3 you can download to your phone. If no voice is connected you will see an honest error — never fake audio."
                  : "Written by a real AI model. If no model is connected you will see an honest error — never fake text."}
              {tab === "sticker"
                ? " Stickers come on a solid background (the free tier has no transparency)."
                : ""}
            </p>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">
            {error}
          </p>
        )}
        {notice && (
          <p className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-300">
            {notice}
          </p>
        )}
      </Card>

      <Card title={`Your ${maker?.label.replace("AI ", "").toLowerCase() ?? "creations"}`}
            sub="Everything you make here is saved to your gallery.">
        {!loaded ? (
          <p className="text-sm text-slate-400">Loading your gallery…</p>
        ) : gallery.length === 0 ? (
          <p className="text-sm text-slate-400">
            Nothing here yet — generate your first one above and it will live here.
          </p>
        ) : maker?.media === "audio" ? (
          <div className="space-y-4">
            {gallery.map((c) => (
              <div key={c.id} className="rounded-2xl border border-white/10 bg-black/30 p-4">
                <p className="text-sm font-semibold text-white">🔔 {c.title}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {c.provider_note ?? "Real AI voice audio."}
                </p>
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <audio controls preload="none" src={creationAudioUrl(c)} className="mt-3 w-full" />
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={creationDownloadUrl(c)} download className="btn-primary btn-sm">
                    ⬇ Download MP3
                  </a>
                  <button type="button" disabled={busy !== null}
                          onClick={() => void remove(c)}
                          className="btn-ghost btn-sm !border-red-400/30 !text-red-300">
                    {busy === `del-${c.id}` ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : maker?.media === "image" ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {gallery.map((c) => (
              <figure key={c.id}
                      className={`overflow-hidden rounded-2xl border ${
                        profilePicId === c.id ? "border-fuchsia-400/70" : "border-white/10"
                      } bg-black/30`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={creationImageUrl(c)} alt={c.prompt} loading="lazy"
                     className={`w-full object-cover ${
                       c.kind === "thumbnail" || c.kind === "business_card" ||
                       c.kind === "interior_design"
                         ? "aspect-video"
                         : c.kind === "book_cover" || c.kind === "coloring_page" ||
                           c.kind === "flyer" || c.kind === "greeting_card" ||
                           c.kind === "outfit" || c.kind === "comic_page" ||
                           c.kind === "movie_poster"
                           ? "aspect-[2/3]"
                           : "aspect-square"
                     }`} />
                <figcaption className="space-y-2 p-3">
                  <p className="line-clamp-2 text-xs text-slate-300">{c.prompt}</p>
                  <p className="text-[11px] text-slate-500">
                    {c.style ?? ""} · {c.width}×{c.height}
                    {profilePicId === c.id ? " · current profile picture ✓" : ""}
                    {c.kind === "meme" && c.meta?.text_baked === false
                      ? " · caption not baked in"
                      : ""}
                    {(c.kind === "thumbnail" || c.kind === "book_cover" ||
                      c.kind === "flyer" || c.kind === "business_card" ||
                      c.kind === "greeting_card" || c.kind === "movie_poster" ||
                      c.kind === "album_cover") &&
                    c.meta?.text_baked === false
                      ? " · text not baked in"
                      : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a href={creationDownloadUrl(c)} download className="btn-primary btn-sm">
                      ⬇ Download
                    </a>
                    {c.kind === "profile_pic" && (
                      <button type="button" disabled={busy !== null || profilePicId === c.id}
                              onClick={() => void applyPfp(c)} className="btn-ghost btn-sm">
                        {busy === `pfp-${c.id}` ? "Setting…" : "Set as profile picture"}
                      </button>
                    )}
                    <button type="button" disabled={busy !== null}
                            onClick={() => void remove(c)}
                            className="btn-ghost btn-sm !border-red-400/30 !text-red-300">
                      {busy === `del-${c.id}` ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {gallery.map((c) => {
              const ideas = (c.meta?.ideas as StoryIdea[] | undefined) ?? [];
              const names = (c.meta?.names as GeneratedName[] | undefined) ?? [];
              const variants = (c.meta?.variants as string[] | undefined) ?? [];
              return (
                <div key={c.id} className="rounded-2xl border border-white/10 bg-black/30 p-4">
                  <p className="text-sm font-semibold text-white">{c.title}</p>
                  {c.kind === "name_gen" && names.length > 0 ? (
                    <ul className="mt-2 space-y-1.5">
                      {names.map((n, i) => (
                        <li key={i} className="text-sm text-slate-300">
                          <span className="font-semibold text-white">{n.name}</span>
                          {" — "}{n.meaning}
                        </li>
                      ))}
                    </ul>
                  ) : c.kind === "prompt_enhance" && variants.length > 0 ? (
                    <ol className="mt-2 space-y-3">
                      {variants.map((v, i) => (
                        <li key={i} className="text-sm text-slate-300">
                          <span className="font-semibold text-white">{i + 1}.</span> {v}{" "}
                          <button type="button" className="btn-ghost btn-sm"
                                  onClick={() => void navigator.clipboard?.writeText(v)}>
                            Copy
                          </button>
                        </li>
                      ))}
                    </ol>
                  ) : c.kind === "story_idea" && ideas.length > 0 ? (
                    <ul className="mt-2 space-y-2">
                      {ideas.map((idea, i) => (
                        <li key={i} className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
                          <span className="min-w-0 flex-1">
                            <span className="font-semibold text-white">{idea.title}</span>
                            {" — "}{idea.logline}
                          </span>
                          <button type="button" disabled={busy !== null}
                                  onClick={() => void startStory(c, i)}
                                  className="btn-ghost btn-sm">
                            {busy === `story-${c.id}-${i}` ? "Starting…" : "▶ Start this story"}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <pre className="mt-2 whitespace-pre-wrap text-sm text-slate-300">
                      {c.text_content}
                    </pre>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {c.text_content && (
                      <button type="button" className="btn-ghost btn-sm"
                              onClick={() => void navigator.clipboard?.writeText(c.text_content ?? "")}>
                        Copy text
                      </button>
                    )}
                    {c.download_path && (
                      <a href={creationDownloadUrl(c)} download className="btn-primary btn-sm">
                        ⬇ Download .txt
                      </a>
                    )}
                    {c.kind === "social_calendar" && (
                      <span className="self-center text-[11px] text-slate-500">
                        Draft — not published
                      </span>
                    )}
                    {c.kind === "travel_plan" && (
                      <span className="self-center text-[11px] text-slate-500">
                        Ideas — nothing booked
                      </span>
                    )}
                    {c.kind === "cosmic_reading" && (
                      <span className="self-center text-[11px] text-slate-500">
                        Entertainment only
                      </span>
                    )}
                    {c.kind === "gift_ideas" && (
                      <span className="self-center text-[11px] text-slate-500">
                        Ideas — nothing ordered
                      </span>
                    )}
                    {typeof c.meta?.started_story_id === "string" && (
                      <Link href="/stories" className="btn-ghost btn-sm">
                        Open Story Studio
                      </Link>
                    )}
                    <button type="button" disabled={busy !== null}
                            onClick={() => void remove(c)}
                            className="btn-ghost btn-sm !border-red-400/30 !text-red-300">
                      {busy === `del-${c.id}` ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

export default function MakersClient() {
  return (
    <Suspense
      fallback={
        <Card title="AI Makers">
          <p className="text-sm text-slate-400">Loading makers…</p>
        </Card>
      }
    >
      <MakersClientInner />
    </Suspense>
  );
}
