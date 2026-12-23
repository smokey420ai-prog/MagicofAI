"use client";
/* Mirrorforge App Planets (Dec 23, 2026 — James: non-free AI apps
 * get Magic of AI Multiverse's own similar apps as planets; paid apps
 * themselves stay out). Original coined names/UI/copy/code, no
 * competitor names, no copied assets/templates/prompts. Each planet
 * is a distinct usable mini-app powered by deterministic local
 * generation (free lane, honest limits labelled). Planet built
 * first, then its 7-10 character cast renders below the app.
 * Generation charges 1 credit via mirror-* ids (owner 0), only
 * after validation + successful local computation. Stepping into a
 * planet records planet-allowance exploration (owner unlimited). */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import PlanetCast from "@/components/PlanetCast";
import { godPost } from "@/lib/god";

interface SimilarApp {
  id: string; name: string; galaxy: string; icon: string;
  cluster: string; blurb: string; skills: string[];
  inputLabel: string; placeholder: string; limit: string;
  portal: string; portalLabel: string;
}

export const SIMILAR_APPS: SimilarApp[] = [
  { id: "brandwave", name: "Brandwave Campaign Studio", galaxy: "Marketing Galaxy", icon: "📣",
    cluster: "Marketing & social campaign apps", skills: ["marketing", "social", "copywriting"],
    blurb: "Turn one offer into hooks, a 7-day post calendar, captions and a launch checklist.",
    inputLabel: "Your offer / product", placeholder: "e.g. Galaxy-themed birthday song maker for parents",
    limit: "Local campaign drafting — it does not post for you or buy ads; you review and publish.",
    portal: "/create", portalLabel: "Galaxy Forge" },
  { id: "docunebula", name: "DocuNebula Brief Builder", galaxy: "Business Galaxy", icon: "📄",
    cluster: "Business docs & proposal apps", skills: ["documents", "business", "writing"],
    blurb: "Turn rough notes into a structured brief: goal, audience, sections, risks, next steps.",
    inputLabel: "Rough notes", placeholder: "Paste bullet notes, a client request, or a project idea…",
    limit: "Structure and drafting help from your notes — verify facts, prices and promises yourself.",
    portal: "/workbench", portalLabel: "Galaxy Workbench" },
  { id: "datacomet", name: "DataComet Analyst", galaxy: "Data Galaxy", icon: "☄️",
    cluster: "Data analysis & chart apps", skills: ["data analysis", "charts", "spreadsheets"],
    blurb: "Paste CSV numbers and get totals, averages, min/max, trend notes and a bar-chart readout.",
    inputLabel: "CSV rows (label,value per line)", placeholder: "Jan,120\nFeb,180\nMar,150",
    limit: "Descriptive stats on pasted data only — no live database connection or forecasting guarantee.",
    portal: "/workbench", portalLabel: "Comet Charts" },
  { id: "linguaorbit", name: "LinguaOrbit Access Studio", galaxy: "Language Galaxy", icon: "🌍",
    cluster: "Translation & accessibility apps", skills: ["translation", "accessibility", "captions"],
    blurb: "Plain-language rewrite, caption cleanup, alt-text drafting and a travel phrase starter.",
    inputLabel: "Text to make clearer / caption / describe", placeholder: "Paste a paragraph, captions, or describe an image…",
    limit: "Starter phrasebook + clarity tools, not certified translation or legal accessibility compliance.",
    portal: "/workbench", portalLabel: "Open Galaxy Access" },
  { id: "questforge", name: "Questforge Game Builder", galaxy: "Games Galaxy", icon: "🎮",
    cluster: "Game builder apps", skills: ["game design", "characters", "world building"],
    blurb: "Design a playable text quest: hero, world, 5 scenes, choices, win/lose endings, exportable script.",
    inputLabel: "Game idea / theme", placeholder: "e.g. A moon-fox courier delivering dream mail",
    limit: "Text-quest builder — full 3D/engine export lives in Game Maker portals, not faked here.",
    portal: "/games", portalLabel: "Game Maker" },
  { id: "appspark", name: "AppSpark Prototype Builder", galaxy: "Builder Galaxy", icon: "🛠️",
    cluster: "App builder apps", skills: ["app building", "prototyping", "product"],
    blurb: "Turn an app idea into screens, user flows, data model, build checklist and a starter HTML export.",
    inputLabel: "App idea", placeholder: "e.g. Habit tracker for night-shift nurses with streaks",
    limit: "Prototype spec + starter page — publishing/monetizing follows creator 90/10 terms.",
    portal: "/app-builder", portalLabel: "App Builder" },
  { id: "researchraven", name: "ResearchRaven Deep Brief", galaxy: "Research Galaxy", icon: "🔎",
    cluster: "Deep research apps", skills: ["research", "search", "summaries"],
    blurb: "Build a research plan: sub-questions, source checklist, evidence table and synthesis outline.",
    inputLabel: "Research question", placeholder: "e.g. What helps small creators grow without ads?",
    limit: "Planning + synthesis scaffold; live cited answers come from Magic search, never invented sources.",
    portal: "/search", portalLabel: "AI Search" },
  { id: "moneymoon", name: "MoneyMoon School", galaxy: "Money Galaxy", icon: "🌙",
    cluster: "Finance education apps", skills: ["budgeting", "saving", "money education"],
    blurb: "Budget split, savings-goal timeline and debt-payoff order from your own numbers.",
    inputLabel: "Monthly income, essentials, goal amount (comma separated)", placeholder: "3000, 1800, 5000",
    limit: "Education and arithmetic only — not financial advice, no real-money trading or account access.",
    portal: "/orbit-life", portalLabel: "Orbit Life" },
  { id: "fitstar", name: "FitStar Wellness Coach", galaxy: "Wellness Galaxy", icon: "⭐",
    cluster: "Fitness & wellness apps", skills: ["fitness", "habits", "wellness"],
    blurb: "A gentle weekly movement plan, habit stack and check-in prompts matched to your level.",
    inputLabel: "Goal + level + minutes/day", placeholder: "e.g. Feel stronger, beginner, 20 minutes",
    limit: "General wellness only — no diagnosis/treatment; stop if pain, ask a clinician for medical needs.",
    portal: "/orbit-life", portalLabel: "Orbit Life" },
  { id: "legallantern", name: "LegalLantern Explainer", galaxy: "Civic Galaxy", icon: "🏮",
    cluster: "Legal explainer apps", skills: ["plain language", "contracts", "checklists"],
    blurb: "Plain-language clause explainer: what to look for, questions to ask, red-flag checklist.",
    inputLabel: "Clause or agreement excerpt", placeholder: "Paste a clause you want explained in plain words…",
    limit: "Education only, not legal advice or a lawyer; high-stakes agreements need a qualified attorney.",
    portal: "/search", portalLabel: "AI Search" },
  { id: "remixrelay", name: "Remix Relay Studio", galaxy: "Remix Galaxy", icon: "🔁",
    cluster: "Feature planet · remix / extend / cover", skills: ["remix_extend", "music_generation", "writing"],
    blurb: "Plan a remix, extension or cover: keep/change map, new sections, style directions, rights checklist.",
    inputLabel: "Original song/story/video idea + what to change", placeholder: "e.g. My birthday song — make a dreamy extended version with a bridge",
    limit: "Direction + structure plan; audio rendering portals to Nebula Songforge. Only remix work you own or may use.",
    portal: "/music", portalLabel: "Nebula Songforge" },
  { id: "voicebooth", name: "Emotion Voice Booth", galaxy: "Voice Galaxy", icon: "🎭",
    cluster: "Feature planet · voice emotion", skills: ["voice_emotion", "text_to_speech"],
    blurb: "Turn lines into directed voice scripts with emotion, pace, pause and emphasis marks.",
    inputLabel: "Lines to direct", placeholder: "Paste narration or dialogue lines, one per line…",
    limit: "Direction script for Starvoice/Echo Orbit lanes; emotion quality depends on the voice lane used.",
    portal: "/voice", portalLabel: "Starvoice Studio" },
  { id: "flashcomet", name: "Flashcard Comet", galaxy: "Memory Galaxy", icon: "🃏",
    cluster: "Feature planet · flashcards & recall", skills: ["spaced_repetition", "tutoring_study"],
    blurb: "Turn notes into question/answer cards with a 1-3-7-14 day spaced-review schedule.",
    inputLabel: "Notes (Term: definition lines work best)", placeholder: "Photosynthesis: plants convert light to energy\nMitochondria: cell energy powerhouse",
    limit: "Cards come from your notes only — check definitions before exams.",
    portal: "/orbit-life", portalLabel: "Tutor Orbit" },
  { id: "brandnebula", name: "Brand Kit Nebula", galaxy: "Brand Galaxy", icon: "🎨",
    cluster: "Feature planet · brand identity", skills: ["brand_identity", "logo_branding", "color_palette"],
    blurb: "A starter identity system: palette, type pairing, voice rules, logo directions, do/don't list.",
    inputLabel: "Brand name + vibe", placeholder: "e.g. Moonberry Bakery — cozy, cosmic, family",
    limit: "Starter system + directions; final logo art portals to Nebula Canvas/makers.",
    portal: "/images", portalLabel: "Nebula Canvas" },
  { id: "citationtrail", name: "Citation Trail Keeper", galaxy: "Evidence Galaxy", icon: "🧾",
    cluster: "Feature planet · citations", skills: ["citation_trail", "research_search"],
    blurb: "Claim-by-claim evidence log, source quality checks and a clean bibliography scaffold.",
    inputLabel: "Claims to verify (one per line)", placeholder: "Paste claims from a draft, one per line…",
    limit: "Never invents sources — pair with Magic AI Search and paste real source details.",
    portal: "/search", portalLabel: "AI Search" },
  { id: "masterdock", name: "Stem & Mastering Dock", galaxy: "Audio Galaxy", icon: "🎚️",
    cluster: "Feature planet · stems & mastering", skills: ["audio_mastering", "audio_editing"],
    blurb: "Mix/master plan: stem checklist, loudness targets, EQ/compression order, export specs per platform.",
    inputLabel: "Track type + where it will play", placeholder: "e.g. Birthday song with vocals, for phone speakers and YouTube",
    limit: "Plan + targets; actual stem separation/mastering portals to Echo Orbit/free embeds, labelled.",
    portal: "/audio", portalLabel: "Echo Orbit" },
  { id: "avatartalk", name: "Avatar Talk Stage", galaxy: "Avatar Galaxy", icon: "🧑‍🎤",
    cluster: "Feature planet · avatar performance", skills: ["avatar_performance", "avatar_character", "captions_subtitles"],
    blurb: "Talking-avatar scene pack: script beats, expressions, gestures, captions and backdrop direction.",
    inputLabel: "What should your avatar say/do?", placeholder: "e.g. Welcome viewers and announce my new song in 30 seconds",
    limit: "Scene/script pack with animated-preview honesty — photoreal lip-sync is not faked; portal to Haven/Starframe.",
    portal: "/haven", portalLabel: "Heartlight Haven" },
  { id: "storyboard", name: "Storyboard Starframe Desk", galaxy: "Cinema Galaxy", icon: "🎬",
    cluster: "Feature planet · storyboard direction", skills: ["storyboard_direction", "text_to_video", "animation"],
    blurb: "Shot-by-shot storyboard: framing, camera move, action, dialogue, sound and transition per scene.",
    inputLabel: "Scene / story beat", placeholder: "e.g. A wizard opens a portal above a birthday cake, friends cheer",
    limit: "Direction board; animated render portals to Starframe Cinema with its labelled limits.",
    portal: "/videos", portalLabel: "Starframe Cinema" },
];

