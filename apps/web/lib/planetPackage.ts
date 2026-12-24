/* Planet Package system (Dec 23, 2026 depth wave — James: "Continue
 * working on everything and building everything like the characters
 * on each planet and the quests on each planet and movie themes and
 * TV show themes and game themes and mini games and all types of
 * stuff for each planet add app Feature and skills and Tool feature
 * and skills to them planets as well").
 *
 * Every one of the 1,000,153 planets (250,153 apps/tools + 250,000 movie
 * + 250,000 game + 250,000 TV incl. 80,000 cartoon) resolves a COMPLETE deterministic
 * package from its seed — no per-planet assets, same planet always
 * regenerates the same package:
 *   core app/tool (front-and-center, never gated)
 *   + app feature with skills   + tool feature with skills
 *   + skill chips from the real 80-skill taxonomy (mirrors
 *     apps/api/core/tool_skills.py ids/labels/surfaces)
 *   + coherent theme (genre/setting/era/tone/biome/palette/ambience/
 *     music/art style/culture/festival/weather)
 *   + cast life (home/family/job/routine/hobby per character)
 *   + quest chain (main + side + emergent, villain, diplomacy path)
 *   + assigned playable mini-game engine (15 engines universe-wide)
 *   + population tier (500+/1,000+/2,500+/5,000+) with districts
 *   + living-world encounter that rotates by visit day
 * HONEST: generated catalog packages + handcrafted flagships
 * (Magic Pot World, Team Magic Avenge, Magic Royale AI, Starwire
 * Prime, Starquest Nexus). Original names/themes only — general
 * genre archetypes, no copied titles/characters/scenes/music.
 * Credits: browsing/preview free; actions inside features cost
 * credits on success (owner James always 0). Core never gated. */

export type PlanetClass = "app" | "tool" | "movie" | "game" | "tv" | "featured";

export interface SkillDef { id: string; label: string; group: string; surface: string }

/* The real 80-skill taxonomy (mirror of apps/api/core/tool_skills.py). */
export const SKILL_TAXONOMY: SkillDef[] = [
  ["text_to_image","Text to image","image","/makers"],["image_editing","Image editing","image","/media-editor"],
  ["background_removal","Background removal","utility","/real-tools"],["image_upscaling","Image upscaling","image","/media-editor"],
  ["logo_branding","Logo & branding","design","/makers"],["avatar_character","Avatars & characters","image","/makers"],
  ["color_palette","Color & palette","design","/real-tools"],["ui_design","UI / web design","design","/makers"],
  ["presentation","Presentations & slides","design","/makers"],["text_to_video","Text to video","video","/videos"],
  ["video_editing","Video editing","video","/media-editor"],["animation","Animation","video","/videos"],
  ["captions_subtitles","Captions & subtitles","video","/real-tools"],["model_3d","3D generation","3d","/studios"],
  ["game_dev","Game development","games","/studios"],["text_to_speech","Text to speech","voice_audio","/audiobooks"],
  ["voice_cloning","Voice cloning","voice_audio","/audio"],["transcription","Transcription (speech to text)","voice_audio","/audio"],
  ["music_generation","Music generation","voice_audio","/music"],["audio_editing","Audio editing","voice_audio","/audio"],
  ["podcast","Podcasts","voice_audio","/audio"],["writing","Writing & copy","writing","/makers"],
  ["summarization","Summarization","writing","/real-tools"],["translation","Translation","writing","/makers"],
  ["grammar_editing","Grammar & editing","writing","/real-tools"],["resume_career","Resume & career","business","/makers"],
  ["social_media","Social media","business","/makers"],["marketing_seo","Marketing & SEO","business","/makers"],
  ["chat_assistant","Chat & assistants","chat_llm","/assistant-maker"],["agents_automation","Agents & automation","chat_llm","/my-agents"],
  ["research_search","Research & search","chat_llm","/search"],["rag_knowledge","RAG & knowledge base","data_ml","/search"],
  ["prompt_engineering","Prompt engineering","chat_llm","/real-tools"],["code_generation","Code generation","coding","/makers"],
  ["code_review_debug","Debugging & code review","coding","/my-agents"],["app_builder","App & website building","coding","/makers"],
  ["data_tools_dev","Dev data tools (JSON/regex/SQL)","coding","/real-tools"],["data_analysis","Data analysis","data_ml","/real-tools"],
  ["machine_learning","Machine learning models","data_ml","/search"],["ocr_extraction","OCR & extraction","data_ml","/real-tools"],
  ["finance_trading","Finance & trading (paper)","business","/crypto-agents"],["tutoring_study","Tutoring & study","learning","/makers"],
  ["productivity","Productivity & planning","business","/real-tools"],["documents_pdf","Documents & PDF","utility","/real-tools"],
  ["converters_calculators","Converters & calculators","utility","/tools"],["qr_codes","QR codes","utility","/tools"],
  ["security_privacy","Security & privacy","utility","/real-tools"],["health_fitness","Health & fitness","learning","/makers"],
  ["email_communication","Email & communication","business","/makers"],["companion_care","Companions & character care","companions","/haven"],
  ["life_planning","Life planning & habits","life","/orbit-life"],["meeting_intelligence","Meeting intelligence","business","/orbit-life"],
  ["personal_knowledge","Personal knowledge & second brain","data_ml","/orbit-life"],["travel_local","Travel & local planning","life","/orbit-life"],
  ["family_safe","Family & kids-safe creation","learning","/orbit-life"],["simulation_whatif","Simulation & what-if modeling","data_ml","/orbit-life"],
  ["accessibility_tools","Accessibility tools","utility","/workbench"],["remix_extend","Remix, extend & cover","voice_audio","/mirrorforge"],
  ["voice_emotion","Voice emotion & direction","voice_audio","/mirrorforge"],["spaced_repetition","Flashcards & spaced repetition","learning","/mirrorforge"],
  ["brand_identity","Brand identity systems","design","/mirrorforge"],["citation_trail","Citations & source trail","chat_llm","/mirrorforge"],
  ["audio_mastering","Stems & audio mastering","voice_audio","/mirrorforge"],["avatar_performance","Avatar performance & talk scenes","image","/mirrorforge"],
  ["storyboard_direction","Storyboard & shot direction","video","/mirrorforge"],["virtual_world_quests","Virtual worlds & quests","games","/starquest"],
  ["world_building","World & planet building","games","/my-galaxy"],["quest_design","Quest & mini-game design","games","/starquest"],
  ["citizen_brain_design","Citizen & character brain design","companions","/haven"],["live_presence_social","Live presence & social worlds","companions","/network"],
  ["creator_marketplace","Creator marketplace & publishing","business","/creator-commission"],["deep_research_reports","Deep research reports","chat_llm","/search"],
  ["media_restoration","Media restoration & cleanup","image","/media-editor"],["voice_acting","Voice acting & character voices","voice_audio","/voice"],
  ["interactive_story","Interactive stories & choices","writing","/stories"],["data_storytelling","Data storytelling & dashboards","data_ml","/workbench"],
  ["workflow_chaining","Workflow chaining (Dreamweave)","chat_llm","/create"],["localization","Multilingual localization","writing","/makers"],
  ["safety_moderation","Safety, moderation & trust","utility","/real-tools"],["planet_economy","Planet economy & credits design","business","/pricing"],
].map(([id, label, group, surface]) => ({ id, label, group, surface }));

