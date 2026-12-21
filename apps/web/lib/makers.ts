/* ============================================================
   AI Makers (Dec 11, 2026 — continue-builds 5 + 6 + 7 + 8)

   Client for /v1/makers through the signed-in /api/backend
   proxy. Generation is real only (Pollinations free tier for
   images, real text model via the gateway for captions/story
   ideas/names/prompt enhancing/poems/recipes/workout plans/
   resumes, real ElevenLabs
   voice for ringtones — server-side); errors surface verbatim,
   never fake a result. Tier gates are enforced server-side; the
   catalog labels Starter vs Creator honestly.
   ============================================================ */

import { godDelete, godGet, godPost, type ApiResult } from "@/lib/god";

export type MakerKind =
  | "logo"
  | "sticker"
  | "profile_pic"
  | "meme"
  | "caption"
  | "story_idea"
  | "thumbnail"
  | "book_cover"
  | "ringtone"
  | "name_gen"
  | "prompt_enhance"
  | "coloring_page"
  | "flyer"
  | "business_card"
  | "poem"
  | "recipe"
  | "greeting_card"
  | "tattoo_design"
  | "interior_design"
  | "pet_portrait"
  | "workout_plan"
  | "resume"
  | "icon_pack"
  | "launcher_theme"
  | "outfit"
  | "translate"
  | "brand_kit"
  | "daily_idea"
  | "dream_journal"
  | "presentation"
  | "social_calendar"
  | "comic_page"
  | "meal_planner"
  | "travel_plan"
  | "gift_ideas"
  | "bedtime_story"
  | "affirmation"
  | "joke"
  | "cosmic_reading"
  | "movie_poster"
  | "album_cover"
  | "quiz_trivia"
  | "riddle"
  | "speech_writer"
  | "product_description"
  | "voice_lines"
  | "cover_letter"
  | "email_writer"
  | "story_blurb"
  | "workout_playlist"
  | "trading_card"
  | "thank_you_note"
  | "invitation"
  | "social_bio"
  | "username_gen"
  | "chapter_outline"
  | "dialogue_scene"
  | "apology_letter"
  | "congrats_message"
  | "welcome_message"
  | "event_description"
  | "character_backstory"
  | "world_lore"
  | "farewell_message"
  | "get_well_message"
  | "holiday_greeting"
  | "review_helper"
  | "faq_generator"
  | "mission_statement"
  | "slogan_tagline"
  | "birthday_message"
  | "study_flashcards"
  | "packing_list"
  | "habit_plan"
  | "newsletter_draft"
  | "interview_prep"
  | "pros_cons"
  | "movie_picker"
  | "meeting_agenda"
  | "elevator_pitch"
  | "icebreaker"
  | "book_picker"
  | "study_plan"
  | "date_ideas"
  | "scavenger_hunt"
  | "magic_spell"
  | "ad_copy"
  | "magic_item"
  | "video_script"
  | "podcast_outline"
  | "journal_prompts"
  | "lesson_plan"
  | "quest_maker"
  | "press_release"
  | "debate_prep"
  | "wedding_vows"
  | "garden_plan"
  | "comic_script"
  | "vocabulary_builder"
  | "grant_proposal"
  | "book_club"
  | "pet_care_plan"
  | "puzzle_maker"
  | "tongue_twister"
  | "time_capsule"
  | "bucket_list"
  | "meditation"
  | "magic_trick"
  | "board_game"
  | "hashtag_gen"
  | "fundraiser"
  | "business_plan"
  | "coding_challenge"
  | "phrasebook"
  | "science_experiment"
  | "art_challenge"
  | "dance_routine"
  | "craft_project"
  | "superhero"
  | "mocktail"
  | "fortune_cookie"
  | "camping_guide"
  | "compliment"
  | "picnic_plan"
  | "stargazing"
  | "photo_challenge"
  | "kindness_challenge"
  | "karaoke_night"
  | "puppet_show"
  | "party_plan"
  | "campfire_story"
  | "treasure_map"
  | "robot_design"
  | "game_night"
  | "lullaby"
  | "talent_show"
  | "sleepover_plan"
  | "snow_day_plan"
  | "treehouse_design"
  | "secret_handshake"
  | "parade_plan"
  | "beach_day_plan"
  | "blanket_fort"
  | "lemonade_stand"
  | "kite_design"
  | "rain_day_plan"
  | "club_rules"
  | "snow_globe"
  | "paper_airplane"
  | "fortune_teller"
  | "magic_potion"
  | "dragon_egg"
  | "secret_code"
  | "new_year_transition";

export interface MakerCreation {
  id: string;
  kind: MakerKind;
  title: string | null;
  prompt: string;
  style: string | null;
  aspect: string | null;
  width: number | null;
  height: number | null;
  provider: string;
  provider_note: string | null;
  license: string | null;
  content_type: string | null;
  bytes: number;
  text_content: string | null;
  meta: Record<string, unknown>;
  image_path: string | null;
  audio_path: string | null;
  download_path: string | null;
  created_at: string | null;
}

export interface MakerStyle {
  id: string;
  label: string;
  creator_only: boolean;
  locked: boolean;
}

export interface MakerDef {
  kind: MakerKind;
  label: string;
  blurb: string;
  media: "image" | "text" | "audio";
  feature: string;
  unlocked: boolean;
  default_style: string | null;
  styles: MakerStyle[];
}

