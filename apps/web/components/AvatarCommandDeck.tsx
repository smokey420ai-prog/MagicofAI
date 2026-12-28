"use client";
/* Avatar command deck (v45): fixed collapsible panel for your avatar
 * and companion. Type or speak a command — open/use any tool or app
 * (via the registry/launcher), travel, search, build, buy, quest,
 * call — and the deck shows where it would take you and asks
 * first. It only navigates to existing pages; it never charges
 * anything itself. Actions on the destination page show their cost
 * first, are charged only on success, and owner James is always 0. */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import LivingAvatar from "@/components/LivingAvatar";

const COST_NOTE =
  "Nothing is charged here. Actions on the next page show their cost first, " +
  "are charged only on success, and owner James is always 0.";

/* Tool/app commands: avatar and companion can reach every app and tool
 * through the planet registry and the tool launcher. Tools that run
 * inside open inside; launch-only tools are labelled launch-only and
 * hand off to the tool's official site — never faked as running here. */
const TOOL_NOTE =
  "Your avatar and companion can access all apps and tools through the " +
  "registry and launcher: inside tools open inside, and launch-only tools " +
  "are labelled launch-only and hand off to the tool's official site. " +
  "Nothing is charged here; the open/launch handoff on the next page " +
  "shows its cost first (1 credit), is charged only on success, owner " +
  "James is always 0, and the external tool itself is free at its " +
  "official site.";

interface Pending { label: string; href: string; note?: string }
interface Line { who: "you" | "deck"; text: string }

function namesFromDevice(): { avatar: string; companion: string } {
  let avatar = "Explorer";
  let companion = "Companion";
  try {
    const cur = JSON.parse(localStorage.getItem("magic-avatar-current") || "null");
    if (cur?.name) avatar = String(cur.name).slice(0, 40);
    if (cur?.kind === "companion" && cur?.name) companion = String(cur.name).slice(0, 40);
    const looks = JSON.parse(localStorage.getItem("magic-avatar-looks") || "null");
    if (Array.isArray(looks)) {
      const pal = looks.find((l) => l && l.kind === "companion" && l.name);
      if (pal) companion = String(pal.name).slice(0, 40);
      const me = looks.find((l) => l && l.kind === "avatar" && l.name);
      if (me && avatar === "Explorer") avatar = String(me.name).slice(0, 40);
    }
  } catch { /* friendly defaults above */ }
  return { avatar, companion };
}