const SKILL_BY_ID = new Map(SKILL_TAXONOMY.map((s) => [s.id, s]));
export function skillById(id: string): SkillDef {
  return SKILL_BY_ID.get(id) ?? SKILL_TAXONOMY[0];
}
export function skillByLabel(label: string): SkillDef | undefined {
  const t = label.trim().toLowerCase();
  return SKILL_TAXONOMY.find((s) => s.label.toLowerCase() === t || s.id === t.replace(/[^a-z0-9]+/g, "_"));
}

export function planetHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: string) {
  let a = planetHash(seed) || 1;
  return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 100000) / 100000; };
}
const pick = <T,>(r: () => number, arr: readonly T[]): T => arr[Math.floor(r() * arr.length) % arr.length];
function pickDistinct<T>(r: () => number, arr: readonly T[], n: number): T[] {
  const out: T[] = []; const seen = new Set<number>(); let guard = 0;
  while (out.length < Math.min(n, arr.length) && guard++ < 200) {
    const i = Math.floor(r() * arr.length) % arr.length;
    if (!seen.has(i)) { seen.add(i); out.push(arr[i]); }
  }
  return out;
}

/* Genre → skill ids, so a planet's skills match its theme instead of
 * rotating blindly. Falls back to class defaults + seeded picks. */
const GENRE_SKILLS: Record<string, string[]> = {
  "Space Opera": ["text_to_video","storyboard_direction","writing","music_generation"],
  "Wizard Fantasy": ["writing","text_to_image","avatar_character","family_safe","interactive_story"],
  "Dino Adventure": ["animation","text_to_image","tutoring_study","family_safe"],
  "Superhero": ["avatar_character","animation","storyboard_direction","social_media"],
  "Pirate Seas": ["writing","music_generation","travel_local","text_to_image"],
  "Desert Epic": ["text_to_image","storyboard_direction","writing","simulation_whatif"],
  "Neon Cyber": ["code_generation","ui_design","app_builder","security_privacy"],
  "Friendly Haunted": ["writing","animation","family_safe","audio_editing"],
  "Candy Wonder": ["text_to_image","color_palette","family_safe","logo_branding"],
  "Undersea": ["animation","text_to_image","health_fitness","tutoring_study"],
  "Jungle Temple": ["research_search","tutoring_study","travel_local","ocr_extraction"],
  "Wild West": ["writing","music_generation","text_to_image","storyboard_direction"],
  "Spy Thriller": ["research_search","security_privacy","writing","agents_automation"],
  "Robot City": ["agents_automation","code_generation","chat_assistant","machine_learning","citizen_brain_design"],
  "Fairy Tale": ["writing","text_to_speech","family_safe","text_to_image"],
  "Heist Caper": ["productivity","simulation_whatif","writing","data_analysis"],
  "Musical": ["music_generation","voice_emotion","remix_extend","podcast"],
  "Mystery Manor": ["research_search","citation_trail","writing","rag_knowledge"],
  "Kaiju-Sized Friends": ["animation","model_3d","family_safe","text_to_video"],
  "Time Voyage": ["simulation_whatif","research_search","writing","personal_knowledge"],
  "Platform Quest": ["game_dev","animation","virtual_world_quests","avatar_character"],
  "Racing Nebula": ["game_dev","model_3d","virtual_world_quests","simulation_whatif"],
  "Puzzle Temple": ["game_dev","tutoring_study","spaced_repetition","virtual_world_quests"],
  "Tower Defense Garden": ["game_dev","simulation_whatif","data_analysis","virtual_world_quests"],
  "Rhythm Arena": ["music_generation","audio_mastering","game_dev","remix_extend"],
  "Stealth Garden": ["game_dev","virtual_world_quests","security_privacy","animation"],
  "Builder Sandbox": ["game_dev","model_3d","app_builder","ui_design","world_building"],
  "Rogue-Lite Delve": ["game_dev","virtual_world_quests","simulation_whatif","writing"],
  "Kart Carnival": ["game_dev","animation","virtual_world_quests","color_palette"],
  "Fishing Odyssey": ["game_dev","health_fitness","life_planning","virtual_world_quests"],
  "Farm Galaxy": ["game_dev","life_planning","productivity","simulation_whatif"],
  "Dungeon Delve": ["game_dev","writing","virtual_world_quests","avatar_character"],
  "Space Shooter": ["game_dev","model_3d","virtual_world_quests","animation"],
  "Word Wizardry": ["writing","grammar_editing","translation","tutoring_study"],
  "Memory Maze": ["spaced_repetition","tutoring_study","personal_knowledge","game_dev"],
  "Cooking Chaos": ["health_fitness","life_planning","productivity","family_safe"],
  "Pet Paradise": ["companion_care","avatar_character","family_safe","life_planning"],
  "City Builder": ["simulation_whatif","data_analysis","productivity","ui_design"],
  "Treasure Hunt": ["research_search","travel_local","virtual_world_quests","ocr_extraction"],
  "Boss Challenge": ["game_dev","virtual_world_quests","avatar_performance","animation","quest_design"],
  "Corporate Hero Satire": ["social_media","marketing_seo","writing","brand_identity"],
  "Superhero Academy": ["avatar_character","tutoring_study","animation","family_safe"],
  "Space Opera Crew": ["writing","storyboard_direction","chat_assistant","music_generation"],
  "Fantasy Epic Kingdom": ["writing","text_to_image","text_to_speech","storyboard_direction"],
  "Detective Procedural": ["research_search","citation_trail","rag_knowledge","writing"],
  "Hospital Heroes": ["health_fitness","tutoring_study","summarization","meeting_intelligence"],
  "Courtroom Drama": ["writing","research_search","citation_trail","documents_pdf"],
  "Workplace Comedy": ["productivity","email_communication","meeting_intelligence","social_media"],
  "Sitcom Neighborhood": ["writing","family_safe","life_planning","social_media"],
  "Animated Adventure": ["animation","text_to_video","avatar_character","family_safe"],
  "Teen Academy": ["tutoring_study","spaced_repetition","life_planning","family_safe"],
  "Cooking Competition": ["health_fitness","social_media","video_editing","life_planning"],
  "Reality Challenge Island": ["virtual_world_quests","social_media","simulation_whatif","video_editing"],
  "Survival Island": ["simulation_whatif","life_planning","health_fitness","travel_local"],
  "Western Town": ["writing","music_generation","text_to_image","travel_local"],
  "Spy Agency": ["security_privacy","agents_automation","research_search","code_generation"],
  "Time Travel Team": ["simulation_whatif","research_search","writing","personal_knowledge"],
  "Mild Mystery Anthology": ["writing","audio_editing","podcast","research_search"],
  "Family Saga": ["writing","family_safe","life_planning","personal_knowledge"],
  "Sports Team Season": ["health_fitness","data_analysis","social_media","video_editing"],
  "Music Band Tour": ["music_generation","audio_mastering","social_media","podcast","voice_acting"],
  "Newsroom Live": ["research_search","summarization","citation_trail","social_media","deep_research_reports"],
  "Science Lab Squad": ["machine_learning","data_analysis","research_search","tutoring_study"],
  "Mystery Small Town": ["writing","research_search","rag_knowledge","podcast"],
  "Villain-of-the-Week": ["avatar_character","writing","animation","virtual_world_quests"],
};
const CLASS_SKILLS: Record<PlanetClass, string[]> = {
  app: ["chat_assistant","agents_automation","app_builder","prompt_engineering"],
  tool: ["productivity","converters_calculators","documents_pdf","data_analysis"],
  movie: ["text_to_video","storyboard_direction","writing","music_generation"],
  game: ["game_dev","virtual_world_quests","animation","avatar_character"],
  tv: ["writing","storyboard_direction","social_media","avatar_character"],
  featured: ["virtual_world_quests","companion_care","writing","text_to_image"],
};