export interface MakerUsage {
  tier: string;
  image_used_today: number;
  image_limit: number | null;
  text_used_today: number;
  text_limit: number | null;
}

export interface MakerCatalog {
  makers: MakerDef[];
  caption_platforms: string[];
  caption_tones: string[];
  story_genres: string[];
  name_categories: string[];
  prompt_targets: string[];
  poem_forms: string[];
  poem_creator_forms: string[];
  poem_moods: string[];
  recipe_cuisines: string[];
  recipe_diets: string[];
  recipe_creator_diets: string[];
  workout_goals: string[];
  workout_levels: string[];
  workout_creator_levels: string[];
  workout_equipment: string[];
  resume_styles: string[];
  resume_creator_styles: string[];
  translate_languages: { code: string; label: string }[];
  translate_tones: string[];
  translate_creator_tones: string[];
  daily_idea_theme_today: string;
  dream_lenses: string[];
  dream_creator_lenses: string[];
  dream_moods: string[];
  presentation_audiences: string[];
  presentation_creator_audiences: string[];
  presentation_starter_max_slides: number;
  presentation_max_slides: number;
  social_platforms: string[];
  social_goals: string[];
  social_starter_max_days: number;
  social_max_days: number;
  meal_starter_max_days: number;
  meal_max_days: number;
  travel_paces: string[];
  travel_creator_paces: string[];
  travel_starter_max_days: number;
  travel_max_days: number;
  gift_occasions: string[];
  gift_budgets: string[];
  gift_creator_budgets: string[];
  bedtime_age_groups: string[];
  bedtime_moods: string[];
  bedtime_lengths: string[];
  bedtime_creator_lengths: string[];
  affirmation_themes: string[];
  affirmation_starter_max: number;
  affirmation_max: number;
  joke_styles: string[];
  joke_creator_styles: string[];
  joke_starter_max: number;
  joke_max: number;
  cosmic_signs: string[];
  cosmic_focuses: string[];
  cosmic_timeframes: string[];
  cosmic_creator_timeframes: string[];
  quiz_difficulties: string[];
  quiz_creator_difficulties: string[];
  quiz_formats: string[];
  quiz_creator_formats: string[];
  quiz_starter_max: number;
  quiz_max: number;
  riddle_styles: string[];
  riddle_creator_styles: string[];
  riddle_starter_max: number;
  riddle_max: number;
  speech_occasions: string[];
  speech_creator_occasions: string[];
  speech_tones: string[];
  speech_lengths: string[];
  speech_creator_lengths: string[];
  product_platforms: string[];
  product_creator_platforms: string[];
  product_tones: string[];
  voice_line_moods: string[];
  voice_line_creator_moods: string[];
  voice_line_starter_max: number;
  voice_line_max: number;
  cover_letter_tones: string[];
  cover_letter_creator_tones: string[];
  cover_letter_lengths: string[];
  cover_letter_creator_lengths: string[];
  email_tones: string[];
  email_creator_tones: string[];
  email_lengths: string[];
  email_creator_lengths: string[];
  blurb_styles: string[];
  blurb_creator_styles: string[];
  blurb_starter_max: number;
  blurb_max: number;
  playlist_genres: string[];
  playlist_creator_genres: string[];
  playlist_energies: string[];
  playlist_creator_energies: string[];
  playlist_starter_max: number;
  playlist_max: number;
  card_rarities: string[];
  card_creator_rarities: string[];
  thank_you_tones: string[];
  thank_you_creator_tones: string[];
  thank_you_lengths: string[];
  thank_you_creator_lengths: string[];
  invite_occasions: string[];
  invite_styles: string[];
  invite_creator_styles: string[];
  invite_starter_max: number;
  invite_max: number;
  bio_platforms: string[];
  bio_creator_platforms: string[];
  bio_tones: string[];
  bio_starter_max: number;
  bio_max: number;
  username_styles: string[];
  username_creator_styles: string[];
  username_starter_max: number;
  username_max: number;
  outline_styles: string[];
  outline_creator_styles: string[];
  outline_starter_max: number;
  outline_max: number;
  dialogue_moods: string[];
  dialogue_creator_moods: string[];
  dialogue_lengths: string[];
  dialogue_creator_lengths: string[];
  apology_tones: string[];
  apology_creator_tones: string[];
  apology_lengths: string[];
  apology_creator_lengths: string[];
  congrats_occasions: string[];
  congrats_creator_occasions: string[];
  congrats_tones: string[];
  congrats_starter_max: number;
  congrats_max: number;
  welcome_audiences: string[];
  welcome_tones: string[];
  welcome_creator_tones: string[];
  welcome_starter_max: number;
  welcome_max: number;
  event_styles: string[];
  event_creator_styles: string[];
  event_lengths: string[];
  event_creator_lengths: string[];
  backstory_styles: string[];
  backstory_creator_styles: string[];
  backstory_lengths: string[];
  backstory_creator_lengths: string[];
  lore_types: string[];
  lore_creator_types: string[];
  lore_styles: string[];
  lore_creator_styles: string[];
  farewell_tones: string[];
  farewell_creator_tones: string[];
  farewell_lengths: string[];
  farewell_creator_lengths: string[];
  get_well_tones: string[];
  get_well_creator_tones: string[];
  get_well_starter_max: number;
  get_well_max: number;
  holiday_kinds: string[];
  holiday_creator_kinds: string[];
  holiday_tones: string[];
  holiday_starter_max: number;
  holiday_max: number;
  review_tones: string[];
  review_creator_tones: string[];
  review_lengths: string[];
  review_creator_lengths: string[];
  faq_styles: string[];
  faq_creator_styles: string[];
  faq_starter_max: number;
  faq_max: number;
  mission_styles: string[];
  mission_creator_styles: string[];
  mission_starter_max: number;
  mission_max: number;
  slogan_styles: string[];
  slogan_creator_styles: string[];
  slogan_starter_max: number;
  slogan_max: number;
  birthday_tones: string[];
  birthday_creator_tones: string[];
  birthday_starter_max: number;
  birthday_max: number;
  flashcard_levels: string[];
  flashcard_creator_levels: string[];
  flashcard_starter_max: number;
  flashcard_max: number;
  packing_styles: string[];
  packing_creator_styles: string[];
  packing_starter_max_days: number;
  packing_max_days: number;
  habit_paces: string[];
  habit_creator_paces: string[];
  habit_durations: string[];
  habit_creator_durations: string[];
  newsletter_tones: string[];
  newsletter_creator_tones: string[];
  newsletter_lengths: string[];
  newsletter_creator_lengths: string[];
  interview_levels: string[];
  interview_creator_levels: string[];
  interview_starter_max: number;
  interview_max: number;
  pros_cons_styles: string[];
  pros_cons_creator_styles: string[];
  pros_cons_starter_max: number;
  pros_cons_max: number;
  movie_vibes: string[];
  movie_creator_vibes: string[];
  movie_starter_max: number;
  movie_max: number;
  agenda_styles: string[];
  agenda_creator_styles: string[];
  agenda_starter_max: number;
  agenda_max: number;
  pitch_styles: string[];
  pitch_creator_styles: string[];
  pitch_starter_max: number;
  pitch_max: number;
  icebreaker_tones: string[];
  icebreaker_creator_tones: string[];
  icebreaker_starter_max: number;
  icebreaker_max: number;
  book_vibes: string[];
  book_creator_vibes: string[];
  book_starter_max: number;
  book_max: number;
  study_paces: string[];
  study_creator_paces: string[];
  study_starter_max: number;
  study_max: number;
  date_styles: string[];
  date_creator_styles: string[];
  date_starter_max: number;
  date_max: number;
  hunt_styles: string[];
  hunt_creator_styles: string[];
  hunt_starter_max: number;
  hunt_max: number;
  spell_schools: string[];
  spell_creator_schools: string[];
  spell_starter_max: number;
  spell_max: number;
  ad_tones: string[];
  ad_creator_tones: string[];
  ad_starter_max: number;
  ad_max: number;
  item_rarities: string[];
  item_creator_rarities: string[];
  item_starter_max: number;
  item_max: number;
  video_formats: string[];
  video_creator_formats: string[];
  video_starter_max: number;
  video_max: number;
  podcast_styles: string[];
  podcast_creator_styles: string[];
  podcast_starter_max: number;
  podcast_max: number;
  journal_styles: string[];
  journal_creator_styles: string[];
  journal_starter_max: number;
  journal_max: number;
  lesson_styles: string[];
  lesson_creator_styles: string[];
  lesson_starter_max: number;
  lesson_max: number;
  quest_styles: string[];
  quest_creator_styles: string[];
  quest_starter_max: number;
  quest_max: number;
  press_tones: string[];
  press_creator_tones: string[];
  press_starter_max: number;
  press_max: number;
  debate_styles: string[];
  debate_creator_styles: string[];
  debate_starter_max: number;
  debate_max: number;
  vows_styles: string[];
  vows_creator_styles: string[];
  vows_starter_max: number;
  vows_max: number;
  garden_styles: string[];
  garden_creator_styles: string[];
  garden_starter_max: number;
  garden_max: number;
  comic_script_styles: string[];
  comic_script_creator_styles: string[];
  comic_script_starter_max: number;
  comic_script_max: number;
  vocab_styles: string[];
  vocab_creator_styles: string[];
  vocab_starter_max: number;
  vocab_max: number;
  grant_styles: string[];
  grant_creator_styles: string[];
  grant_starter_max: number;
  grant_max: number;
  book_club_styles: string[];
  book_club_creator_styles: string[];
  book_club_starter_max: number;
  book_club_max: number;
  pet_care_styles: string[];
  pet_care_creator_styles: string[];
  pet_care_starter_max: number;
  pet_care_max: number;
  puzzle_styles: string[];
  puzzle_creator_styles: string[];
  puzzle_starter_max: number;
  puzzle_max: number;
  tongue_styles: string[];
  tongue_creator_styles: string[];
  tongue_starter_max: number;
  tongue_max: number;
  capsule_styles: string[];
  capsule_creator_styles: string[];
  capsule_starter_max: number;
  capsule_max: number;
  bucket_styles: string[];
  bucket_creator_styles: string[];
  bucket_starter_max: number;
  bucket_max: number;
  meditation_styles: string[];
  meditation_creator_styles: string[];
  meditation_starter_max: number;
  meditation_max: number;
  trick_styles: string[];
  trick_creator_styles: string[];
  trick_starter_max: number;
  trick_max: number;
  board_styles: string[];
  board_creator_styles: string[];
  board_starter_max: number;
  board_max: number;
  hashtag_styles: string[];
  hashtag_creator_styles: string[];
  hashtag_starter_max: number;
  hashtag_max: number;
  fundraiser_styles: string[];
  fundraiser_creator_styles: string[];
  fundraiser_starter_max: number;
  fundraiser_max: number;
  business_plan_styles: string[];
  business_plan_creator_styles: string[];
  business_plan_starter_max: number;
  business_plan_max: number;
  coding_challenge_styles: string[];
  coding_challenge_creator_styles: string[];
  coding_challenge_starter_max: number;
  coding_challenge_max: number;
  phrasebook_styles: string[];
  phrasebook_creator_styles: string[];
  phrasebook_starter_max: number;
  phrasebook_max: number;
  science_experiment_styles: string[];
  science_experiment_creator_styles: string[];
  science_experiment_starter_max: number;
  science_experiment_max: number;
  art_challenge_styles: string[];
  art_challenge_creator_styles: string[];
  art_challenge_starter_max: number;
  art_challenge_max: number;
  dance_routine_styles: string[];
  dance_routine_creator_styles: string[];
  dance_routine_starter_max: number;
  dance_routine_max: number;
  craft_project_styles: string[];
  craft_project_creator_styles: string[];
  craft_project_starter_max: number;
  craft_project_max: number;
  superhero_styles: string[];
  superhero_creator_styles: string[];
  superhero_starter_max: number;
  superhero_max: number;
  mocktail_styles: string[];
  mocktail_creator_styles: string[];
  mocktail_starter_max: number;
  mocktail_max: number;
  fortune_cookie_styles: string[];
  fortune_cookie_creator_styles: string[];
  fortune_cookie_starter_max: number;
  fortune_cookie_max: number;
  camping_guide_styles: string[];
  camping_guide_creator_styles: string[];
  camping_guide_starter_max: number;
  camping_guide_max: number;
  compliment_styles: string[];
  compliment_creator_styles: string[];
  compliment_starter_max: number;
  compliment_max: number;
  picnic_plan_styles: string[];
  picnic_plan_creator_styles: string[];
  picnic_plan_starter_max: number;
  picnic_plan_max: number;
  stargazing_styles: string[];
  stargazing_creator_styles: string[];
  stargazing_starter_max: number;
  stargazing_max: number;
  photo_challenge_styles: string[];
  photo_challenge_creator_styles: string[];
  photo_challenge_starter_max: number;
  photo_challenge_max: number;
  kindness_challenge_styles: string[];
  kindness_challenge_creator_styles: string[];
  kindness_challenge_starter_max: number;
  kindness_challenge_max: number;
  karaoke_night_styles: string[];
  karaoke_night_creator_styles: string[];
  karaoke_night_starter_max: number;
  karaoke_night_max: number;
  puppet_show_styles: string[];
  puppet_show_creator_styles: string[];
  puppet_show_starter_max: number;
  puppet_show_max: number;
  party_plan_styles: string[];
  party_plan_creator_styles: string[];
  party_plan_starter_max: number;
  party_plan_max: number;
  campfire_story_styles: string[];
  campfire_story_creator_styles: string[];
  campfire_story_starter_max: number;
  campfire_story_max: number;
  treasure_map_styles: string[];
  treasure_map_creator_styles: string[];
  treasure_map_starter_max: number;
  treasure_map_max: number;
  robot_design_styles: string[];
  robot_design_creator_styles: string[];
  robot_design_starter_max: number;
  robot_design_max: number;
  game_night_styles: string[];
  game_night_creator_styles: string[];
  game_night_starter_max: number;
  game_night_max: number;
  lullaby_styles: string[];
  lullaby_creator_styles: string[];
  lullaby_starter_max: number;
  lullaby_max: number;
  talent_show_styles: string[];
  talent_show_creator_styles: string[];
  talent_show_starter_max: number;
  talent_show_max: number;
  sleepover_plan_styles: string[];
  sleepover_plan_creator_styles: string[];
  sleepover_plan_starter_max: number;
  sleepover_plan_max: number;
  snow_day_plan_styles: string[];
  snow_day_plan_creator_styles: string[];
  snow_day_plan_starter_max: number;
  snow_day_plan_max: number;
  treehouse_design_styles: string[];
  treehouse_design_creator_styles: string[];
  treehouse_design_starter_max: number;
  treehouse_design_max: number;
  secret_handshake_styles: string[];
  secret_handshake_creator_styles: string[];
  secret_handshake_starter_max: number;
  secret_handshake_max: number;
  parade_plan_styles: string[];
  parade_plan_creator_styles: string[];
  parade_plan_starter_max: number;
  parade_plan_max: number;
  beach_day_plan_styles: string[];
  beach_day_plan_creator_styles: string[];
  beach_day_plan_starter_max: number;
  beach_day_plan_max: number;
  blanket_fort_styles: string[];
  blanket_fort_creator_styles: string[];
  blanket_fort_starter_max: number;
  blanket_fort_max: number;
  lemonade_stand_styles: string[];
  lemonade_stand_creator_styles: string[];
  lemonade_stand_starter_max: number;
  lemonade_stand_max: number;
  kite_design_styles: string[];
  kite_design_creator_styles: string[];
  kite_design_starter_max: number;
  kite_design_max: number;
  rain_day_plan_styles: string[];
  rain_day_plan_creator_styles: string[];
  rain_day_plan_starter_max: number;
  rain_day_plan_max: number;
  club_rules_styles: string[];
  club_rules_creator_styles: string[];
  club_rules_starter_max: number;
  club_rules_max: number;
  snow_globe_styles: string[];
  snow_globe_creator_styles: string[];
  snow_globe_starter_max: number;
  snow_globe_max: number;
  paper_airplane_styles: string[];
  paper_airplane_creator_styles: string[];
  paper_airplane_starter_max: number;
  paper_airplane_max: number;
  fortune_teller_styles: string[];
  fortune_teller_creator_styles: string[];
  fortune_teller_starter_max: number;
  fortune_teller_max: number;
  magic_potion_styles: string[];
  magic_potion_creator_styles: string[];
  magic_potion_starter_max: number;
  magic_potion_max: number;
  dragon_egg_styles: string[];
  dragon_egg_creator_styles: string[];
  dragon_egg_starter_max: number;
  dragon_egg_max: number;
  secret_code_styles: string[];
  secret_code_creator_styles: string[];
  secret_code_starter_max: number;
  secret_code_max: number;
  provider_note: string;
  usage: MakerUsage;
  tier: string;
}