/** Route a spoken/typed command to an existing page, or null. */
function routeCommand(raw: string): Pending | null {
  const text = raw.trim().toLowerCase();
  if (!text) return null;
  const after = (re: RegExp) => {
    const m = text.match(re);
    return m ? m[1].trim().replace(/[.!?]+$/, "") : "";
  };
  /* "open/use/launch/run <tool or app>" — checked before the generic
   * verbs below so "use the image editor" reaches the tool registry /
   * launcher instead of falling through. Known in-app destinations
   * keep their own pages; a target naming a planet/world goes to the
   * planet registry, everything else to the tool launcher search.
   * Both `search=` (the command contract) and `q=` (what the registry
   * and directory pages read) are carried so the filter really lands.
   * Confirmation + cost note happen in submit, as for every route. */
  const toolTarget = after(
    /\b(?:open|use|launch|run|start)\s+(?:the\s+|a\s+|an\s+|my\s+)?(.+)/,
  )
    .replace(/\s+(?:please|app|tool)$/, "")
    .replace(/\s+to\s+.+$/, "")
    .trim();
  if (toolTarget) {
    if (/\b(store|pricing|credits?|packs?|plans?|subscription)\b/.test(toolTarget))
      return { label: "Open the Store — plans & credit packs", href: "/pricing" };
    if (/\b(starphone|phone|call|messages?)\b/.test(toolTarget))
      return { label: "Open Starphone to call or message friends", href: "/starphone" };
    if (/\b(workbench|editor hub)\b/.test(toolTarget))
      return { label: "Open the Galaxy Workbench to edit and make changes", href: "/workbench" };
    if (/\b(studios?|creator)\b/.test(toolTarget))
      return { label: "Open the Creator Studios to build and make", href: "/create" };
    if (/\b(avatar|companion)\b/.test(toolTarget))
      return { label: "Open Avatar & companion", href: "/avatar-creator" };
    if (/\bmanual\b/.test(toolTarget))
      return { label: "Open the Manual", href: "/manual" };
    if (/\b(quest|mission|starquest)\b/.test(toolTarget))
      return { label: "Open Starquest for quests", href: "/starquest" };
    if (/^(planets?|planet registry|all planets)$/.test(toolTarget))
      return {
        label: "Open the planet registry — every app/tool planet",
        href: "/planets",
        note: TOOL_NOTE,
      };
    if (/^(all\s+)?(apps?|tools?|app\/tool planets?|tool directory|directory|registry|launcher)$/.test(toolTarget))
      return {
        label: "Open the tool launcher — all apps & tools",
        href: "/tools",
        note: TOOL_NOTE,
      };
    const enc = encodeURIComponent(toolTarget);
    if (/\b(planet|world|galaxy|universe)\b/.test(toolTarget) || toolTarget.endsWith(" planet"))
      return {
        label: `Find the “${toolTarget}” planet in the registry`,
        href: `/planets?search=${enc}&q=${enc}`,
        note: TOOL_NOTE,
      };
    return {
      label: `Open/use “${toolTarget}” in the tool launcher`,
      href: `/tools?search=${enc}&q=${enc}`,
      note: TOOL_NOTE,
    };
  }
  /* "a tool/app for X" and "search tools/apps for X" → launcher search,
   * before the planet-search branch below claims the word "search". */
  const toolFor = after(/\b(?:tools?|apps?)\b[^.]*\bfor\s+(.+)/);
  if (toolFor) {
    const q = toolFor.replace(/\s+please$/, "");
    const enc = encodeURIComponent(q);
    return {
      label: `Find a tool/app for “${q}” in the launcher`,
      href: `/tools?search=${enc}&q=${enc}`,
      note: TOOL_NOTE,
    };
  }
  /* Edit/change first, so "call my avatar and edit this" or "make a
   * change" routes to making, not phoning — except changing a plan,
   * which is billing. Every route still asks for on-screen
   * confirmation before navigating (see submit). */
  if (/\b(change|upgrade|downgrade)\b[^.]*\b(plan|subscription|tier)\b/.test(text))
    return { label: "Open the Store — plans & credit packs", href: "/pricing" };
  if (/\b(edit|change|rewrite|revise|fix|update|workbench)\b/.test(text))
    return { label: "Open the Galaxy Workbench to edit and make changes", href: "/workbench" };
  if (/\b(buy|shop|store|credits?|packs?|subscribe|plan)\b/.test(text))
    return { label: "Open the Store — plans & credit packs", href: "/pricing" };
  if (/\b(build|create|make|design|studio)\b/.test(text))
    return { label: "Open the Creator Studios to build and make", href: "/create" };
  if (/\b(call|phone|ring|message|text)\b/.test(text))
    return { label: "Open Starphone to call or message friends", href: "/starphone" };
  if (/\b(quest|mission|adventure|starquest)\b/.test(text))
    return { label: "Open Starquest for quests", href: "/starquest" };
  if (/\b(search|find|look for)\b/.test(text)) {
    const q = after(/\b(?:search|find|look for)(?: for)?\s+(.+)/);
    return {
      label: q ? `Search planets for “${q}”` : "Open planet search",
      href: q ? `/search-planet?q=${encodeURIComponent(q)}` : "/search-planet",
    };
  }
  if (/\b(travel|fly|go|visit|teleport|take me)\b/.test(text)) {
    const q = after(/\b(?:travel|fly|go|visit|teleport|take me)(?: to)?\s+(.+)/);
    return {
      label: q ? `Travel toward “${q}” — pick the planet to land` : "Open the planet map to travel",
      href: q ? `/planets?search=${encodeURIComponent(q)}&q=${encodeURIComponent(q)}` : "/planets",
    };
  }
  return null;
}