export interface PlanetFeature {
  name: string; blurb: string; href: string; skillIds: string[]; creditNote: string;
}

/* App features: a usable Magic of AI Multiverse app experience themed to the
 * planet. Tool features: a practical utility orbiting the same world.
 * Both link to real in-app surfaces (≤1 tap from the planet sheet). */
const APP_FEATURES: Record<PlanetClass, PlanetFeature[]> = {
  movie: [
    { name: "Scene Maker Studio", blurb: "Stage your own original scene on this planet — cast, camera, captions, CGI-style cutscene render.", href: "/videos", skillIds: ["text_to_video","storyboard_direction","animation"], creditNote: "Video actions cost credits on success" },
    { name: "Trailer Forge", blurb: "Cut a trailer for this world with soundtrack and title cards, then publish it to Starwire Prime.", href: "/videos", skillIds: ["video_editing","music_generation","captions_subtitles"], creditNote: "Video actions cost credits on success" },
    { name: "Cast & Costume Creator", blurb: "Design original characters in this planet's style family — outfits, effects, voices, character sheets.", href: "/avatar-creator", skillIds: ["avatar_character","companion_care","color_palette"], creditNote: "Character creation costs credits on success" },
    { name: "Soundtrack Songforge", blurb: "Compose this planet's theme song — lyrics, style, two takes, WAV download, music-video handoff.", href: "/music", skillIds: ["music_generation","remix_extend","voice_emotion"], creditNote: "Music actions cost credits on success" },
    { name: "Poster Atelier", blurb: "Paint original poster art and wallpapers in this world's palette and art style.", href: "/images", skillIds: ["text_to_image","logo_branding","brand_identity"], creditNote: "Image actions cost credits on success" },
    { name: "Audiobook Chapters", blurb: "Turn this planet's story into narrated chapters with a voice cast and ambient bed.", href: "/audiobooks", skillIds: ["text_to_speech","writing","voice_emotion"], creditNote: "Audiobook actions cost credits on success" },
  ],
  game: [
    { name: "Level Maker Playground", blurb: "Build your own level in this planet's biome and mechanic — playtest, then share with friends.", href: "/studios", skillIds: ["game_dev","virtual_world_quests","model_3d"], creditNote: "Build actions cost credits on success" },
    { name: "Hero & Companion Forge", blurb: "Design your player hero and companion for this world — look, effect, voice, personality.", href: "/avatar-creator", skillIds: ["avatar_character","companion_care","avatar_performance"], creditNote: "Character creation costs credits on success" },
    { name: "Quest Story Studio", blurb: "Write the next quest arc for this planet — villains, choices, rewards — with AI drafting help.", href: "/workbench", skillIds: ["writing","virtual_world_quests","prompt_engineering"], creditNote: "Writing actions cost credits on success" },
    { name: "Arena Soundtrack Studio", blurb: "Compose battle, victory and exploration themes matched to this planet's mood.", href: "/music", skillIds: ["music_generation","audio_mastering","remix_extend"], creditNote: "Music actions cost credits on success" },
    { name: "Sprite & World Art Canvas", blurb: "Generate original sprites, banners and world art in this planet's style family.", href: "/images", skillIds: ["text_to_image","animation","color_palette"], creditNote: "Image actions cost credits on success" },
    { name: "Speedrun Cinema", blurb: "Record and edit highlight reels of your runs with captions and soundtrack.", href: "/videos", skillIds: ["video_editing","captions_subtitles","social_media"], creditNote: "Video actions cost credits on success" },
  ],
  tv: [
    { name: "Episode Maker", blurb: "Produce your own episode of this show-world — scenes, cast lines, cliffhanger, publish 90/10.", href: "/videos", skillIds: ["text_to_video","storyboard_direction","writing"], creditNote: "Video actions cost credits on success" },
    { name: "Script & Story Room", blurb: "Write episode scripts with the cast's voices, season arcs and B-plots in Inkstar Canvas.", href: "/workbench", skillIds: ["writing","grammar_editing","summarization"], creditNote: "Writing actions cost credits on success" },
    { name: "Ensemble Cast Creator", blurb: "Add your own original character to the ensemble — look, personality, voice, catchphrase.", href: "/avatar-creator", skillIds: ["avatar_character","companion_care","avatar_performance"], creditNote: "Character creation costs credits on success" },
    { name: "Theme Song Studio", blurb: "Compose the opening theme this show deserves — hooks, harmonies, remix takes.", href: "/music", skillIds: ["music_generation","remix_extend","voice_emotion"], creditNote: "Music actions cost credits on success" },
    { name: "Fan Theory & Trivia Hub", blurb: "Research lore, build trivia decks and theory boards with cited sources.", href: "/search", skillIds: ["research_search","citation_trail","tutoring_study"], creditNote: "Search actions cost credits on success" },
    { name: "Watch-Party Quest Hub", blurb: "Gather your party for episode quests and mini-games in the center galaxy.", href: "/starquest", skillIds: ["virtual_world_quests","social_media","companion_care"], creditNote: "Quest actions cost credits on success" },
  ],
  app: [
    { name: "Dreamweave Workflow", blurb: "Chain this app planet into a multi-studio workflow — song to video, story to audiobook, idea to app.", href: "/create", skillIds: ["agents_automation","prompt_engineering","app_builder"], creditNote: "Workflow planning costs credits on success" },
    { name: "Companion & Avatar Studio", blurb: "Give this planet a face — design the companion who greets your users here.", href: "/haven", skillIds: ["companion_care","avatar_character","chat_assistant"], creditNote: "Creation actions cost credits on success" },
    { name: "Assistant Maker Dock", blurb: "Build a personal assistant tuned to this app's skills and let it work your projects.", href: "/assistant-maker", skillIds: ["chat_assistant","agents_automation","personal_knowledge"], creditNote: "Assistant creation costs credits on success" },
    { name: "Maker Constellation Port", blurb: "154 makers orbit nearby — logos, stories, plans, decks and more, one portal away.", href: "/makers", skillIds: ["writing","logo_branding","presentation"], creditNote: "Maker actions cost credits on success" },
    { name: "Agent Crew Bay", blurb: "Design little robot agents with faces and roles, then send them to work this app planet's skills.", href: "/ship-ai", skillIds: ["agents_automation","chat_assistant","avatar_character"], creditNote: "Agent creation and tasks cost credits on success" },
    { name: "Launch & Publish Dock", blurb: "Publish what you build here to Starwire Prime and the one-of-one marketplace — apps/websites earn you 90%, James 10%.", href: "/starwire", skillIds: ["app_builder","marketing_seo","social_media"], creditNote: "Publishing/listing costs credits on success" },
  ],
  tool: [
    { name: "Galaxy Workbench Bench", blurb: "Writing, slides, charts, study decks, code and access tools beside this planet's core.", href: "/workbench", skillIds: ["writing","presentation","data_analysis","code_generation"], creditNote: "Workbench generations cost credits on success" },
    { name: "Wonder Tools Rack", blurb: "Real utilities — converters, calculators, QR, captions, palettes — no AI guesswork.", href: "/real-tools", skillIds: ["converters_calculators","qr_codes","color_palette"], creditNote: "Tool runs cost credits on success" },
    { name: "Research Observatory", blurb: "Cited multi-provider search to verify anything this planet claims.", href: "/search", skillIds: ["research_search","citation_trail","summarization"], creditNote: "Search actions cost credits on success" },
    { name: "Media Editor Bay", blurb: "Trim, caption, enhance and restyle media made on this planet.", href: "/media-editor", skillIds: ["video_editing","image_editing","captions_subtitles"], creditNote: "Editor actions cost credits on success" },
    { name: "Oracle Search Portal", blurb: "Search the real internet from this tool planet — cited answers, news, images and video modes.", href: "/search-planet", skillIds: ["research_search","citation_trail","summarization"], creditNote: "Search actions cost credits on success" },
    { name: "Credit Store & Upgrades", blurb: "Every world carries its own Credit Pack Store — refill credits here without leaving this planet.", href: "/pricing", skillIds: ["productivity","finance_trading","life_planning"], creditNote: "Viewing pricing is free; packs are all-sales-final purchases" },
  ],
  featured: [
    { name: "Starquest Center Galaxy", blurb: "The game heart of the universe — zones, quests, mini-games, ships and portals to every class.", href: "/starquest", skillIds: ["virtual_world_quests","game_dev","companion_care"], creditNote: "Quest actions cost credits on success" },
    { name: "Dreamweave Workflow", blurb: "Assemble a chain across studios, makers and planets from one typed dream.", href: "/create", skillIds: ["agents_automation","prompt_engineering","app_builder"], creditNote: "Workflow planning costs credits on success" },
  ],
};