export interface StoryIdea {
  title: string;
  logline: string;
}

export interface GeneratedName {
  name: string;
  meaning: string;
}

/** Browser URL for a creation image / download through the proxy. */
export function creationImageUrl(c: MakerCreation): string {
  return `/api/backend/${c.image_path}`;
}

export function creationAudioUrl(c: MakerCreation): string {
  return `/api/backend/${c.audio_path}`;
}

export function creationDownloadUrl(c: MakerCreation): string {
  return `/api/backend/${c.download_path}`;
}

export function fetchMakerCatalog(): Promise<ApiResult<MakerCatalog>> {
  return godGet<MakerCatalog>("v1/makers/catalog", true);
}

export function fetchCreations(
  kind?: MakerKind,
): Promise<ApiResult<{ items: MakerCreation[]; total: number; usage: MakerUsage }>> {
  const q = kind ? `?kind=${kind}&limit=60` : "?limit=60";
  return godGet(`v1/makers/creations${q}`, true);
}

export function generateMakerImage(
  kind: "logo" | "sticker" | "profile_pic",
  prompt: string,
  style: string,
): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost(`v1/makers/${kind}/generate`, { prompt, style }, true);
}

export function generateMeme(input: {
  prompt: string;
  style: string;
  top_text: string;
  bottom_text: string;
  ai_caption: boolean;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/meme/generate", input, true);
}

export function generateCaption(input: {
  topic: string;
  platform: string;
  tone: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/caption/generate", input, true);
}

export function generateStoryIdeas(input: {
  genre: string;
  spark: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/story_idea/generate", input, true);
}

export function generateThumbnail(input: {
  prompt: string;
  style: string;
  title_text: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/thumbnail/generate", input, true);
}

export function generateBookCover(input: {
  prompt: string;
  style: string;
  title_text: string;
  author: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/book_cover/generate", input, true);
}

export function generateRingtone(input: {
  phrase: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/ringtone/generate", input, true);
}

export function generateNames(input: {
  category: string;
  vibe: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/name_gen/generate", input, true);
}

export function generatePromptEnhance(input: {
  prompt: string;
  target: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/prompt_enhance/generate", input, true);
}

export function generateColoringPage(input: {
  prompt: string;
  style: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/coloring_page/generate", input, true);
}

export function generateFlyer(input: {
  prompt: string;
  style: string;
  headline: string;
  details: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/flyer/generate", input, true);
}

export function generateBusinessCard(input: {
  prompt: string;
  style: string;
  name: string;
  role_line: string;
  contact: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/business_card/generate", input, true);
}

export function generatePoem(input: {
  topic: string;
  form: string;
  mood: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/poem/generate", input, true);
}

export function generateRecipe(input: {
  ingredients: string;
  cuisine: string;
  diet: string;
  servings: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/recipe/generate", input, true);
}

export function generateGreetingCard(input: {
  prompt: string;
  style: string;
  message: string;
  from_line: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/greeting_card/generate", input, true);
}

export function generateTattooDesign(input: {
  prompt: string;
  style: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/tattoo_design/generate", input, true);
}

export function generateInteriorDesign(input: {
  prompt: string;
  style: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/interior_design/generate", input, true);
}

export function generateIconPack(input: {
  prompt: string;
  style: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/icon_pack/generate", input, true);
}

export function generateLauncherTheme(input: {
  prompt: string;
  style: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/launcher_theme/generate", input, true);
}

export function generatePetPortrait(input: {
  prompt: string;
  style: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/pet_portrait/generate", input, true);
}

export function generateWorkoutPlan(input: {
  goal: string;
  level: string;
  days_per_week: number;
  equipment: string;
  focus: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/workout_plan/generate", input, true);
}

export function generateResume(input: {
  role: string;
  experience: string;
  style: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/resume/generate", input, true);
}

export function generateOutfit(input: {
  prompt: string;
  style: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/outfit/generate", input, true);
}

export function generateTranslation(input: {
  text: string;
  target_language: string;
  tone: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/translate/generate", input, true);
}

export function generateBrandKit(input: {
  prompt: string;
  style: string;
  brand_name: string;
  tagline: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/brand_kit/generate", input, true);
}

export function generateDailyIdea(input: {
  focus: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage; cached: boolean }>> {
  return godPost("v1/makers/daily_idea/generate", input, true);
}

export function generateDreamJournal(input: {
  dream: string;
  lens: string;
  mood: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/dream_journal/generate", input, true);
}

export function generatePresentation(input: {
  topic: string;
  audience: string;
  slides: number;
  notes: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/presentation/generate", input, true);
}

export function generateSocialCalendar(input: {
  topic: string;
  platform: string;
  goal: string;
  days: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/social_calendar/generate", input, true);
}

export function generateComicPage(input: {
  prompt: string;
  style: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/comic_page/generate", input, true);
}

export function generateMealPlanner(input: {
  preferences: string;
  days: number;
  diet: string;
  people: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/meal_planner/generate", input, true);
}

export function generateTravelPlan(input: {
  destination: string;
  days: number;
  pace: string;
  interests: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/travel_plan/generate", input, true);
}

export function generateGiftIdeas(input: {
  recipient: string;
  occasion: string;
  budget: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/gift_ideas/generate", input, true);
}

export function generateBedtimeStory(input: {
  hero: string;
  age_group: string;
  mood: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/bedtime_story/generate", input, true);
}

export function generateAffirmation(input: {
  focus: string;
  theme: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/affirmation/generate", input, true);
}

export function generateJoke(input: {
  topic: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/joke/generate", input, true);
}

export function generateCosmicReading(input: {
  sign: string;
  focus: string;
  timeframe: string;
  question: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/cosmic_reading/generate", input, true);
}

export function generateMoviePoster(input: {
  prompt: string;
  style: string;
  title_text: string;
  tagline: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/movie_poster/generate", input, true);
}

export function generateAlbumCover(input: {
  prompt: string;
  style: string;
  title_text: string;
  artist: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/album_cover/generate", input, true);
}

export function generateQuizTrivia(input: {
  topic: string;
  difficulty: string;
  format: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/quiz_trivia/generate", input, true);
}

export function generateRiddle(input: {
  topic: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/riddle/generate", input, true);
}

export function generateSpeech(input: {
  subject: string;
  occasion: string;
  tone: string;
  length: string;
  details: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/speech_writer/generate", input, true);
}

export function generateProductDescription(input: {
  product: string;
  platform: string;
  tone: string;
  audience: string;
  features: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/product_description/generate", input, true);
}

export function generateVoiceLines(input: {
  character: string;
  mood: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/voice_lines/generate", input, true);
}

export function generateCoverLetter(input: {
  job: string;
  experience: string;
  tone: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/cover_letter/generate", input, true);
}

export function generateEmailWriter(input: {
  purpose: string;
  recipient: string;
  tone: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/email_writer/generate", input, true);
}

export function generateStoryBlurb(input: {
  summary: string;
  genre: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/story_blurb/generate", input, true);
}

export function generateWorkoutPlaylist(input: {
  workout: string;
  genre: string;
  energy: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/workout_playlist/generate", input, true);
}

export function generateTradingCard(input: {
  prompt: string;
  style: string;
  card_name: string;
  power_line: string;
  rarity: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/trading_card/generate", input, true);
}

export function generateThankYouNote(input: {
  thanks: string;
  recipient: string;
  tone: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/thank_you_note/generate", input, true);
}

export function generateInvitation(input: {
  event: string;
  details: string;
  occasion: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/invitation/generate", input, true);
}

export function generateSocialBio(input: {
  about: string;
  platform: string;
  tone: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/social_bio/generate", input, true);
}

export function generateUsernameGen(input: {
  vibe: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/username_gen/generate", input, true);
}

export function generateChapterOutline(input: {
  premise: string;
  genre: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/chapter_outline/generate", input, true);
}

export function generateDialogueScene(input: {
  scene: string;
  genre: string;
  mood: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/dialogue_scene/generate", input, true);
}

export function generateApologyLetter(input: {
  situation: string;
  recipient: string;
  tone: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/apology_letter/generate", input, true);
}

export function generateCongratsMessage(input: {
  achievement: string;
  recipient: string;
  occasion: string;
  tone: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/congrats_message/generate", input, true);
}

export function generateWelcomeMessage(input: {
  welcome: string;
  audience: string;
  tone: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/welcome_message/generate", input, true);
}

export function generateEventDescription(input: {
  event: string;
  details: string;
  style: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/event_description/generate", input, true);
}

export function generateCharacterBackstory(input: {
  character: string;
  genre: string;
  style: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/character_backstory/generate", input, true);
}

export function generateWorldLore(input: {
  world: string;
  genre: string;
  entry_type: string;
  style: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/world_lore/generate", input, true);
}

export function generateFarewellMessage(input: {
  farewell: string;
  recipient: string;
  tone: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/farewell_message/generate", input, true);
}

export function generateGetWellMessage(input: {
  situation: string;
  recipient: string;
  tone: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/get_well_message/generate", input, true);
}

export function generateHolidayGreeting(input: {
  context: string;
  recipient: string;
  holiday: string;
  tone: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/holiday_greeting/generate", input, true);
}

export function generateNewYearTransition(input: {
  option: string; output: string; recipient: string; message: string;
  photo_base64?: string | null; likeness_consent?: boolean;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/new_year_transition/generate", input, true);
}

export function generateReviewHelper(input: {
  subject: string;
  experience: string;
  stars: number;
  tone: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/review_helper/generate", input, true);
}

export function generateFaqGenerator(input: {
  topic: string;
  details: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/faq_generator/generate", input, true);
}

export function generateMissionStatement(input: {
  project: string;
  values: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/mission_statement/generate", input, true);
}



export function generateSloganTagline(input: {
  project: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/slogan_tagline/generate", input, true);
}

export function generateBirthdayMessage(input: {
  context: string;
  recipient: string;
  tone: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/birthday_message/generate", input, true);
}

export function generateStudyFlashcards(input: {
  topic: string;
  notes: string;
  level: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/study_flashcards/generate", input, true);
}

export function generatePackingList(input: {
  trip: string;
  details: string;
  style: string;
  days: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/packing_list/generate", input, true);
}

export function generateHabitPlan(input: {
  habit: string;
  routine: string;
  pace: string;
  duration: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/habit_plan/generate", input, true);
}

export function generateNewsletterDraft(input: {
  topic: string;
  updates: string;
  tone: string;
  length: string;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/newsletter_draft/generate", input, true);
}

export function generateInterviewPrep(input: {
  role: string;
  background: string;
  level: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/interview_prep/generate", input, true);
}

export function generateProsCons(input: {
  decision: string;
  context: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/pros_cons/generate", input, true);
}

export function generateMoviePicker(input: {
  mood: string;
  favorites: string;
  vibe: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/movie_picker/generate", input, true);
}

export function generateMeetingAgenda(input: {
  meeting: string;
  goals: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/meeting_agenda/generate", input, true);
}

export function generateElevatorPitch(input: {
  project: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/elevator_pitch/generate", input, true);
}

export function generateIcebreaker(input: {
  group: string;
  setting: string;
  tone: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/icebreaker/generate", input, true);
}

export function generateBookPicker(input: {
  mood: string;
  favorites: string;
  vibe: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/book_picker/generate", input, true);
}

export function generateStudyPlan(input: {
  topic: string;
  materials: string;
  pace: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/study_plan/generate", input, true);
}

export function generateDateIdeas(input: {
  occasion: string;
  details: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/date_ideas/generate", input, true);
}

export function generateScavengerHunt(input: {
  setting: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/scavenger_hunt/generate", input, true);
}

export function generateMagicSpell(input: {
  character: string;
  effect: string;
  school: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/magic_spell/generate", input, true);
}

export function generateAdCopy(input: {
  product: string;
  audience: string;
  tone: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/ad_copy/generate", input, true);
}

export function generateMagicItem(input: {
  character: string;
  power: string;
  rarity: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/magic_item/generate", input, true);
}

export function generateVideoScript(input: {
  topic: string;
  audience: string;
  format: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/video_script/generate", input, true);
}

export function generatePodcastOutline(input: {
  topic: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/podcast_outline/generate", input, true);
}

export function generateJournalPrompts(input: {
  theme: string;
  focus: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/journal_prompts/generate", input, true);
}

export function generateLessonPlan(input: {
  subject: string;
  learners: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/lesson_plan/generate", input, true);
}

export function generateQuestMaker(input: {
  hero: string;
  world: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/quest_maker/generate", input, true);
}

export function generatePressRelease(input: {
  announcement: string;
  audience: string;
  tone: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/press_release/generate", input, true);
}

export function generateDebatePrep(input: {
  topic: string;
  position: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/debate_prep/generate", input, true);
}

export function generateWeddingVows(input: {
  couple: string;
  story: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/wedding_vows/generate", input, true);
}

export function generateGardenPlan(input: {
  space: string;
  climate: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/garden_plan/generate", input, true);
}

export function generateComicScript(input: {
  story: string;
  world: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/comic_script/generate", input, true);
}

export function generateVocabularyBuilder(input: {
  subject: string;
  focus: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/vocabulary_builder/generate", input, true);
}

export function generateGrantProposal(input: {
  project: string;
  funder: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/grant_proposal/generate", input, true);
}

export function generateBookClub(input: {
  book: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/book_club/generate", input, true);
}

export function generatePetCarePlan(input: {
  pet: string;
  needs: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/pet_care_plan/generate", input, true);
}

export function generatePuzzleMaker(input: {
  theme: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/puzzle_maker/generate", input, true);
}

export function generateTongueTwister(input: {
  theme: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/tongue_twister/generate", input, true);
}

export function generateTimeCapsule(input: {
  occasion: string;
  memories: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/time_capsule/generate", input, true);
}

export function generateBucketList(input: {
  dream: string;
  timeframe: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/bucket_list/generate", input, true);
}

export function generateMeditation(input: {
  focus: string;
  setting: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/meditation/generate", input, true);
}

export function generateMagicTrick(input: {
  theme: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/magic_trick/generate", input, true);
}

export function generateBoardGame(input: {
  theme: string;
  players: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/board_game/generate", input, true);
}

export function generateHashtagGen(input: {
  topic: string;
  platform: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/hashtag_gen/generate", input, true);
}

export function generateFundraiser(input: {
  cause: string;
  goal: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/fundraiser/generate", input, true);
}

export function generateBusinessPlan(input: {
  idea: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/business_plan/generate", input, true);
}

export function generateCodingChallenge(input: {
  topic: string;
  level: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/coding_challenge/generate", input, true);
}

export function generatePhrasebook(input: {
  language: string;
  situation: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/phrasebook/generate", input, true);
}

export function generateScienceExperiment(input: {
  topic: string;
  age_group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/science_experiment/generate", input, true);
}

export function generateArtChallenge(input: {
  theme: string;
  medium: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/art_challenge/generate", input, true);
}

export function generateDanceRoutine(input: {
  dance: string;
  music: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/dance_routine/generate", input, true);
}

export function generateCraftProject(input: {
  project: string;
  materials: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/craft_project/generate", input, true);
}

export function generateSuperhero(input: {
  hero: string;
  city: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/superhero/generate", input, true);
}

export function generateMocktail(input: {
  flavor: string;
  occasion: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/mocktail/generate", input, true);
}

export function generateFortuneCookie(input: {
  theme: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/fortune_cookie/generate", input, true);
}

export function generateCampingGuide(input: {
  place: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/camping_guide/generate", input, true);
}

export function generateCompliment(input: {
  person: string;
  occasion: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/compliment/generate", input, true);
}


export function generatePicnicPlan(input: {
  spot: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/picnic_plan/generate", input, true);
}

export function generateStargazing(input: {
  place: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/stargazing/generate", input, true);
}

export function generatePhotoChallenge(input: {
  theme: string;
  camera: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/photo_challenge/generate", input, true);
}

export function generateKindnessChallenge(input: {
  group: string;
  occasion: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/kindness_challenge/generate", input, true);
}

export function generateKaraokeNight(input: {
  theme: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/karaoke_night/generate", input, true);
}

export function generatePuppetShow(input: {
  story: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/puppet_show/generate", input, true);
}

export function generatePartyPlan(input: {
  occasion: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/party_plan/generate", input, true);
}

export function generateCampfireStory(input: {
  theme: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/campfire_story/generate", input, true);
}

export function generateTreasureMap(input: {
  place: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/treasure_map/generate", input, true);
}

export function generateRobotDesign(input: {
  job: string;
  trait: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/robot_design/generate", input, true);
}

export function generateGameNight(input: {
  theme: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/game_night/generate", input, true);
}

export function generateLullaby(input: {
  theme: string;
  audience: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/lullaby/generate", input, true);
}

export function generateTalentShow(input: {
  theme: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/talent_show/generate", input, true);
}

export function generateSleepoverPlan(input: {
  theme: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/sleepover_plan/generate", input, true);
}

export function generateSnowDayPlan(input: {
  theme: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/snow_day_plan/generate", input, true);
}

export function generateTreehouseDesign(input: {
  theme: string;
  trait: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/treehouse_design/generate", input, true);
}

export function generateSecretHandshake(input: {
  club: string;
  vibe: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/secret_handshake/generate", input, true);
}

export function generateParadePlan(input: {
  theme: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/parade_plan/generate", input, true);
}

export function generateBeachDayPlan(input: {
  theme: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/beach_day_plan/generate", input, true);
}

export function generateBlanketFort(input: {
  theme: string;
  trait: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/blanket_fort/generate", input, true);
}

export function generateLemonadeStand(input: {
  theme: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/lemonade_stand/generate", input, true);
}

export function generateKiteDesign(input: {
  theme: string;
  trait: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/kite_design/generate", input, true);
}

export function generateRainDayPlan(input: {
  theme: string;
  group: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/rain_day_plan/generate", input, true);
}

export function generateClubRules(input: {
  club: string;
  vibe: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/club_rules/generate", input, true);
}

export function generateSnowGlobe(input: {
  theme: string;
  trait: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/snow_globe/generate", input, true);
}

export function generatePaperAirplane(input: {
  theme: string;
  trait: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/paper_airplane/generate", input, true);
}

export function generateFortuneTeller(input: {
  theme: string;
  vibe: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/fortune_teller/generate", input, true);
}

export function generateMagicPotion(input: {
  theme: string;
  trait: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/magic_potion/generate", input, true);
}

export function generateDragonEgg(input: {
  theme: string;
  trait: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/dragon_egg/generate", input, true);
}

export function generateSecretCode(input: {
  club: string;
  vibe: string;
  style: string;
  count: number;
}): Promise<ApiResult<{ creation: MakerCreation; usage: MakerUsage }>> {
  return godPost("v1/makers/secret_code/generate", input, true);
}

export function startStoryFromIdea(
  creationId: string,
  ideaIndex: number,
): Promise<
  ApiResult<{
    story_id: string;
    world_id: string;
    title: string;
    stage: string;
    story_path: string;
  }>
> {
  return godPost(`v1/makers/story_idea/${creationId}/start-story`, { idea_index: ideaIndex }, true);
}

export function fetchProfilePicture(): Promise<
  ApiResult<{ profile_picture: MakerCreation | null; avatar_url: string | null }>
> {
  return godGet("v1/makers/profile-picture", true);
}

export function applyProfilePicture(
  creationId: string,
): Promise<ApiResult<{ profile_picture: MakerCreation | null; avatar_url: string | null }>> {
  return godPost(`v1/makers/profile-picture/${creationId}/apply`, {}, true);
}

export function deleteCreation(id: string): Promise<ApiResult<null>> {
  return godDelete<null>(`v1/makers/creations/${id}`, true);
}
