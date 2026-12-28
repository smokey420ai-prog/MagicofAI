"use client";
/* Dreamweave Router (Dec 23, 2026 — James's vision: one app where every
 * AI tool works together in harmony). Universal dream/goal entry:
 * understands intent locally (keyword routing, no charge for planning
 * preview), assembles a step-by-step chain across studios, makers,
 * Workbench, directory tools, search and My Realm agents — each step
 * labeled with where it runs and its base credit cost. Execution
 * happens in each studio (credits only on real success, owner free);
 * the router never dead-ends: every plan ends with directory/search/
 * agent fallbacks. Original Magic of AI Multiverse implementation. */
import { useMemo, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { setHandoff } from "@/lib/studioProjects";

interface Step { icon: string; name: string; href: string; where: string; cost: string; why: string }
const RULES: { keys: RegExp; steps: Step[] }[] = [
  { keys: /companion|avatar|ai friend|character to talk|virtual friend|persona/i, steps: [
    { icon: "💖", name: "Heartlight Haven", href: "/haven", where: "Runs inside", cost: "1 create", why: "Companion/avatar with effects, memory controls, check-ins, quests, voice" },
    { icon: "🧑‍🎤", name: "Character Forge", href: "/characters", where: "Runs inside", cost: "5 base", why: "Deep character sheet, backstory and gallery" },
    { icon: "🎬", name: "Starframe Cinema", href: "/videos", where: "Runs inside", cost: "25 base", why: "Put your companion in a captioned scene/video" },
    { icon: "👑", name: "My Realm", href: "/my-realm", where: "Runs inside", cost: "Estimate first", why: "Companion joins your assistant/avatar/agent team" },
  ]},
  { keys: /habit|goal|journal|planner|routine|meeting notes|action items|second brain|trip|travel|itinerary|family|kids|what if|simulate|tutor|study plan/i, steps: [
    { icon: "🛰️", name: "Orbit Life", href: "/orbit-life", where: "Runs inside", cost: "Free–1", why: "Life OS, tutor, meeting moon, knowledge nebula, journey, family, what-if" },
    { icon: "🌌", name: "Galaxy Workbench", href: "/workbench", where: "Runs inside", cost: "1–avatar chat", why: "Write, slides, charts, flashcards, campaign, code, access" },
    { icon: "👑", name: "My Realm", href: "/my-realm", where: "Runs inside", cost: "Estimate first", why: "Scheduled goals + approvals with your team" },
  ]},
  { keys: /song|music|beat|album|rap|melody|track/i, steps: [
    { icon: "🎵", name: "Nebula Songforge", href: "/music", where: "Runs inside", cost: "10/take", why: "Lyrics + style, 2 takes, extend/remix/cover" },
    { icon: "🎬", name: "Starframe Cinema", href: "/videos", where: "Runs inside", cost: "25 base", why: "Turn the song into a music video" },
    { icon: "📣", name: "Starbrand Kit", href: "/workbench", where: "Runs inside", cost: "Avatar chat", why: "Release posts + 7-day promo calendar" },
  ]},
  { keys: /video|movie|film|trailer|episode|show|cartoon|anime|clip/i, steps: [
    { icon: "🎬", name: "Starframe Cinema", href: "/videos", where: "Runs inside", cost: "25 base", why: "Storyboard, characters, captions, browser render" },
    { icon: "🎵", name: "Nebula Songforge", href: "/music", where: "Runs inside", cost: "10/take", why: "Soundtrack/theme in the same project" },
    { icon: "🎙️", name: "Starvoice Studio", href: "/voice", where: "Runs inside", cost: "2 base", why: "Voiceover for scenes" },
    { icon: "♿", name: "Caption file", href: "/workbench", where: "Runs inside", cost: "1", why: "Downloadable .srt/.vtt captions" },
  ]},
  { keys: /book|story|novel|audiobook|chapter|bedtime|tale/i, steps: [
    { icon: "📚", name: "Lunachapter Tales", href: "/audiobooks", where: "Runs inside", cost: "20/chapter", why: "Chapter story, choices, word-highlight narration" },
    { icon: "🖼️", name: "Nebula Canvas", href: "/images", where: "Runs inside", cost: "5 base", why: "Cover and scene art" },
    { icon: "🎬", name: "Trailer in Starframe Cinema", href: "/videos", where: "Runs inside", cost: "25 base", why: "Book trailer from your chapters" },
  ]},
  { keys: /business|brand|logo|sell|shop|marketing|ad |ads|social|post|promo|customer/i, steps: [
    { icon: "📣", name: "Starbrand Kit", href: "/workbench", where: "Runs inside", cost: "Avatar chat", why: "Taglines, posts, ad, 7-day calendar in your voice" },
    { icon: "✦", name: "Logo & brand makers", href: "/makers?maker=brand_kit", where: "Runs inside", cost: "5 base", why: "Logo, banner, palette, full brand ZIP" },
    { icon: "🖥️", name: "Pitch deck", href: "/workbench", where: "Runs inside", cost: "1–avatar chat", why: "Editable slides, present mode, HTML export" },
    { icon: "💸", name: "Publish & earn 90/10", href: "/creator-commission", where: "Runs inside", cost: "Free to view", why: "Monetize what you make; you keep 90%" },
  ]},
  { keys: /app|website|game|code|software|tool|build/i, steps: [
    { icon: "💻", name: "Spellcode Playground", href: "/workbench", where: "Runs inside", cost: "1 credit run", why: "Prototype HTML/CSS/JS with live preview" },
    { icon: "🛠️", name: "AI App Builder", href: "/app-builder", where: "Runs inside", cost: "50 base", why: "Idea → working app/site" },
    { icon: "🎮", name: "Game Maker", href: "/games", where: "Runs inside", cost: "50 base", why: "Playable game prototypes" },
    { icon: "💸", name: "Publish & earn 90/10", href: "/creator-commission", where: "Runs inside", cost: "Free to view", why: "Sell your app/website through Magic of AI Multiverse" },
  ]},
  { keys: /learn|study|exam|school|quiz|flashcard|teach|homework|language/i, steps: [
    { icon: "🃏", name: "Memory Orbit", href: "/workbench", where: "Runs inside", cost: "1", why: "Your notes → spaced-repetition flashcards" },
    { icon: "🎓", name: "Flashcards & Quizzes", href: "/learning-sets", where: "Runs inside", cost: "Maker cost", why: "Topic decks with scored practice" },
    { icon: "🔍", name: "Search with citations", href: "/search", where: "Runs inside", cost: "1 base", why: "Researched answers you can verify" },
  ]},
  { keys: /podcast|voice|audio|record|interview|transcri/i, steps: [
    { icon: "🎧", name: "Echo Orbit", href: "/audio", where: "Runs inside", cost: "Studio bands", why: "Record, cleanup, transcript, chapters, show notes" },
    { icon: "🎵", name: "Theme music", href: "/music", where: "Runs inside", cost: "10/take", why: "Intro/outro track for the show" },
    { icon: "♿", name: "Captions & read-aloud", href: "/workbench", where: "Runs inside", cost: "1", why: "Accessible episode files" },
  ]},
  { keys: /image|picture|art|photo|wallpaper|avatar|character|design/i, steps: [
    { icon: "🖼️", name: "Nebula Canvas", href: "/images", where: "Runs inside", cost: "5 base", why: "Generate art in Galaxy styles" },
    { icon: "🎞️", name: "Starcut Editor", href: "/media-editor", where: "Runs inside", cost: "1 base", why: "Filters, trim, snapshot, export" },
    { icon: "🧑‍🎤", name: "Character Forge", href: "/characters", where: "Runs inside", cost: "5 base", why: "Give art a character, voice and story" },
  ]},
  { keys: /write|essay|email|resume|blog|letter|speech|document|slides|presentation|data|chart|spreadsheet/i, steps: [
    { icon: "✍️", name: "Inkstar Canvas", href: "/workbench", where: "Runs inside", cost: "Avatar chat", why: "Draft with AI rewrite/tone + version history" },
    { icon: "🖥️", name: "Nova Deck", href: "/workbench", where: "Runs inside", cost: "1–avatar chat", why: "Outline → editable themed deck" },
    { icon: "📊", name: "Comet Charts", href: "/workbench", where: "Runs inside", cost: "1", why: "CSV → chart + stats" },
  ]},
];
const FALLBACK: Step[] = [
  { icon: "🔍", name: "Search + research", href: "/search", where: "Runs inside", cost: "1 base", why: "Cited answers + tool recommendations for your goal" },
  { icon: "🧰", name: "All 250,153 app/tool planets", href: "/tools", where: "200,614 run/open inside · 49,539 launch-only", cost: "1 handoff", why: "Skill-filtered directory with Pathweaver planner" },
  { icon: "👑", name: "My Realm agent team", href: "/my-realm", where: "Runs inside", cost: "Estimate first", why: "Your assistant/avatar/team plans and executes with approvals" },
];

export default function HarmonyRouter() {
  const [dream, setDream] = useState("");
  const [planned, setPlanned] = useState("");
  const steps = useMemo<Step[]>(() => {
    if (!planned.trim()) return [];
    const matched = RULES.filter((r) => r.keys.test(planned)).flatMap((r) => r.steps);
    const seen = new Set<string>();
    const unique = matched.filter((s) => (seen.has(s.name) ? false : (seen.add(s.name), true)));
    return [...unique.slice(0, 6), ...FALLBACK.filter((f) => !seen.has(f.name))].slice(0, 8);
  }, [planned]);

  function plan() {
    if (!dream.trim()) return;
    setPlanned(dream);
    try { setHandoff({ from: "story", title: dream.slice(0, 120), prompt: dream, text: dream }); } catch { /* handoff optional */ }
  }
  return (
    <Card title="🌌 Dreamweave Router — one dream, every tool in harmony"
      sub="Describe anything you want to make or achieve. Magic of AI Multiverse assembles the chain across studios, makers, Workbench, the 250,153 app/tool planets and your agent team — each step labeled with where it runs and what it costs. Planning preview is free; you approve before any spend in each studio.">
      <div className="flex flex-wrap gap-2">
        <input value={dream} onChange={(e) => setDream(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") plan(); }}
          placeholder="e.g. Launch my bakery: logo, menu flyer, promo video and a week of posts"
          aria-label="Describe your dream or goal"
          className="min-w-64 flex-1 rounded-lg bg-black/40 px-4 py-3 text-white outline-none ring-1 ring-white/10 focus:ring-fuchsia-500" />
        <button onClick={plan} className="rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-3 font-bold text-white">
          Assemble my plan ✨
        </button>
      </div>
      {steps.length > 0 && (
        <ol className="mt-5 space-y-3">
          {steps.map((s, i) => (
            <li key={s.name} className="flex flex-wrap items-center gap-3 rounded-2xl bg-black/30 p-4 ring-1 ring-white/10">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600/40 font-black text-white">{i + 1}</span>
              <span className="text-2xl" aria-hidden>{s.icon}</span>
              <span className="min-w-48 flex-1">
                <span className="font-semibold text-white">{s.name}</span>
                <span className="block text-sm text-slate-400">{s.why}</span>
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-slate-200">{s.where}</span>
              <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-xs text-amber-200">{s.cost} credits*</span>
              <Link href={s.href} className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white">Open →</Link>
            </li>
          ))}
        </ol>
      )}
      {steps.length > 0 && (
        <p className="mt-3 text-xs text-slate-500">
          *Base costs before tier discount; owner always free; charged only on real success in each studio.
          Steps share one Galaxy Project — send creations between studios with the handoff buttons inside them.
          If a step needs a specialist engine, the directory step launches the free official tool and brings you back — never a dead end.
        </p>
      )}
    </Card>
  );
}