const TOOL_FEATURES: PlanetFeature[] = [
  { name: "Caption Smith", blurb: "Captions and subtitles for anything you film or publish from this planet.", href: "/real-tools", skillIds: ["captions_subtitles","transcription","accessibility_tools"], creditNote: "Tool runs cost credits on success" },
  { name: "Palette & Brand Picker", blurb: "Pull this planet's colors into palettes, logos and brand kits.", href: "/real-tools", skillIds: ["color_palette","brand_identity","logo_branding"], creditNote: "Tool runs cost credits on success" },
  { name: "Prompt Tuner Bench", blurb: "Sharpen prompts for this world's art, music, scenes and characters.", href: "/real-tools", skillIds: ["prompt_engineering","writing","grammar_editing"], creditNote: "Tool runs cost credits on success" },
  { name: "Quest Checklist Planner", blurb: "Plan routes, steps and rewards across neighboring mixed planets.", href: "/workbench", skillIds: ["productivity","life_planning","personal_knowledge"], creditNote: "Planner generations cost credits on success" },
  { name: "Trivia & Study Deck", blurb: "Flashcards and quizzes from this planet's lore, skills and cast.", href: "/workbench", skillIds: ["spaced_repetition","tutoring_study","summarization"], creditNote: "Deck generations cost credits on success" },
  { name: "Name Forge", blurb: "Original names for characters, ships, quests and worlds in this planet's culture.", href: "/makers", skillIds: ["writing","brand_identity","prompt_engineering"], creditNote: "Maker actions cost credits on success" },
  { name: "Comet Charts", blurb: "Chart scores, seasons, economies and progress from this world.", href: "/workbench", skillIds: ["data_analysis","presentation","simulation_whatif"], creditNote: "Chart generations cost credits on success" },
  { name: "Source Trail Verifier", blurb: "Check claims and gather citations before you publish from this planet.", href: "/search", skillIds: ["citation_trail","research_search","rag_knowledge"], creditNote: "Search actions cost credits on success" },
  { name: "Access Pack", blurb: "Alt text, contrast, captions and easy-read versions of this planet's creations.", href: "/workbench", skillIds: ["accessibility_tools","captions_subtitles","translation"], creditNote: "Access generations cost credits on success" },
  { name: "Launchpad Templates", blurb: "Publish-ready templates for apps, episodes, quests and listings from this world.", href: "/workbench", skillIds: ["app_builder","ui_design","documents_pdf"], creditNote: "Template generations cost credits on success" },
  { name: "Voice Note Studio", blurb: "Record, transcribe and voice-design spoken lines for this planet's cast and citizens.", href: "/voice", skillIds: ["text_to_speech","transcription","voice_emotion"], creditNote: "Voice actions cost credits on success" },
  { name: "Wallpaper & Poster Press", blurb: "Turn this world's palette and landmarks into wallpapers, posters and banners.", href: "/wallpapers", skillIds: ["text_to_image","color_palette","brand_identity"], creditNote: "Image actions cost credits on success" },
  { name: "Journey Route Planner", blurb: "Plan a mixed-class route from this planet through neighbors, kin and citizen referrals.", href: "/network", skillIds: ["travel_local","productivity","research_search"], creditNote: "Travel actions cost credits on success; previews free" },
  { name: "Home Galaxy Annex", blurb: "Build your own invite-only home galaxy inspired by this planet — up to 15 worlds with friends.", href: "/my-galaxy", skillIds: ["virtual_world_quests","app_builder","companion_care"], creditNote: "Home-planet creation costs credits on success" },
];

export const ART_STYLES = [
  "Soft Cinematic Storybook","Clay-Sculpted Tale","Watercolor Tale","Neon Cosmic",
  "Crystal Prism","Retro Cartoon","Steampunk Brass","Forest Spirit","Ocean Pearl",
  "Candy Nebula","Paper-Cut Collage","Voxel Quest",
] as const;

const PALETTES = ["aurora teal & gold","nebula violet & rose","ember orange & deep plum","pearl white & ocean blue","candy pink & mint","brass & burgundy","forest emerald & firefly yellow","ice silver & sapphire","sunset coral & indigo","crystal cyan & magenta","honey amber & cream","midnight navy & starlight"];
const AMBIENCES = ["floating lanterns and soft chimes","rain on brass rooftops, distant tram bells","fireflies over still water","market chatter and spice-sweet air","wind through crystal spires","cozy hearth crackle and page turns","harbor gulls and rope-creak docks","neon hum and holographic rain","birdsong in talking trees","low synth pads under starlight","festival drums far away","quiet snow and aurora shimmer"];
const MUSIC_STYLES = ["orchestral storybook waltz","lo-fi nebula beats","brass band parade","crystal harp arpeggios","retro synth adventure","folk strings and flute","cinematic choir swells","jazz-noir piano","taiko-and-strings heroics","music-box lullaby","electro swing carnival","ambient drone and bells"];
const CULTURES = ["greeting guests with a shared song verse","trading stories instead of coins at market","naming children after comets they were born under","leaving a lantern lit for travelers","settling disputes with cooking contests","keeping a public dream journal in the plaza","thanking tools aloud before use","celebrating first attempts more than perfect ones","mapping feelings as weather in daily speech","adopting stray robots and creatures alike"];
const FESTIVALS = ["Lantern Release Night","Comet Return Fair","First Song Festival","Kindness Tournament Week","Harvest of Stars","Mask & Moon Carnival","Great Story Swap","Aurora Market Days","Companion Parade","New Season Premiere Night"];
const WEATHERS = ["starlight drizzle","aurora clear skies","nebula fog rolling in","golden hour all afternoon","gentle comet showers","warm festival breeze","crystal frost sparkle","cozy rain, indoor markets open"];
const DISTRICTS = ["Arrival Portal Plaza","Market Row","Maker Workshops","Storyteller Square","Companion Grove","Quest Board Terrace","Harbor & Ship Docks","Library Steps","Festival Green","Character Homes Lane","Mini-Game Arcade","Observatory Hill"];
const HOMES = ["a lantern-lit treehouse","a crystal dome cottage","a brass tram-car home","a pearl-shell bungalow","a floating-island cabin","a mushroom-cap cottage","a converted observatory loft","a candy-nebula townhouse","a harbor houseboat","a voxel-block villa","a paper-lantern apartment","a forest-spirit hollow"];
const FAMILIES = ["lives with a partner and a comet cat","shares home with two siblings and a grandparent storyteller","adopted a shy robot and a moon fox","lives with a best friend and a garden of singing plants","raises a young dragonling with a co-parent crew","lives solo but hosts the whole street for supper","part of a big guild household of makers","lives with an elder mentor and three apprentices"];
const JOBS = ["portal greeter","quest board keeper","market baker","ship dock engineer","lore librarian","mini-game referee","companion caretaker","festival organizer","map cartographer","tool tuner","storyteller for hire","garden tender"];
const HOBBIES = ["collecting comet postcards","teaching sprites to harmonize","building tiny model planets","racing paper gliders","growing glow-fruit","writing cliffhanger chapters","restoring old robots","choreographing lantern dances","cataloguing cloud shapes","brewing experimental teas"];
const ROUTINES = [
  "dawn market run → morning shift → plaza lunch → evening quest board → stargazing",
  "slow breakfast at home → workshop hours → companion walk → festival rehearsal",
  "early patrol of the docks → tutoring apprentices → market deals → story circle",
  "garden rounds → core-tool studio time → neighbor visits → moonlit journaling",
];

