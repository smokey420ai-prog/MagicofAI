import Link from "next/link";
import Card from "@/components/Card";
import { getSession } from "@/lib/auth";
import CreatePipelineClient from "@/components/CreatePipelineClient";
import HarmonyRouter from "@/components/HarmonyRouter";

export const metadata = { title: "Galaxy Forge — Create" };

/* ============================================================
   Create hub — "Create Anything with AI" in the Galaxy theme.
   Six glowing tiles (violet / cyan / pink — the promo red/green
   from the reference image is NOT used) open the real studios.
   The full studio directory below is unchanged in scope.
   ============================================================ */

function HubIcon({ d, className = "" }: { d: string; className?: string }) {
  return (
    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={d} />
    </svg>
  );
}

const HUB_TILES: {
  href: string;
  label: string;
  sub: string;
  tone: "neon-tile-violet" | "neon-tile-cyan" | "neon-tile-pink";
  icon: string;
  creatorOnly?: boolean;
}[] = [
  { href: "/videos", label: "Starframe Cinema", sub: "AI video · Storyboard → real animated render", tone: "neon-tile-violet", icon: "M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm0 5h16M8 4v16M16 4v16M10 12.5v-3l4 1.5-4 1.5Z", creatorOnly: true },
  { href: "/music", label: "Nebula Songforge", sub: "AI music · Lyrics + style, 2 takes, remix", tone: "neon-tile-cyan", icon: "M9 18V6l10-2v11.5M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm14-2.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z" },
  { href: "/images", label: "Nebula Canvas", sub: "AI images · Art & illustration", tone: "neon-tile-pink", icon: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm0 0 5 6 4-4 3 3 5-5" },
  { href: "/avatar", label: "Full-body Avatar", sub: "Your on-screen companion", tone: "neon-tile-cyan", icon: "M12 3a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM12 8.5c-2.5 0-4 1.2-4 3.5V20h2.5v-5h3v5H16v-8c0-2.3-1.5-3.5-4-3.5ZM8 13l-1.5 6M16 13l1.5 6" },
  { href: "/audiobooks", label: "Lunachapter Tales", sub: "AI audiobooks · Chapter stories, word-highlight narration", tone: "neon-tile-violet", icon: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5Zm0 15V18m16 0v2.5M8 7.5h8", creatorOnly: true },
  { href: "/assistant", label: "Voice Chat", sub: "Talk it out with your avatar", tone: "neon-tile-pink", icon: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" },
];

const GROUPS: { heading: string; items: { href: string; icon: string; name: string; blurb: string; creatorOnly?: boolean; ownerOnly?: boolean }[] }[] = [
  {
    heading: "Characters & worlds",
    items: [
      { href: "/characters", icon: "🧑‍🎤", name: "Character Forge", blurb: "Design characters with backstory, voice & look (Starter: up to 5)" },
      { href: "/avatar", icon: "🧑‍🚀", name: "Avatar Maker", blurb: "Basic avatars on Starter; rigging & animation on Creator" },
      { href: "/companions-3d", icon: "🧙", name: "AI 3D Companions", blurb: "Create a 3D companion, chat & talk voice-to-voice", creatorOnly: true },
      { href: "/crypto-agents", icon: "🪙", name: "Crypto Investment & Trading Agents", blurb: "Live prices, agent signals & paper trading (simulated)", creatorOnly: true },
      { href: "/haven", icon: "💖", name: "Heartlight Haven", blurb: "Companions & avatars: effects, memory you control, check-ins, quests, voice chat, scene cards" },
      { href: "/companions", icon: "🤝", name: "Companion Maker", blurb: "Learning & life companions that remember you" },
      { href: "/worlds", icon: "🌍", name: "World Maker", blurb: "Build a world to set your stories in (Starter: 1 world)" },
    ],
  },
  {
    heading: "Stories & media",
    items: [
      { href: "/stories", icon: "📝", name: "Story Studio", blurb: "Stories, scripts & chapters" },
      { href: "/images", icon: "🖼️", name: "Nebula Canvas", blurb: "Art & illustration (Starter: capped generations)" },
      { href: "/wallpapers", icon: "🌌", name: "AI Wallpaper Maker", blurb: "Phone wallpapers + AI backgrounds for the whole app (Starter: 5 generations/day)" },
      { href: "/music", icon: "🎵", name: "Nebula Songforge", blurb: "Simple/Custom songs: lyrics+style, 2 takes, extend/remix/cover, mixer, playlist" },
      { href: "/audio", icon: "🎧", name: "Echo Orbit", blurb: "Voice, Podcast record/cleanup/transcript, Sound FX synth, Editor trim/fade/master" },
      { href: "/voice", icon: "🎙️", name: "Starvoice Studio", blurb: "Basic text-to-speech on Starter; cloning on Creator" },
      { href: "/comics", icon: "💥", name: "Comic Studio", blurb: "Comic pages & panels" },
      { href: "/pipeline", icon: "🌀", name: "Proof Pipeline", blurb: "Story → character sheet → image → saved project, with acceptance checks" },
      { href: "/rag", icon: "🧠", name: "Memory Search", blurb: "Search your projects and canon with citations" },
      { href: "/audiobooks", icon: "📚", name: "Lunachapter Tales", blurb: "Chapter stories with choices, word-highlight narration, cast, bedtime/language modes", creatorOnly: true },
      { href: "/videos", icon: "🎬", name: "Starframe Cinema", blurb: "Storyboard timeline, character consistency, camera moves, captions, real browser render", creatorOnly: true },
      { href: "/tv", icon: "📺", name: "TV Show Maker", blurb: "Seasons, episodes, script & storyboard", creatorOnly: true },
      { href: "/movies", icon: "🎬", name: "Movie Maker", blurb: "Acts, scenes, script, storyboard & trailer", creatorOnly: true },
      { href: "/cartoons", icon: "🎭", name: "Cartoon & Anime Maker", blurb: "Animated series & shorts", creatorOnly: true },
      { href: "/cgi", icon: "🧊", name: "CGI & 3D Studio", blurb: "3D scenes, rigs & renders", creatorOnly: true },
    ],
  },
  {
    heading: "AI Network & agents (new)",
    items: [
      { href: "/ai-network", icon: "🕸️", name: "AI Network", blurb: "Connected AIs, smart routing & agent collaboration" },
      { href: "/my-agents", icon: "🤖", name: "Familiar Forge", blurb: "Build your own private agents from 18 templates (Starter: up to 3)" },
      { href: "/my-memory", icon: "💭", name: "Personal Memory", blurb: "Pin, search, export & control what your avatar assistant remembers" },
      { href: "/learning-sets", icon: "🃏", name: "Flashcards & Quizzes", blurb: "AI learning sets with real scored practice" },
      { href: "/phone", icon: "📱", name: "Phone Studio", blurb: "Galaxy theme packs, icon packs, wallpapers & ringtones" },
    ],
  },
  {
    heading: "Quick AI makers",
    items: [
      { href: "/makers?maker=logo", icon: "✦", name: "AI Logo Maker", blurb: "A logo for your brand or channel (Starter: 5 image generations/day)" },
      { href: "/makers?maker=sticker", icon: "🏷️", name: "AI Sticker Maker", blurb: "Sticker-style art for chats and laptops" },
      { href: "/makers?maker=profile_pic", icon: "🪐", name: "AI Profile Picture Maker", blurb: "A profile picture that pops — set it with one tap" },
      { href: "/makers?maker=meme", icon: "😂", name: "AI Meme Maker", blurb: "Meme image with your caption baked in — or let AI write it" },
      { href: "/makers?maker=caption", icon: "#️⃣", name: "AI Caption + Hashtag Generator", blurb: "Post-ready captions and hashtags in your tone (Starter: 10/day)" },
      { href: "/makers?maker=story_idea", icon: "💡", name: "AI Story Idea Generator", blurb: "Fresh story ideas you can start writing with one tap" },
      { href: "/makers?maker=thumbnail", icon: "▶️", name: "AI Thumbnail Maker", blurb: "16:9 video thumbnails with your title baked in" },
      { href: "/makers?maker=book_cover", icon: "📖", name: "AI Book Cover Maker", blurb: "Portrait book covers with title + author baked in" },
      { href: "/makers?maker=ringtone", icon: "🔔", name: "AI Ringtone Maker", blurb: "Your phrase in a real AI voice — MP3 for your phone" },
      { href: "/makers?maker=name_gen", icon: "🔤", name: "AI Name Generator", blurb: "Business, character, world & band names with meanings" },
      { href: "/makers?maker=prompt_enhance", icon: "🪄", name: "AI Prompt Enhancer", blurb: "Turn a rough idea into stronger prompts" },
      { href: "/makers?maker=coloring_page", icon: "🖍️", name: "AI Coloring Page Maker", blurb: "Printable coloring pages for kids and grown-ups" },
      { href: "/makers?maker=flyer", icon: "🎉", name: "AI Flyer + Invitation Maker", blurb: "Party and event flyers with your headline baked in" },
      { href: "/makers?maker=business_card", icon: "💼", name: "AI Business Card Maker", blurb: "Business card designs with your name and contact baked in" },
      { href: "/makers?maker=poem", icon: "🪶", name: "AI Poem + Song Lyrics Maker", blurb: "Poems and lyrics in the form and mood you pick" },
      { href: "/makers?maker=recipe", icon: "🍳", name: "AI Recipe Maker", blurb: "A full recipe from the ingredients you have" },
      { href: "/makers?maker=greeting_card", icon: "💌", name: "AI Greeting Card Maker", blurb: "Greeting cards with your message baked in" },
      { href: "/makers?maker=tattoo_design", icon: "🐉", name: "AI Tattoo Design Maker", blurb: "Tattoo flash designs to take to your artist" },
      { href: "/makers?maker=interior_design", icon: "🛋️", name: "AI Interior Design Visualizer", blurb: "See a room redesigned in the style you pick" },
      { href: "/makers?maker=pet_portrait", icon: "🐾", name: "AI Pet Portrait Maker", blurb: "A portrait of your pet from your description" },
      { href: "/makers?maker=workout_plan", icon: "🏋️", name: "AI Workout Plan Maker", blurb: "A weekly plan for your goal, level, and equipment" },
      { href: "/makers?maker=resume", icon: "📄", name: "AI Resume Helper", blurb: "Your experience turned into a polished resume" },
    ],
  },
  {
    heading: "Work & learn (Galaxy Workbench)",
    items: [
      { href: "/mirrorforge", icon: "🪞", name: "Mirrorforge App Planets", blurb: "Magic-made similar apps for paid categories: marketing, docs, data, language, games, prototypes, research, money, wellness, legal explainers" },
      { href: "/starquest", icon: "🌌", name: "Starquest Nexus", blurb: "Flagship playable game planet: avatar, 8 zones, three Star Keys quest, mini-games, room decorating, Star Circles" },
      { href: "/orbit-life", icon: "🛰️", name: "Orbit Life", blurb: "Life OS, tutor, meeting notes, second brain, recipes, journey planner, family-safe, what-if simulator" },
      { href: "/workbench", icon: "🌌", name: "Galaxy Workbench", blurb: "Writing canvas, slide deck, data charts, study deck, campaign kit, code playground, access pack, templates" },
      { href: "/workbench", icon: "✍️", name: "Inkstar Canvas", blurb: "Select text → AI rewrite/shorten/expand/tone, version history, read-aloud, export" },
      { href: "/workbench", icon: "🖥️", name: "Nova Deck Studio", blurb: "Outline → editable themed slides, present mode, HTML export" },
      { href: "/workbench", icon: "📊", name: "Comet Charts", blurb: "CSV → table, stats, bar/line/donut chart" },
      { href: "/workbench", icon: "📣", name: "Starbrand Kit", blurb: "Saved brand profile → taglines, posts, ad, 7-day calendar" },
      { href: "/workbench", icon: "💻", name: "Spellcode Playground", blurb: "HTML/CSS/JS editor, sandboxed live preview, explain/fix with your avatar" },
    ],
  },
  {
    heading: "Interactive & apps",
    items: [
      { href: "/games", icon: "🎮", name: "Game Maker", blurb: "Playable prototypes & games", creatorOnly: true },
      { href: "/learning", icon: "🎓", name: "Learning Companions", blurb: "Tutors & courses that adapt to you" },
      { href: "/agents", icon: "🤖", name: "Agent Workforce", blurb: "Planner, writer, critic & editor working your task in a loop", ownerOnly: true },
      { href: "/app-builder", icon: "🛠️", name: "AI App Builder", blurb: "Turn an idea into a working app", creatorOnly: true },
    ],
  },
];

export default function CreatePage() {
  // Owner-exclusivity (Dec 7, 2026): the Agent Workforce tile is
  // owner-only — non-owners never see it (or any agent mention).
  const isOwner = getSession().role === "owner";
  const visibleGroups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((it) => !it.ownerOnly || isOwner),
  })).filter((g) => g.items.length > 0);
  return (
    <div className="relative space-y-10">
      {/* Nebula orbs */}
      <div className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-80 overflow-hidden" aria-hidden="true">
        <div className="galaxy-orb nebula-drift -left-8 top-0 h-60 w-60 bg-violet-600/30" />
        <div className="galaxy-orb nebula-drift right-0 top-20 h-52 w-52 bg-pink-500/20" style={{ animationDelay: "-9s" }} />
      </div>

      {/* Hero */}
      <section className="text-center">
        <p className="hud-chip">Galaxy AI · Six ways to create</p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-black uppercase leading-none tracking-tight sm:text-6xl">
          <span className="text-white">Create anything</span>
          <br />
          <span className="galaxy-heading">with AI</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-400">
          Pick a studio — everything you make lands in your Project Library.
        </p>
      </section>

      <HarmonyRouter />

      <CreatePipelineClient />

      {/* Six glow tiles */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {HUB_TILES.map((t) => (
          <Link key={`${t.href}-${t.label}`} href={t.href} className={`neon-tile ${t.tone}`}>
            <span className="flex flex-col items-center gap-3 py-2">
              <HubIcon d={t.icon} />
              <span className="text-base font-black uppercase tracking-wide text-white">{t.label}</span>
              <span className="text-xs text-slate-300">{t.sub}</span>
              {t.creatorOnly && (
                <span className="rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  Creator $10/mo
                </span>
              )}
            </span>
          </Link>
        ))}
      </section>

      {/* Full studio directory */}
      {visibleGroups.map((g) => (
        <section key={g.heading}>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">{g.heading}</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {g.items.map((it) => (
              <Link key={`${it.href}-${it.name}`} href={it.href}>
                <Card className="h-full transition-[border-color] hover:border-fuchsia-500/40">
                  <p className="text-lg">
                    {it.icon} <span className="font-semibold text-white">{it.name}</span>
                  </p>
                  <p className="mt-1 text-sm text-slate-400">{it.blurb}</p>
                  {it.creatorOnly && <p className="mt-2"><span className="badge badge-amber">Creator $10/mo</span></p>}
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}
      <p className="text-xs text-slate-500">
        Every studio generates for real and saves to your Universe. </p>
    </div>
  );
}