export default function AvatarCommandDeck() {
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState({ avatar: "Explorer", companion: "Companion" });
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState("");
  /* Avatar lip-syncs while its transcript reply is "speaking". */
  const [speaking, setSpeaking] = useState(false);
  const recognition = useRef<{ stop: () => void } | null>(null);
  const speakTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const callHandled = useRef(false);
  useEffect(() => { setNames(namesFromDevice()); }, []);

  /* First-contact call: arriving with ?call=avatar (the Starphone
   * "Call your avatar" button) auto-opens the deck with a greeting in
   * the captions. Speech-to-speech or text from here; consequential
   * actions still confirm on screen, and purchases/withdrawals are
   * never voice-only. */
  useEffect(() => {
    if (callHandled.current) return;
    let isCall = false;
    try {
      isCall = new URLSearchParams(window.location.search).get("call") === "avatar";
    } catch { isCall = false; }
    if (!isCall) return;
    callHandled.current = true;
    const who = namesFromDevice().avatar;
    setOpen(true);
    setLines([
      { who: "deck", text: `Calling your avatar… ${who} is here.` },
      {
        who: "deck",
        text: "Talk speech-to-speech or type: ask me to open or use any tool or app, " +
          "make changes, build, edit, search, travel, buy, quest, or call a friend. " +
          "Your avatar and companion can access all apps and tools through the " +
          "registry and launcher. I confirm on screen before " +
          "anything consequential, costs show first and charge only on success " +
          "(owner James always 0), and purchases or withdrawals are never voice-only.",
      },
    ]);
    setSpeaking(true);
    if (speakTimer.current) clearTimeout(speakTimer.current);
    speakTimer.current = setTimeout(() => setSpeaking(false), 6000);
  }, []);
  useEffect(() => () => {
    try { recognition.current?.stop(); } catch { /* already stopped */ }
    if (speakTimer.current) clearTimeout(speakTimer.current);
  }, []);

  const say = (who: Line["who"], text: string) => {
    setLines((prev) => [...prev.slice(-5), { who, text }]);
    if (who === "deck") {
      setSpeaking(true);
      if (speakTimer.current) clearTimeout(speakTimer.current);
      speakTimer.current = setTimeout(
        () => setSpeaking(false),
        Math.min(6000, 1200 + text.length * 28),
      );
    }
  };

  const submit = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    say("you", text);
    setDraft("");
    const routed = routeCommand(text);
    if (routed) {
      setPending(routed);
      say("deck", `${routed.label}? ${routed.note ?? COST_NOTE}`);
    } else {
      setPending(null);
      say("deck",
        "I can route open/use a tool or app, travel, search, build, edit, change, make, buy, quest, and call commands. " +
        "For everything else, ask your avatar or open the Manual below.");
    }
  };

  const listen = () => {
    const w = window as unknown as Record<string, unknown>;
    const Ctor = (w.SpeechRecognition || w.webkitSpeechRecognition) as
      (new () => Record<string, unknown>) | undefined;
    if (!Ctor) {
      setMicNote("Voice input isn't available in this browser — typing works, and captions appear below.");
      return;
    }
    try {
      const rec = new Ctor() as {
        lang: string; interimResults: boolean; stop: () => void; start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onend: (() => void) | null; onerror: (() => void) | null;
      };
      rec.lang = "en-US";
      rec.interimResults = false;
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript ?? "";
        if (transcript) submit(transcript);
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => {
        setListening(false);
        setMicNote("The microphone didn't catch that — please type your command.");
      };
      recognition.current = rec;
      setMicNote("");
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setMicNote("Voice input couldn't start here — typing works, and captions appear below.");
    }
  };

  if (!open) {
    return (
      <button type="button" aria-label={`Open avatar command deck for ${names.avatar} and ${names.companion}`}
        aria-expanded={false} onClick={() => setOpen(true)}
        className="fixed bottom-24 left-3 z-40 flex min-h-[48px] items-center gap-2 rounded-full border border-cyan-300/40 bg-[#160b33]/90 py-1 pl-1 pr-4 font-semibold text-white shadow-glow backdrop-blur">
        <LivingAvatar size={44} talking={speaking} label={`Avatar ${names.avatar}`} />
        <span className="max-w-[9rem] truncate">{names.avatar}</span>
        <span aria-hidden>🎙️</span>
      </button>
    );
  }

  return (
    <section aria-label="Avatar command deck"
      className="fixed bottom-24 left-3 z-40 w-[min(92vw,340px)] rounded-3xl border border-white/15 bg-[#120826]/95 p-4 text-white shadow-2xl backdrop-blur">
      <div className="flex items-center gap-3">
        <LivingAvatar size={58} talking={speaking}
          lookOverride={listening ? { expression: "thinking" } : undefined}
          label={`Avatar ${names.avatar}${speaking ? ", speaking" : ""}`} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{names.avatar}</p>
          <p className="truncate text-xs text-slate-400">with {names.companion} 🐾</p>
          {speaking && <p className="text-xs text-cyan-200">🗣️ speaking…</p>}
          {listening && <p className="text-xs text-red-200">👂 listening…</p>}
        </div>
        <LivingAvatar size={58} talking={listening}
          emote={speaking ? "cheer" : "none"}
          lookOverride={{ expression: listening ? "excited" : "happy", accessory: "wings", aura: "#22d3ee" }}
          label={`Companion ${names.companion}`} />
        <button type="button" aria-label="Close avatar command deck" aria-expanded={true}
          onClick={() => setOpen(false)}
          className="grid min-h-[48px] min-w-[48px] place-items-center rounded-full bg-white/10 text-lg">✕</button>
      </div>

      <p className="mt-2 text-sm text-slate-300">
        Talk speech-to-speech or type. Tell {names.avatar} what to do: “open/use
        &lt;tool or app&gt;”, “make a change…”, “edit…”, “build…”, “travel to…”,
        “search…”, “buy credits”, “quest”, or “call a friend”. {names.avatar} and{" "}
        {names.companion} can access all apps and tools through the registry and
        launcher — inside tools open inside, launch-only tools are labelled
        launch-only and hand off to the official site. I confirm on screen before
        anything consequential — purchases and withdrawals are never voice-only.{" "}
        {COST_NOTE}
      </p>

      {/* captions / transcript */}
      <div aria-live="polite" aria-label="Command captions"
        className="mt-2 max-h-32 space-y-1 overflow-y-auto rounded-2xl bg-black/40 p-2 text-sm">
        {lines.length === 0
          ? <p className="text-slate-500">Captions of your commands will appear here.</p>
          : lines.map((l, i) => (
            <p key={i} className={l.who === "you" ? "text-cyan-100" : "text-fuchsia-100"}>
              <span className="font-semibold">{l.who === "you" ? "You: " : `${names.avatar}: `}</span>{l.text}
            </p>
          ))}
      </div>

      {pending && (
        <div className="mt-2 flex gap-2">
          <button type="button"
            onClick={() => {
              const p = pending; setPending(null); setOpen(false);
              /* v46: avatar auto-launches on the translucent VR app
                 screen in front of your eyes (stick = mouse, bottom
                 button = clicker, mini keyboard). Full-page open
                 stays one tap inside the screen. */
              window.dispatchEvent(new CustomEvent("moa:app-screen", { detail: p }));
            }}
            className="min-h-[48px] flex-1 rounded-full bg-violet-600 px-4 font-semibold text-white">
            🖥️ Launch on my screen — {pending.label}
          </button>
          <button type="button" onClick={() => { setPending(null); say("deck", "Okay, staying here."); }}
            className="min-h-[48px] rounded-full bg-white/10 px-4 font-semibold">
            Stay
          </button>
        </div>
      )}

      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(draft); }}>
        <label className="sr-only" htmlFor="moa-command-input">Command for your avatar</label>
        <input id="moa-command-input" value={draft} onChange={(e) => setDraft(e.target.value)}
          placeholder="open/use tool… / edit… / travel to… / call…"
          className="min-h-[48px] min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 text-white placeholder:text-slate-500" />
        <button type="button" onClick={listen} aria-label="Speak a command"
          aria-pressed={listening}
          className={`grid min-h-[48px] min-w-[48px] place-items-center rounded-full text-lg ${listening ? "bg-red-500" : "bg-cyan-600"}`}>
          🎤
        </button>
        <button type="submit" aria-label="Send command"
          className="min-h-[48px] rounded-full bg-violet-600 px-4 font-semibold">Go</button>
      </form>
      {listening && <p className="mt-1 text-xs text-red-200">Listening… speak now.</p>}
      {micNote && <p className="mt-1 text-xs text-amber-200">{micNote}</p>}

      <p className="mt-2 flex flex-wrap gap-x-3 text-sm">
        <Link href="/assistant" className="min-h-[48px] content-center text-cyan-200 underline">Ask your avatar</Link>
        <Link href="/tools" className="min-h-[48px] content-center text-cyan-200 underline">All apps &amp; tools</Link>
        <Link href="/planets" className="min-h-[48px] content-center text-cyan-200 underline">Planet registry</Link>
        <Link href="/manual" className="min-h-[48px] content-center text-cyan-200 underline">Manual</Link>
        <Link href="/avatar-creator" className="min-h-[48px] content-center text-cyan-200 underline">Avatar &amp; companion</Link>
      </p>
    </section>
  );
}