export interface CastLife { home: string; family: string; job: string; hobby: string; routine: string }
export function lifeForCharacter(characterName: string, planet: string): CastLife {
  const r = rng(`${planet}|${characterName}|life-v1`);
  return {
    home: pick(r, HOMES), family: pick(r, FAMILIES), job: pick(r, JOBS),
    hobby: pick(r, HOBBIES), routine: pick(r, ROUTINES),
  };
}

export const MINI_ENGINES = [
  { id: "trivia", name: "Planet Trivia Trial", how: "Answer 3 questions about this very planet — its theme, core and cast culture." },
  { id: "hidden", name: "Hidden Star Hunt", how: "Three stars hide in the 5×5 sky grid. Find them all in 8 taps." },
  { id: "sorting", name: "Cargo Sort Sprint", how: "Tap the cargo in order from lightest to heaviest before the dock bell." },
  { id: "rhythm", name: "Rhythm Ring Timing", how: "Stop the sweeping marker inside the golden zone, three rounds in a row." },
  { id: "pattern", name: "Puzzle Lock Pattern", how: "Watch the lock glyphs, then repeat the pattern to open the vault." },
  { id: "target", name: "Sparkle Target Range", how: "Hit 5 moving sparkle targets — family-safe, no weapons, just timing." },
  { id: "number", name: "Comet Number Trail", how: "Spot the pattern in the comet numbers and pick what comes next." },
  { id: "story", name: "Story Choice Crossroads", how: "Three choices, one kind ending — pick the path the cast would cheer." },
  { id: "builder", name: "Starlight Builder", how: "Place 6 starlight blocks to complete the planet's bridge silhouette." },
  { id: "care", name: "Companion Care Round", how: "Choose the right care actions in order for a tired companion." },
  { id: "maze", name: "Nebula Maze Steps", how: "Guide the explorer through the maze gates — one wrong turn resets the row." },
  { id: "race", name: "Hover Dash Tap Race", how: "Alternate left/right thrusters to reach the finish before time runs out." },
  { id: "constellation", name: "Constellation Connect", how: "Tap the scattered stars in number order 1 to 6 to draw this planet's constellation." },
  { id: "echo", name: "Echo Chime Rounds", how: "Watch the chime sequence, repeat it — it grows by one each round, three rounds to win." },
  { id: "garden", name: "Glow Garden Tending", how: "Four glow-flowers hide among sixteen blooms. Find them all in 7 taps before nightfall." },
] as const;
export type MiniEngineId = (typeof MINI_ENGINES)[number]["id"];

const OBJECTIVES = [
  "rescue","escort","race","mystery detective work","puzzle locks","crafting and forging",
  "potion and recipe brewing","building and decorating","planet defense","stealth and sneaking",
  "diplomacy and negotiation","trading and market deals","teaching and tutoring","creature care",
  "exploration and mapping","hidden-object hunt","rhythm and music performance","story choices",
  "app and tool creation","research and citation hunt","repair and heal the planet",
  "festival event","tournament","heroic recovery mission","time trial","boss battle",
  "constellation charting","echo chime performance","glow-garden restoration",
  "citizen brain tuning","one-of-one marketplace debut","welcome-party hosting",
];
const VILLAIN_KINDS = ["Trickster","Collector","Corrupted Guardian","Rival Champion","Shadow Echo","Greedy Merchant","Rogue Robot","Storm Spirit","Puzzle Keeper","Jealous Creator","Cosmic Tyrant","Misunderstood Creature","Copycat Forger","Silence Keeper","Market Monopolist","Lost Echo"];
const ENCOUNTERS = [
  "A traveling merchant just docked with rare cosmetic patterns and a rumor about a neighboring planet.",
  "Festival rehearsal is spilling into the plaza — the cast needs one more performer.",
  "A young citizen lost their companion near the docks and is asking explorers for help.",
  "The quest board keeper pinned a fresh side quest an hour ago; ink still wet.",
  "Two rival makers are holding a friendly build-off in the workshops — crowd gathering.",
  "A weather sprite is offering a guided aurora walk for anyone who helps relight lanterns.",
  "The library steps host a story swap today: bring a tale, leave with two.",
  "A retired villain is running a redemption bakery stall and giving free samples.",
];

/* Citizen mini-quests (Dec 23, 2026 6:28 PM EST — James: "put mini
 * Quests on all the planets that they can do for the citizens of
 * the planet"). Every planet package carries a rotating board of 3
 * citizen mini-quests, seeded by planet + visit day so revisits
 * rotate givers/objectives (no identical grind back-to-back).
 * Givers are instantiated citizens with name/job/home/family from
 * the living-world generator. Play costs 1 credit (quest_play,
 * shown before start, success-only, owner free); rewards are
 * stars/friendship/lore, capped anti-farming by daily rotation. */