const IN = "w-full rounded-lg bg-black/40 px-3 py-2 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500";
const BTN = "rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-violet-300";
const GHOST = "rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-violet-300";

function lines(text: string): string[] {
  return text.split(/\n|;/).map((x) => x.trim()).filter(Boolean);
}
function keywords(text: string): string[] {
  const stop = new Set("the a an and or for with your you our this that from into are was were will can all any per day".split(" "));
  const seen: string[] = [];
  for (const w of text.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/)) {
    if (w.length > 3 && !stop.has(w) && !seen.includes(w)) seen.push(w);
    if (seen.length >= 8) break;
  }
  return seen;
}

function generate(app: SimilarApp, input: string, audience: string, tone: string): string {
  const topic = input.trim();
  const aud = audience.trim() || "your audience";
  const kw = keywords(topic);
  const head = `${app.icon} ${app.name} — ${app.cluster}\nFor: ${aud} · Tone: ${tone}\nHonest limit: ${app.limit}\n`;
  switch (app.id) {
    case "brandwave": {
      const hooks = [
        `Stop scrolling, ${aud} — ${topic} just landed in the galaxy.`,
        `I made ${topic} so ${aud} never start from a blank page again.`,
        `3 mistakes ${aud} make before trying ${topic} (and the fix).`,
        `POV: ${topic} does the boring part while you keep the magic.`,
        `Would you try ${topic}? Watch what happens in 30 seconds.`,
      ];
      const days = ["Teaser hook", "Problem story", "Demo clip", "Before/after", "FAQ answer", "Creator duet/remix prompt", "Launch + call to action"];
      return `${head}\nHOOKS\n${hooks.map((h, i) => `${i + 1}. ${h}`).join("\n")}\n\n7-DAY CALENDAR\n${days.map((d, i) => `Day ${i + 1}: ${d} — angle: ${kw[i % Math.max(kw.length, 1)] || "magic"} · CTA: try it, save this, share with one friend.`).join("\n")}\n\nCAPTION STARTER\n${topic} for ${aud}. Made in Magic of AI Multiverse — portal it into Nebula Songforge or Starframe Cinema for a soundtrack/video, then publish under creator 90/10 if you sell it.\n\nCHECKLIST\n□ One clear promise  □ First 2 seconds hook  □ Captions on  □ Link in bio  □ Reply to first comments  □ Repost best performer`;
    }
    case "docunebula": {
      const pts = lines(topic);
      return `${head}\nBRIEF: ${pts[0] || topic}\n\nGOAL\nDeliver a clear outcome for ${aud} without scope creep.\n\nKEY POINTS FROM YOUR NOTES\n${(pts.length ? pts : [topic]).map((p) => `• ${p}`).join("\n")}\n\nSECTIONS TO WRITE\n1. Problem & audience\n2. Offer / solution\n3. Deliverables & timeline\n4. Price / terms (fill in — never invented here)\n5. Risks & assumptions\n6. Next step + decision needed\n\nQUESTIONS BEFORE SENDING\n• What does success look like in one sentence?\n• What is explicitly out of scope?\n• Who approves, and by when?`;
    }
    case "datacomet": {
      const rows = lines(topic).map((r) => {
        const [label, raw] = r.split(/[,:\t]/).map((x) => x?.trim());
        return { label: label || "row", value: Number(String(raw ?? "").replace(/[^0-9.-]/g, "")) };
      }).filter((r) => Number.isFinite(r.value));
      if (rows.length < 2) return "";
      const vals = rows.map((r) => r.value);
      const total = vals.reduce((a, b) => a + b, 0);
      const avg = total / vals.length;
      const max = Math.max(...vals), min = Math.min(...vals);
      const trend = vals[vals.length - 1] > vals[0] ? "rising" : vals[vals.length - 1] < vals[0] ? "falling" : "flat";
      const bars = rows.map((r) => `${r.label.padEnd(12)} ${"█".repeat(Math.max(1, Math.round((r.value / (max || 1)) * 24)))} ${r.value}`).join("\n");
      return `${head}\nROWS: ${rows.length} · TOTAL: ${total.toLocaleString()} · AVERAGE: ${avg.toFixed(2)}\nMIN: ${min} · MAX: ${max} · FIRST→LAST TREND: ${trend}\n\nCHART\n${bars}\n\nREADOUT\n• Strongest point: ${rows[vals.indexOf(max)].label} (${max}).\n• Weakest point: ${rows[vals.indexOf(min)].label} (${min}).\n• Next check: is the ${trend} trend seasonal, one-off, or a real change? Compare the same period before deciding.`;
    }
    case "linguaorbit": {
      const plain = topic.replace(/\butilize\b/gi, "use").replace(/\bapproximately\b/gi, "about")
        .replace(/\bin order to\b/gi, "to").replace(/\s+/g, " ").trim();
      const sentences = plain.split(/(?<=[.!?])\s+/).filter(Boolean);
      return `${head}\nPLAIN-LANGUAGE VERSION\n${sentences.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(" ")}\n\nCAPTION CLEANUP (short lines)\n${sentences.flatMap((s) => s.match(/.{1,42}(\s|$)/g) || [s]).map((s) => s.trim()).filter(Boolean).join("\n")}\n\nALT-TEXT STARTER\n"Image showing: ${topic.slice(0, 140)}${topic.length > 140 ? "…" : ""}" — add who/where/action, skip 'image of'.\n\nPHRASE STARTER (say it kindly)\nHello · Thank you · Please · Where is…? · I need help · How much is this?\n(Pair with Starvoice Studio to hear phrases spoken.)`;
    }
    case "questforge": {
      const hero = kw[0] ? `a ${kw[0]}-touched hero` : "a small brave hero";
      const scenes = ["The Portal Landing", "The Whispering Market", "The Broken Bridge", "The Keeper's Riddle", "The Starlight Finale"];
      return `${head}\nTITLE: ${topic.slice(0, 60)}\nHERO: ${hero} serving ${aud}.\n\nSCENES\n${scenes.map((s, i) => `${i + 1}. ${s} — Choice A: help someone and gain an ally. Choice B: rush ahead and gain speed but lose a clue. ${i === scenes.length - 1 ? "Finale uses every ally/clue collected." : "Both paths continue; choices change the ending text."}`).join("\n")}\n\nENDINGS\n★ Golden: allies + clues complete.  ☾ Silver: finished with one missing piece.  ↻ Retry: learn the riddle, replay smarter.\n\nEXPORT NEXT: portal to Game Maker for visuals, Lunachapter Tales for narrated version, publish 90/10 if sold.`;
    }
    case "appspark": {
      const name = (kw.slice(0, 2).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("") || "Star") + "Spark";
      return `${head}\nAPP NAME (working): ${name}\nPROMISE: ${topic} for ${aud}.\n\nSCREENS\n1. Home — today's one action + progress ring\n2. Create — 3-field quick add, no blank-page fear\n3. Library — saved items, search, favorites\n4. Detail — edit, share, export\n5. Settings — account, credits, privacy\n\nDATA MODEL\nUser · Item(title, notes, status, created_at) · Favorite · Reminder\n\nBUILD CHECKLIST\n□ Landing promise  □ Auth  □ CRUD + search  □ Empty states  □ Mobile layout  □ Credits on generation only  □ Publish terms 90/10\n\nSTARTER HTML\n<!doctype html><title>${name}</title><main><h1>${name}</h1><p>${topic}</p><button>Start</button></main>`;
    }
    case "researchraven": {
      return `${head}\nQUESTION\n${topic}\n\nSUB-QUESTIONS\n1. What is already known, and by whom?\n2. What evidence would change the answer?\n3. Who benefits / who is harmed?\n4. What do critics and alternatives say?\n5. What is the smallest test ${aud} can run this week?\n\nSOURCE CHECKLIST (use Magic AI Search for live cited sources)\n□ Primary/official  □ Recent (date checked)  □ Independent second source  □ Data/method shown  □ Conflicts disclosed\n\nEVIDENCE TABLE\nClaim | Source | Date | Strength | Counterpoint\n(fill only from real sources — never invent citations)\n\nSYNTHESIS OUTLINE\nAnswer in 2 lines → strongest evidence → uncertainty → recommendation → next test.`;
    }
    case "moneymoon": {
      const nums = topic.split(/[^0-9.]+/).filter(Boolean).map(Number);
      if (nums.length < 3) return "";
      const [income, essentials, goal] = nums;
      const left = Math.max(0, income - essentials);
      const save = Math.round(left * 0.5), fun = Math.round(left * 0.3), buffer = left - save - fun;
      const months = save > 0 ? Math.ceil(goal / save) : 0;
      return `${head}\nINCOME ${income.toLocaleString()} · ESSENTIALS ${essentials.toLocaleString()} · LEFT ${left.toLocaleString()}/mo\n\nSUGGESTED SPLIT OF WHAT'S LEFT\n• Save toward goal: ${save.toLocaleString()}/mo\n• Fun/guilt-free: ${fun.toLocaleString()}/mo\n• Buffer/surprises: ${buffer.toLocaleString()}/mo\n\nGOAL ${goal.toLocaleString()}: ${save > 0 ? `about ${months} month(s) at that save rate` : "no room yet — trim essentials or raise income first"}.\n\nDEBT ORDER (education): minimums on all → extra to highest interest first → roll payments forward.\nThis is arithmetic practice, not personal financial advice.`;
    }
    case "fitstar": {
      const mins = Number(topic.match(/(\d+)\s*(min|minute)/i)?.[1] || 20);
      const level = /advanced|athlete/i.test(topic) ? "advanced" : /intermediate/i.test(topic) ? "intermediate" : "beginner";
      return `${head}\nPLAN: ${topic} · Level: ${level} · ${mins} min/day\n\nWEEK\nMon: Walk + mobility (${mins} min)\nTue: Bodyweight circuit — sit-to-stand, wall push-ups, glute bridge, march in place (2–3 rounds, easy breathing)\nWed: Walk + stretch\nThu: Repeat circuit, add 1 rep where comfortable\nFri: Walk + balance practice near support\nSat: Fun movement you enjoy\nSun: Rest + plan next week\n\nHABIT STACK\nAfter breakfast → shoes on → ${mins} minutes → check the box → star on calendar.\nStop with pain/dizziness. General wellness only — not medical advice.`;
    }
    case "legallantern": {
      const flags = [
        [/auto.?renew|automatic renewal/i, "Auto-renewal: check notice window and how to cancel."],
        [/indemnif/i, "Indemnity: you may pay the other side's losses — scope matters."],
        [/arbitrat|waive.*jury|class action/i, "Dispute limits: arbitration / jury or class-action waiver."],
        [/unlimited liability|liable for all/i, "Broad liability wording — look for a cap."],
        [/terminate.*without notice|sole discretion/i, "One-sided termination/discretion — ask for notice + cure period."],
        [/perpetual|irrevocable|worldwide.*license/i, "Broad IP license — check what rights you keep."],
      ].filter(([re]) => (re as RegExp).test(topic)).map(([, msg]) => `• ${msg}`);
      return `${head}\nEXCERPT (first 300 chars)\n${topic.slice(0, 300)}${topic.length > 300 ? "…" : ""}\n\nPLAIN QUESTIONS TO ASK\n• Who must do what, by when, and what happens if they don't?\n• How does this end (term, termination, notice)?\n• Who owns work/data created under it?\n• What is the maximum money at risk?\n• Which law/court decides disputes?\n\nRED-FLAG SCAN\n${flags.length ? flags.join("\n") : "• No common red-flag phrases matched in this excerpt — still read term, payment, liability, IP and termination sections in full."}\n\nEducation only — not legal advice. For signing anything high-stakes, get a qualified attorney in your jurisdiction.`;
    }
    case "remixrelay": {
      return `${head}\nORIGINAL: ${topic}\n\nKEEP / CHANGE MAP\nKEEP: melody hook, title idea, emotional core.\nCHANGE: tempo feel, instrumentation palette, one new section, ending lift.\n\nEXTENDED STRUCTURE\nIntro (tease hook) → Verse → Chorus → New bridge (answer the chorus question) → Final chorus +1 harmony → Sparkle outro.\n\nCOVER DIRECTION\nSame words, new world: ${tone} arrangement for ${aud}; record guide vocal first, then build around it in Nebula Songforge.\n\nRIGHTS CHECK\n□ Your own work or licensed  □ No copied lyrics/melody from others  □ Credit collaborators`;
    }
    case "voicebooth": {
      const ls = lines(topic);
      const emotions = ["warm smile", "quiet wonder", "bright excitement", "gentle concern", "proud lift"];
      return `${head}\nDIRECTED SCRIPT\n${(ls.length ? ls : [topic]).map((l, i) => `[${emotions[i % emotions.length]} · pace ${i % 2 ? "slightly slow" : "natural"} · pause before key word]\n"${l}"`).join("\n\n")}\n\nDELIVERY NOTES\n• Breathe at punctuation, smile on greetings, drop pitch at sentence ends for calm authority.\n• Record 2 takes: one safe, one bigger. Portal to Starvoice Studio / Echo Orbit to render.`;
    }
    case "flashcomet": {
      const cards = lines(topic).map((l) => {
        const [term, def] = l.split(/[:\-–]/).map((x) => x?.trim());
        return def ? { q: `What is ${term}?`, a: def } : { q: `Explain: ${l.slice(0, 60)}`, a: l };
      });
      if (!cards.length) return "";
      return `${head}\nCARDS (${cards.length})\n${cards.map((c, i) => `${i + 1}. Q: ${c.q}\n   A: ${c.a}`).join("\n")}\n\nSPACED REVIEW\nToday: learn + first recall · Tomorrow: recall cold · Day 3: mixed shuffle · Day 7: teach it aloud · Day 14: final check.\nMissed a card? It returns tomorrow — that's the system working.`;
    }
    case "brandnebula": {
      let h = 0; for (const ch of topic) h = (h * 31 + ch.charCodeAt(0)) % 360;
      const pal = [0, 40, 150, 210, 300].map((o) => `hsl(${(h + o) % 360} 80% ${o === 0 ? 55 : 65}%)`);
      return `${head}\nBRAND: ${topic}\n\nPALETTE (seeded from your name)\n${pal.map((c, i) => `${["Primary", "Accent", "Support", "Deep", "Sparkle"][i]}: ${c}`).join("\n")}\n\nTYPE PAIRING\nHeadlines: rounded geometric bold · Body: clean humanist sans · Accent: handwritten for notes only.\n\nVOICE RULES\nSay: warm, specific, one promise per message. Never: hype without proof, copied slogans.\n\nLOGO DIRECTIONS\n1. Orbit ring around initial letter  2. Sparkle negative-space mark  3. Mascot silhouette (original character)\nPortal to Nebula Canvas to render, then save the kit with your project.`;
    }
    case "citationtrail": {
      const claims = lines(topic);
      return `${head}\nEVIDENCE LOG\n${(claims.length ? claims : [topic]).map((c, i) => `${i + 1}. CLAIM: ${c}\n   Source: __________  Date: ______  Type: primary / secondary / opinion\n   Supports? yes / partly / no   Counterpoint: __________`).join("\n\n")}\n\nQUALITY CHECKS\n□ Official/primary source found  □ Date current  □ Second independent source  □ Numbers show method  □ Conflicts disclosed\n\nBIBLIOGRAPHY SCAFFOLD\nAuthor/Org. (Year). Title. Publisher/Site. URL. Accessed date.\nFill only from real sources via Magic AI Search — never invent a citation.`;
    }
    case "masterdock": {
      return `${head}\nTRACK: ${topic}\n\nSTEM CHECKLIST\n□ Lead vocal  □ Backing vocals  □ Beat/drums  □ Bass  □ Melody/instruments  □ FX/ambience\n\nMIX ORDER\n1. Balance levels (vocal first)  2. Clean mud (gentle low-cut on non-bass)  3. De-ess harsh S  4. Light compression on vocal  5. Reverb/delay sends, keep words clear  6. Stereo width on instruments, mono-safe bass\n\nMASTER TARGETS (starting points)\nStreaming/video: about -14 LUFS integrated, true peak -1 dB. Phone speakers: check vocal + melody survive small speakers.\nExport WAV master + MP3 share copy. Portal to Echo Orbit for editing/mastering tools.`;
    }
    case "avatartalk": {
      const beats = lines(topic);
      return `${head}\nSCENE: ${topic}\n\nBEATS\n${(beats.length ? beats : [topic]).map((b, i) => `${i + 1}. [${["smile + wave", "point to sparkle", "open hands", "nod + grin"][i % 4]}] "${b}"\n   Caption: ${b.slice(0, 60)}`).join("\n")}\n\nSTAGE DIRECTION\nBackdrop: galaxy gradient, soft rim light. Framing: chest-up, eyes to camera. Captions on, big and readable.\nHonest label: animated avatar scene pack — not photoreal lip-sync. Build the character in Heartlight Haven, render motion in Starframe Cinema.`;
    }
    case "storyboard": {
      const beats = lines(topic);
      const shots = ["Wide establishing", "Medium character", "Close-up reaction", "Over-shoulder action", "Hero wide finale"];
      return `${head}\nBOARD: ${topic}\n\n${(beats.length ? beats : [topic]).flatMap((b, bi) => shots.slice(0, bi === 0 ? 5 : 2).map((shot, i) => `SHOT ${bi * 5 + i + 1} · ${shot}\nAction: ${b}\nCamera: ${["slow push-in", "gentle orbit", "static, let faces act", "tracking follow", "rise + reveal"][i]} · Sound: ${["ambient sparkle", "dialogue clean", "music dip", "whoosh portal", "theme swell"][i]} · Transition: ${i === 4 ? "fade to logo" : "cut on movement"}`)).join("\n\n")}\n\nPortal to Starframe Cinema to build frames + animated render.`;
    }
    default:
      return `${head}\n${topic}`;
  }
}

