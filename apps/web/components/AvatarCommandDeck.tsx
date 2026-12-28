"use client";
/* Avatar command deck (v45): fixed collapsible panel for your avatar
 * and companion. Type or speak a command — travel, search, build, buy,
 * quest, call — and the deck shows where it would take you and asks
 * first. It only navigates to existing pages; it never charges
 * anything itself. Actions on the destination page show their cost
 * first, are charged only on success, and owner James is always 0. */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const COST_NOTE =
  "Nothing is charged here. Actions on the next page show their cost first, " +
  "are charged only on success, and owner James is always 0.";

interface Pending { label: string; href: string }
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
  if (/\b(call|phone|ring|message|text)\b/.test(text))
    return { label: "Open Starphone to call or message friends", href: "/starphone" };
  if (/\b(quest|mission|adventure|starquest)\b/.test(text))
    return { label: "Open Starquest for quests", href: "/starquest" };
  if (/\b(buy|shop|store|credits?|packs?|subscribe|plan)\b/.test(text))
    return { label: "Open the Store — plans & credit packs", href: "/pricing" };
  if (/\b(build|create|make|design|studio)\b/.test(text))
    return { label: "Open the Creator Studios", href: "/create" };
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
      href: q ? `/planets?search=${encodeURIComponent(q)}` : "/planets",
    };
  }
  return null;
}

function Face({ seed, label }: { seed: string; label: string }) {
  const hues = [265, 190, 320, 150, 35, 210];
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) % hues.length;
  const hue = hues[h];
  return (
    <svg width="52" height="52" viewBox="0 0 52 52" role="img" aria-label={label}
      className="shrink-0 rounded-full border border-white/25">
      <circle cx="26" cy="26" r="26" fill={`hsl(${hue} 60% 22%)`} />
      <circle cx="26" cy="29" r="14" fill={`hsl(${hue} 70% 78%)`} />
      <path d="M12 26a14 14 0 0 1 28 0l-3-9a16 16 0 0 0-22 0z" fill={`hsl(${hue} 65% 45%)`} />
      <circle cx="21" cy="29" r="2" fill="#1e1b2e" />
      <circle cx="31" cy="29" r="2" fill="#1e1b2e" />
      <path d="M21 36q5 4 10 0" stroke="#1e1b2e" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="17" cy="34" r="2.4" fill={`hsl(${hue} 90% 70%)`} opacity=".7" />
      <circle cx="35" cy="34" r="2.4" fill={`hsl(${hue} 90% 70%)`} opacity=".7" />
    </svg>
  );
}

export default function AvatarCommandDeck() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState({ avatar: "Explorer", companion: "Companion" });
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState("");
  const recognition = useRef<{ stop: () => void } | null>(null);

  useEffect(() => { setNames(namesFromDevice()); }, []);
  useEffect(() => () => { try { recognition.current?.stop(); } catch { /* already stopped */ } }, []);

  const say = (who: Line["who"], text: string) =>
    setLines((prev) => [...prev.slice(-5), { who, text }]);

  const submit = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    say("you", text);
    setDraft("");
    const routed = routeCommand(text);
    if (routed) {
      setPending(routed);
      say("deck", `${routed.label}? ${COST_NOTE}`);
    } else {
      setPending(null);
      say("deck",
        "I can route travel, search, build, buy, quest, and call commands. " +
        "For everything else, ask Gody or open the Manual below.");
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
        <Face seed={names.avatar} label="" />
        <span className="max-w-[9rem] truncate">{names.avatar}</span>
        <span aria-hidden>🎙️</span>
      </button>
    );
  }

  return (
    <section aria-label="Avatar command deck"
      className="fixed bottom-24 left-3 z-40 w-[min(92vw,340px)] rounded-3xl border border-white/15 bg-[#120826]/95 p-4 text-white shadow-2xl backdrop-blur">
      <div className="flex items-center gap-3">
        <Face seed={names.avatar} label={`Avatar ${names.avatar}`} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{names.avatar}</p>
          <p className="truncate text-xs text-slate-400">with {names.companion} 🐾</p>
        </div>
        <Face seed={names.companion} label={`Companion ${names.companion}`} />
        <button type="button" aria-label="Close avatar command deck" aria-expanded={true}
          onClick={() => setOpen(false)}
          className="grid min-h-[48px] min-w-[48px] place-items-center rounded-full bg-white/10 text-lg">✕</button>
      </div>

      <p className="mt-2 text-sm text-slate-300">
        Tell {names.avatar} where to go: “travel to…”, “search…”, “build…”, “buy credits”,
        “quest”, or “call a friend”. I confirm before moving — {COST_NOTE}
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
            onClick={() => { const href = pending.href; setPending(null); setOpen(false); router.push(href); }}
            className="min-h-[48px] flex-1 rounded-full bg-violet-600 px-4 font-semibold text-white">
            ✅ Yes — {pending.label}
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
          placeholder="travel to… / search… / quest / call…"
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
        <Link href="/assistant" className="min-h-[48px] content-center text-cyan-200 underline">Ask Gody</Link>
        <Link href="/manual" className="min-h-[48px] content-center text-cyan-200 underline">Manual</Link>
        <Link href="/avatar-creator" className="min-h-[48px] content-center text-cyan-200 underline">Avatar &amp; companion</Link>
      </p>
    </section>
  );
}