const CITIZEN_FIRST = ["Astra","Briar","Cosmo","Della","Ember","Fable","Glimmer","Halo","Ivo","Juniper","Koda","Luma","Mica","Nova","Ondine","Pippa","Quill","Runa","Solace","Tillo","Uma","Vesper","Wren","Yara","Zephyr","Clover","Dario","Elowen","Fenwick","Marigold","Alder","Bexley","Caspian","Dahlia","Eamon","Freya","Gideon","Hazel","Indigo","Jasper","Keira","Linden","Mirabel","Nico","Opal","Percival","Quinlan","Rosalind","Silas","Tamsin","Ulric","Vala","Wilbur","Xenia","Yorick","Zelda","Ambrose","Blythe","Corin","Delphine"];
const CITIZEN_LAST = ["Starwhistle","Moonberry","Galewind","Petalforge","Comettail","Lanternwick","Nebulane","Orbitelle","Crystalpine","Dreamharbor","Sparklemere","Tidewalker","Emberlyn","Willowshade","Prismvale","Cloudsinger","Meadowlark","Voidbloom","Harborlight","Quasarill","Aurorafall","Bramblewick","Cinderpath","Duskhaven","Elmshadow","Frostpetal","Goldenthread","Hollowbrook","Ivorygate","Juniperfall","Kindlewood","Larkspur","Mistraline","Nightgarden","Opalshore","Pinewhisper","Quillfeather","Ravenwood","Solstice","Thistledown"];
const MINI_QUEST_TEMPLATES: { kind: string; title: string; objective: string; steps: string[] }[] = [
  { kind: "delivery", title: "Parcel for the {district}", objective: "Deliver a {item} to a neighbor in {district} before the festival bell.", steps: ["Pick up the {item} from {giver}", "Cross {district} (watch for the friendly rival)", "Deliver it and hear the family's thanks"] },
  { kind: "lost-pet", title: "Lost companion near {district}", objective: "{giver}'s young companion wandered off toward {district}. Find and gently guide it home.", steps: ["Ask citizens in {district} for sightings", "Follow the sparkle pawprints", "Calm the companion with a snack and walk it home"] },
  { kind: "repair", title: "Fix the {item}", objective: "The {item} that serves {district} broke this morning. Help {giver} repair it.", steps: ["Inspect the {item} with {giver}", "Fetch the spare part from the workshops", "Restart it together and test with the crowd"] },
  { kind: "festival-prep", title: "Festival prep at {district}", objective: "{giver} is decorating {district} for the festival and needs extra hands and ideas.", steps: ["Choose a color theme from this planet's palette", "Hang lanterns with the citizens", "Pick the opening song style together"] },
  { kind: "market-help", title: "Market stall rush", objective: "{giver}'s stall in {district} has a queue out the door. Help serve customers kindly.", steps: ["Learn the menu from {giver}", "Serve three citizens (sorting mini-challenge)", "Balance the star-coin till together"] },
  { kind: "creature-care", title: "Creature care round", objective: "A tired creature at {district} needs care, and {giver} trusts your gentle hands.", steps: ["Offer water and a rest spot", "Share the right snack", "Gentle play until it glows again"] },
  { kind: "teaching", title: "Teach the apprentices", objective: "{giver}'s apprentices in {district} want to learn this planet's core skill.", steps: ["Show them the core app/tool once", "Let each apprentice try a small result", "Celebrate first attempts, planet-style"] },
  { kind: "mediation", title: "Neighbors' friendly feud", objective: "Two households near {district} disagree about lantern colors. {giver} asks you to mediate.", steps: ["Hear both sides with the cast", "Propose a blend from the planet palette", "Hang the compromise lantern together"] },
  { kind: "ingredients", title: "Ingredients for supper", objective: "{giver} is cooking for the street tonight and needs {item} from {district}.", steps: ["Gather the {item} (hidden-object hunt)", "Trade fairly with the stall keeper", "Help carry everything home"] },
  { kind: "lost-item", title: "The missing {item}", objective: "{giver} lost a beloved {item} somewhere in {district}.", steps: ["Ask the quest board keeper", "Search the district's sparkle spots", "Return it and hear its story"] },
  { kind: "app-help", title: "Help a citizen create", objective: "{giver} wants to make something with this planet's core but doesn't know where to start.", steps: ["Ask what they dream of making", "Use the core app/tool together for a first version", "Portal the result to a neighboring feature"] },
  { kind: "exploration-errand", title: "Chart the quiet corner", objective: "{giver} needs a sketch-map of the quiet corner beyond {district} for new arrivals.", steps: ["Walk the route with a scout", "Mark homes, water and shade", "Pin the map at the arrival plaza"] },
  { kind: "garden", title: "Glow-garden tending", objective: "The glow-garden at {district} is dimming; {giver} needs help before nightfall.", steps: ["Water the singing plants", "Tune the crystal chimes (rhythm)", "Watch the garden relight for the street"] },
  { kind: "story-swap", title: "Story for the library steps", objective: "{giver} collects visitor stories at {district}. Bring one from your travels.", steps: ["Choose a planet you explored", "Tell its story to the circle", "Receive a citizen tale in return"] },
  { kind: "constellation-map", title: "Chart tonight's constellation", objective: "{giver} keeps the sky-chart for {district} and needs tonight's stars connected in order.", steps: ["Climb to the observatory steps with {giver}", "Connect the stars in number order (mini-game)", "Pin the chart where new arrivals can see it"] },
  { kind: "echo-rehearsal", title: "Echo chime rehearsal", objective: "The chime tower at {district} plays at festival open; {giver} needs a partner to rehearse the echo rounds.", steps: ["Listen to the first chime sequence", "Echo it back as it grows each round", "Ring the festival opening together"] },
  { kind: "glow-garden-night", title: "Glow-flowers before nightfall", objective: "Four glow-flowers near {district} must be lit before dark; {giver} knows the beds but not which blooms glow.", steps: ["Search the sixteen blooms with {giver}", "Light each glow-flower you find", "Watch the street glow for evening visitors"] },
  { kind: "brain-tuning", title: "Tune a citizen brain", objective: "{giver} is teaching a young robot citizen at {district} how to greet travelers kindly.", steps: ["Ask the robot citizen three questions", "Show it this planet's greeting custom", "Let it greet the next arrival on its own"] },
  { kind: "marketplace-debut", title: "First one-of-one listing", objective: "{giver} made something original and wants to publish it one-of-one from {district} — no copies, ever.", steps: ["Photograph the creation in good light", "Write its story and set a fair credit price", "Publish it so Starwire Prime can find it"] },
  { kind: "presence-welcome", title: "Welcome party for new explorers", objective: "New explorers keep landing at {district} shy and lost; {giver} wants a welcome party with directions.", steps: ["Gather citizens at the arrival plaza", "Paint a welcome banner in planet colors", "Greet arrivals and point them to the core"] },
];
const MINI_ITEMS = ["moonberry parcel","lantern kit","crystal key","recipe scroll","star-chart tube","seed pouch","music flute","orbit ring","map scroll","glowing orb","festival banner","tool satchel"];

export interface CitizenMiniQuest {
  id: string; kind: string; title: string; objective: string; steps: string[];
  giver: string; giverJob: string; giverHome: string; giverFamily: string;
  rewardStars: number; rewardNote: string; creditCost: number;
}

export function citizenMiniQuests(planet: string, districts: string[], daySeed = Math.floor(Date.now() / 86400000)): CitizenMiniQuest[] {
  const r = rng(`${planet}|citizen-mini-quests|${daySeed}`);
  const templates = pickDistinct(r, MINI_QUEST_TEMPLATES, 3);
  const usedNames = new Set<string>();
  return templates.map((t, i) => {
    let giver = `${pick(r, CITIZEN_FIRST)} ${pick(r, CITIZEN_LAST)}`;
    let guard = 0;
    while (usedNames.has(giver) && guard++ < 20) giver = `${pick(r, CITIZEN_FIRST)} ${pick(r, CITIZEN_LAST)}`;
    usedNames.add(giver);
    const life = lifeForCharacter(giver, planet);
    const district = districts[i % Math.max(1, districts.length)] || "Arrival Portal Plaza";
    const item = pick(r, MINI_ITEMS);
    const fill = (s: string) => s.replaceAll("{district}", district).replaceAll("{item}", item).replaceAll("{giver}", giver.split(" ")[0]);
    return {
      id: `${planet}|${daySeed}|${t.kind}`.toLowerCase().replace(/[^a-z0-9|]+/g, "-"),
      kind: t.kind, title: fill(t.title), objective: fill(t.objective),
      steps: t.steps.map(fill),
      giver, giverJob: life.job, giverHome: life.home, giverFamily: life.family,
      rewardStars: 5 + Math.floor(r() * 3) * 5,
      rewardNote: pick(r, ["+ friendship with the giver", "+ citizen lore journal entry", "+ market discount token (cosmetic)", "+ planet reputation", "+ companion treat"]),
      creditCost: 1,
    };
  });
}