export default function SimilarAppPlanetsClient() {
  const [activeId, setActiveId] = useState(SIMILAR_APPS[0].id);
  const app = useMemo(() => SIMILAR_APPS.find((a) => a.id === activeId) || SIMILAR_APPS[0], [activeId]);
  const [input, setInput] = useState("");
  const [audience, setAudience] = useState("");
  const [tone, setTone] = useState("warm and clear");
  const [output, setOutput] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [library, setLibrary] = useState<{ app: string; at: string; text: string }[]>([]);

  useEffect(() => {
    try { setLibrary(JSON.parse(localStorage.getItem("mirrorforge-library") || "[]")); } catch { /* fresh */ }
  }, []);

  async function stepIn(next: SimilarApp) {
    setActiveId(next.id); setOutput(""); setMsg("");
    // Planet-allowance exploration (owner unlimited/no meter server-side).
    // Fail-open: a preview must never lock because metering hiccuped.
    try {
      await godPost("tools/planet-explore", { planet_id: `magic-similar:${next.id}` }, true);
    } catch { /* preview stays open */ }
  }

  async function run() {
    const text = input.trim();
    if (text.length < 3) { setMsg("Add a little more detail first — nothing was charged."); return; }
    const result = generate(app, text, audience, tone);
    if (!result) {
      setMsg(app.id === "datacomet"
        ? "Paste at least 2 CSV rows like Jan,120 — nothing was charged."
        : "Enter income, essentials and goal as three numbers — nothing was charged.");
      return;
    }
    setBusy(true);
    const key = `mirror:${app.id}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
    const r = await godPost<{ ok: boolean; credits_charged: number }>(
      "tools/real-tool/charge", { tool: `mirror-${app.id}`, idempotency_key: key }, true);
    setBusy(false);
    if (!(r.live && r.data?.ok)) {
      setMsg(`${r.error || "Could not charge credits — sign in / check balance, then retry."} Nothing was charged and nothing was generated.`);
      return;
    }
    setOutput(result);
    setMsg(r.data.credits_charged > 0 ? "1 credit charged for this run." : "0 credits charged.");
    const entry = { app: app.name, at: new Date().toISOString(), text: result };
    const nextLib = [entry, ...library].slice(0, 30);
    setLibrary(nextLib);
    try { localStorage.setItem("mirrorforge-library", JSON.stringify(nextLib)); } catch { /* device full */ }
  }

  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([output], { type: "text/plain" }));
    a.download = `${app.id}-magic-of-ai.txt`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  return (
    <div className="space-y-6">
      <Card title="🪞 Mirrorforge App Planets"
        sub="Paid app categories, rebuilt as Magic of AI Multiverse's own original mini-apps. The paid apps themselves are not listed or launched here — these planets run inside Magic of AI Multiverse on free/local lanes, 1 credit per generation, honest limits labelled.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" role="tablist" aria-label="Similar app planets">
          {SIMILAR_APPS.map((a) => (
            <button key={a.id} type="button" role="tab" aria-selected={a.id === activeId}
              onClick={() => void stepIn(a)}
              className={`rounded-3xl border p-3 text-left backdrop-blur transition hover:bg-white/15 ${a.id === activeId ? "border-fuchsia-300 bg-fuchsia-500/20" : "border-white/15 bg-white/5"}`}>
              <span className="text-2xl" aria-hidden="true">{a.icon}</span>
              <span className="mt-1 block font-bold text-white">{a.name}</span>
              <span className="block text-[11px] text-fuchsia-200">{a.galaxy}</span>
              <span className="block text-[11px] text-slate-400">{a.cluster}</span>
              <span className="mt-1 block text-[11px] font-semibold text-cyan-200">🪐 Step into planet</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Existing Magic studios already cover music, video, audiobooks, voice, image, companions/avatars,
          slides/data/study and app/game building at deeper depth — Mirrorforge adds the uncovered
          paid-category workflows as distinct usable planets. More clusters queue in the daily cycle.
        </p>
      </Card>

      <Card title={`${app.icon} ${app.name}`} sub={`${app.blurb} Skills: ${app.skills.join(" · ")}. ${app.limit}`}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-slate-300 sm:col-span-2">
            <span className="mb-1 block font-semibold text-slate-200">{app.inputLabel}</span>
            <textarea className={IN} rows={5} value={input} onChange={(e) => setInput(e.target.value)}
              placeholder={app.placeholder} aria-label={app.inputLabel} />
          </label>
          <label className="block text-sm text-slate-300">
            <span className="mb-1 block font-semibold text-slate-200">Audience</span>
            <input className={IN} value={audience} onChange={(e) => setAudience(e.target.value)}
              placeholder="Who is this for?" aria-label="Audience" />
          </label>
          <label className="block text-sm text-slate-300">
            <span className="mb-1 block font-semibold text-slate-200">Tone</span>
            <select className={IN} value={tone} onChange={(e) => setTone(e.target.value)} aria-label="Tone">
              {["warm and clear", "bold and playful", "calm and professional", "dreamy and cinematic"].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={BTN} disabled={busy} onClick={() => void run()}>
            {busy ? "Working…" : `✨ Run ${app.name} · 1 credit`}
          </button>
          <Link className={GHOST} href={app.portal}>Portal: {app.portalLabel} →</Link>
          <Link className={GHOST} href="/creator-commission">Publish &amp; sell 90/10 →</Link>
        </div>
        {msg && <p className="mt-2 text-sm text-cyan-200" aria-live="polite">{msg}</p>}
        {output && (
          <div>
            <div className="mt-3 max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-2xl bg-black/40 p-4 text-sm leading-relaxed text-slate-100 ring-1 ring-white/10"
              tabIndex={0} aria-label="Generated result">{output}</div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={GHOST} onClick={download}>⬇ Export</button>
              <button type="button" className={GHOST}
                onClick={() => void navigator.clipboard?.writeText(output).then(() => setMsg("Copied."))}>📋 Copy</button>
            </div>
          </div>
        )}
        {library.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-slate-200">
              📚 Mirrorforge library on this device ({library.length})
            </summary>
            <ul className="mt-2 space-y-1 text-xs text-slate-400">
              {library.slice(0, 10).map((x, i) => (
                <li key={i}>{new Date(x.at).toLocaleString()} — {x.app}: {x.text.slice(0, 90)}…</li>
              ))}
            </ul>
          </details>
        )}
        {/* Planet first, then cast: this planet's 7-10 original
            characters, speech-to-speech, below its app. */}
        <PlanetCast planet={app.name} galaxy={app.galaxy} skills={app.skills}
          description={app.blurb} runsInside equivalent={app.portal} featured />
      </Card>
    </div>
  );
}