/* Every citizen has their OWN mini-quest (Dec 23, 2026 6:30 PM EST
 * — James: "every citizen has a mini Quests on that planet on
 * every planet so every citizen has their own little mini Quest").
 * Honest scale: deterministic per-citizen generator — citizen seed
 * (planet + citizen index) → identity (name/job/home/family/
 * personality/hobby/routine) → personal mini-quest seeded from that
 * identity + planet theme + chapter. Instantiated fully when met;
 * dormant citizens summarized. Never handcrafted billions — audit
 * proves every citizen seed maps to a valid distinct-combination
 * quest. Completion/friendship deltas persist per user on device
 * (server sync queued); after completion + cooldown the citizen's
 * life evolves and a new chapter quest (chapter+1) unlocks. */
const CITIZEN_PERSONALITIES = ["warm","curious","brave","gentle","witty","patient","bold","dreamy","precise","playful","wise","cheerful","shy","proud","mischievous","calm"];
const CITIZEN_MOODS = ["hopeful today","a little rushed","festival-excited","quietly worried","proud of recent work","homesick for a neighboring planet","bursting with a new idea","tired but determined"];

export interface CitizenIdentity {
  index: number; name: string; job: string; home: string; family: string;
  personality: string; hobby: string; routine: string; mood: string; district: string;
}

const CITIZEN_HOUSES = ["of House Lantern","of House Comet","of House Willow","of House Ember","of House Pearl","of House Orbit","of House Crystal","of House Harbor","of House Nebula","of House Garden","of House Brass","of House Aurora","of House Moonberry","of House Starfall","of House Tidepool","of House Firefly","of House Quasar","of House Meadow","of House Eclipse","of House Songbird","of House Driftwood","of House Prism","of House Cinder","of House Zephyr","of House Solace","of House Bramble","of House Ivory","of House Larkspur","of House Mistral","of House Opal","of House Raven","of House Solstice","of House Thistle","of House Aurorafall","of House Duskhaven","of House Kindlewood"];

export function citizenIdentity(planet: string, index: number, districts: string[] = []): CitizenIdentity {
  const r = rng(`${planet}|citizen|${index}`);
  // First × last × star-house = 86,400 name combinations per planet (v26 pool expansion; citizen index remains the stable identity key, so index-keyed memory/quests persist);
  // citizen index remains the unique identity key at city scale.
  const name = `${pick(r, CITIZEN_FIRST)} ${pick(r, CITIZEN_LAST)} ${pick(r, CITIZEN_HOUSES)}`;
  const life = lifeForCharacter(`${name}#${index}`, planet);
  return {
    index, name, job: life.job, home: life.home, family: life.family,
    personality: pick(r, CITIZEN_PERSONALITIES), hobby: life.hobby,
    routine: life.routine, mood: pick(r, CITIZEN_MOODS),
    district: districts.length ? districts[index % districts.length] : "Arrival Portal Plaza",
  };
}

export interface CitizenOwnQuest extends CitizenMiniQuest {
  citizenIndex: number; personality: string; hobby: string; mood: string;
  chapter: number; dialogue: string;
}

export function citizenOwnQuest(
  planet: string, citizenIndex: number, districts: string[] = [], chapter = 0,
): CitizenOwnQuest {
  const citizen = citizenIdentity(planet, citizenIndex, districts);
  const r = rng(`${planet}|citizen-quest|${citizenIndex}|chapter-${chapter}`);
  const t = pick(r, MINI_QUEST_TEMPLATES);
  const item = pick(r, MINI_ITEMS);
  const fill = (s: string) => s
    .replaceAll("{district}", citizen.district)
    .replaceAll("{item}", item)
    .replaceAll("{giver}", citizen.name.split(" ")[0]);
  return {
    id: `${planet}|citizen-${citizenIndex}|ch${chapter}|${t.kind}`.toLowerCase().replace(/[^a-z0-9|]+/g, "-"),
    kind: t.kind,
    title: fill(t.title),
    objective: `${fill(t.objective)} (${citizen.name} is ${citizen.mood}; their hobby — ${citizen.hobby} — colors how they ask.)`,
    steps: t.steps.map(fill),
    giver: citizen.name, giverJob: citizen.job, giverHome: citizen.home,
    giverFamily: citizen.family,
    rewardStars: 5 + Math.floor(r() * 3) * 5,
    rewardNote: pick(r, ["+ friendship with the citizen", "+ citizen lore journal entry", "+ market discount token (cosmetic)", "+ planet reputation", "+ companion treat"]),
    creditCost: 1,
    citizenIndex, personality: citizen.personality, hobby: citizen.hobby,
    mood: citizen.mood, chapter,
    dialogue: `"Oh, explorer — I'm ${citizen.name}, ${citizen.job} here in ${citizen.district}. I live in ${citizen.home} and, well, ${citizen.mood}. Could you help me? ${fill(t.objective)}"`,
  };
}

/** Minimum citizen count for a population tier label ("500+" → 500). */
export function citizenCount(citizensLabel: string): number {
  return parseInt(citizensLabel.replace(/[^0-9]/g, ""), 10) || 500;
}

export interface PlanetPackage {
  cls: PlanetClass;
  appFeature: PlanetFeature;
  toolFeature: PlanetFeature;
  skills: SkillDef[];
  theme: {
    genre: string; setting: string; artStyle: string; palette: string;
    ambience: string; music: string; culture: string; festival: string; weather: string;
  };
  population: { tier: string; citizens: string; districts: string[] };
  questChain: {
    arcLabel: string;
    main: { title: string; objective: string; villainKind: string; steps: string[]; rewardStars: number; difficulty: string };
    side: { title: string; objective: string };
    emergent: string;
    // Every planet's quest tells a little story (James Dec 23, 2026
    // 11:36 PM EST), distinct per planet, connected to the one main
    // arc: collecting the Three Hidden Moons. Clues never reveal a
    // hiding place; locations owner/Sovereign-only.
    story: {
      setup: string; conflict: string; choice: string; climax: string;
      resolution: string; epilogue: string; sideStory: string;
      moonClue: { moon: string; clueType: string; clue: string };
    };
    horror: boolean;
  };
  miniGame: (typeof MINI_ENGINES)[number];
  citizenMiniQuests: CitizenMiniQuest[];
  encounterToday: string;
  portals: { label: string; href: string }[];
}

export function planetPackage(input: {
  cls: PlanetClass; name: string; genre?: string; setting?: string;
  coreLabel?: string; skillLabels?: string[]; featured?: boolean;
}): PlanetPackage {
  const { cls, name } = input;
  const genre = input.genre || (cls === "app" ? "AI App" : cls === "tool" ? "AI Tool" : "Original World");
  const setting = input.setting || "its home galaxy";
  const r = rng(`${cls}|${name}|${genre}|package-v1`);

  const appFeature = pick(r, APP_FEATURES[cls]);
  const toolFeature = pick(r, TOOL_FEATURES);

  // Skills: real sheet labels first (app/tool planets), then genre
  // skills, then feature skills, then class defaults — distinct, ≥4.
  const skillIds: string[] = [];
  const addSkill = (id?: string) => { if (id && SKILL_BY_ID.has(id) && !skillIds.includes(id)) skillIds.push(id); };
  for (const label of input.skillLabels ?? []) addSkill(skillByLabel(label)?.id);
  for (const id of GENRE_SKILLS[genre] ?? []) addSkill(id);
  for (const id of appFeature.skillIds) addSkill(id);
  for (const id of toolFeature.skillIds) addSkill(id);
  for (const id of CLASS_SKILLS[cls]) addSkill(id);
  const skills = skillIds.slice(0, 8).map(skillById);

  const popRoll = r();
  const population = input.featured || cls === "featured"
    ? { tier: "Featured city planet", citizens: "5,000+" }
    : popRoll < 0.45 ? { tier: "Small planet", citizens: "500+" }
    : popRoll < 0.75 ? { tier: "Medium planet", citizens: "1,000+" }
    : popRoll < 0.93 ? { tier: "Large planet", citizens: "2,500+" }
    : { tier: "City planet", citizens: "5,000+" };

  const objective = pick(r, OBJECTIVES);
  const villainKind = pick(r, VILLAIN_KINDS);
  const arcLabel = cls === "tv" ? "Season arc — pilot → episode quests → finale cliffhanger"
    : cls === "movie" ? "Scene arc — arrival → rising wonder → celebration finale"
    : cls === "game" ? "Level arc — tutorial grove → challenge zones → boss gate"
    : cls === "featured" ? "Flagship arc — handcrafted quests + generated side stories"
    : "App task arc — first result → remix → publish & portal onward";
  const horror = /Horror Planet|horror/i.test(name) || /haunted|horror/i.test(genre);
  const storyPick = (pool: string[], salt: string) =>
    pool[planetHash(`${cls}|${name}|${salt}`) % pool.length];
  const moon = storyPick([
    "First Hidden Moon (Star of Creation)",
    "Second Hidden Moon (Star of Exploration)",
    "Third Hidden Moon (Star of Harmony)"], "moon");
  const clueType = storyPick([
    "constellation riddle", "citizen rumor", "echo fragment", "memory shard",
    "keeper's whisper", "margin note", "festival lyric", "ship-log entry",
    "dream image", "carved token", "song verse", "map annotation"], "clue");
  const story = {
    setup: `On ${name.replace(/\s*#[\d,]+.*$/, "")}, it begins with ${storyPick([
      "a festival lantern that lights itself", "a map with one street too many",
      "a citizen who remembers tomorrow", "a parcel addressed to the planet itself",
      "a song every citizen hums but nobody taught", "a door that appears only in reflections",
      "a harvest of glass fruit", "a rival crew asking for help",
      "a clock that chimes thirteen", "a garden growing in the shape of a constellation",
      "a letter sealed with moon-wax", "a bridge that hums when liars cross"], "setup")}.`,
    conflict: `Then trouble: ${storyPick([
      "the keeper of the custom has vanished", "two guilds claim the same treasure",
      "the celebration will fail without one missing piece", "a shadow echo copies everyone's mistakes",
      "the old law and the kind choice disagree", "a storm is coming and the beacon is dark",
      "the villain is frightened, not evil", "the prize changes whoever holds it",
      "every clue points to a different citizen", "the planet's core is dreaming out loud",
      "a festival mask will not come off", "the tide brought back something lost years ago"], "conflict")}.`,
    choice: `You must choose: ${storyPick([
      "tell the truth publicly", "protect the keeper's secret", "share the prize with rivals",
      "trade a memory for the key", "let the citizen decide", "build a new custom together",
      "forgive the villain first", "race the storm", "sing the old song wrong on purpose",
      "give the treasure to the smallest citizen", "open the door together", "wait for moonrise"], "choice")} — choices change reputation, citizen friendships and your journal epilogue; diplomacy/kindness always rewarded.`,
    climax: `It comes to a head in ${storyPick([
      "a sparkle duel on the festival green", "a chase across rooftops and portal lanes",
      "a riddle answered by the whole crowd", "a mini-game played for the planet's heart",
      "a storm-night rescue by ship light", "a trial where kindness is the evidence",
      "a dance-off with the shadow echo", "a quiet conversation that changes everything",
      "a constellation connected star by star", "a door opening onto a dark room",
      "a parade that reroutes itself home", "a beacon relit by a thousand small lights"], "climax")}.`,
    resolution: `In the end, ${storyPick([
      "the custom is rewritten kinder", "the rival becomes the new keeper",
      "the treasure becomes a public garden", "the shadow echo gets a name and a job",
      "the festival gains a new first song", "the lost citizen comes home changed",
      "the law learns an exception for mercy", "the beacon now answers to citizens",
      "the mask becomes a museum piece", "the map loses its extra street",
      "the core wakes up humming", "everyone keeps one small piece of the prize"], "resolution")}.`,
    epilogue: "Your journal keeps this planet's chapter; citizens remember what you chose, and a chapter-two citizen mini-quest unlocks.",
    sideStory: horror
      ? "A horrifying side quest tells the keeper's chapter in parallel — same night, darker corridor, its own choice and consequence. Intensity labelled; reduced-scares and instant exit always available."
      : "A side quest tells a citizen's parallel chapter the same day — its own choice and consequence. Every citizen mini-quest is a one-scene story from their home, family, job and mood.",
    moonClue: {
      moon, clueType,
      clue: `A ${clueType} here echoes the ${moon} — one fragment toward collecting the Three Hidden Moons (hidden and invisible, in a dark place, inside a dark room, inside a dark place). It points onward to another planet's story, never to the hiding place itself. Free progressive hints, no pay-to-win.`,
    },
  };
  const daySeed = Math.floor(Date.now() / 86400000);
  const encounterToday = ENCOUNTERS[planetHash(`${name}|${daySeed}`) % ENCOUNTERS.length];
  const districts = pickDistinct(r, DISTRICTS, 5);

  return {
    cls, appFeature, toolFeature, skills,
    theme: {
      genre, setting,
      artStyle: pick(r, ART_STYLES), palette: pick(r, PALETTES),
      ambience: pick(r, AMBIENCES), music: pick(r, MUSIC_STYLES),
      culture: pick(r, CULTURES), festival: pick(r, FESTIVALS),
      weather: pick(r, WEATHERS),
    },
    population: { ...population, districts },
    questChain: {
      arcLabel,
      main: {
        title: `The ${pick(r, ["Lantern","Comet","Star-Chart","Moonberry","Crystal","Harbor","Nebula","Clockwork"])} ${pick(r, ["Promise","Trial","Rescue","Festival","Secret","Voyage","Tournament","Homecoming"])} of ${name.replace(/\s*#[\d,]+$/, "")}`,
        objective: `${objective[0].toUpperCase()}${objective.slice(1)} across ${setting}, themed to ${genre.toLowerCase()} — using this planet's core${input.coreLabel ? ` (${input.coreLabel})` : ""} and its app/tool features.`,
        villainKind,
        steps: [
          `Meet the cast and learn the planet's custom: ${pick(r, CULTURES)}`,
          `Use the core app/tool once for a real small result (never gated by the quest)`,
          `Face the ${villainKind.toLowerCase()} — sparkle duel, clever trick, or diplomacy; all paths rewarded`,
          `Win the ${pick(r, MINI_ENGINES).name} moon and celebrate at ${pick(r, DISTRICTS)}`,
        ],
        rewardStars: 15 + Math.floor(r() * 6) * 5,
        difficulty: pick(r, ["Cozy (hints always on)","Adventurer (hints on request)","Legendary (Three Hidden Moons clue may drop)"]),
      },
      side: {
        title: `${pick(r, ["Errand","Favor","Delivery","Lesson","Repair","Celebration"])} for the ${pick(r, JOBS)}`,
        objective: `${pick(r, OBJECTIVES)} — a short kindness-sized quest from a citizen with a home, family and routine here.`,
      },
      emergent: encounterToday,
      story,
      horror,
    },
    miniGame: pick(r, MINI_ENGINES),
    citizenMiniQuests: citizenMiniQuests(name, districts, daySeed),
    encounterToday,
    portals: [
      { label: `✨ App feature: ${appFeature.name}`, href: appFeature.href },
      { label: `🛠️ Tool feature: ${toolFeature.name}`, href: toolFeature.href },
      { label: "🌀 Dreamweave chain builder", href: "/create" },
      { label: "📡 Starwire Prime — published index", href: "/starwire" },
    ],
  };
}
