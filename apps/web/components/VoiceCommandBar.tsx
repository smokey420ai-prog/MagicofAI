"use client";
/* Whole-app Voice Command mode (Dec 23, 2026, James: "make it where
 * the whole apps voice activated").
 *
 * Opt-in only: listening starts when the user taps the mic in the
 * open app (push-to-talk or hands-free session while the app stays
 * open), with a visible listening indicator, captions/transcript,
 * stop/mute, and typed fallback. Commands navigate, search, open
 * the Credit Pack Store, and drive avatar/companion movement.
 * Voice NEVER buys/pays/withdraws/deletes — purchases always need
 * the on-screen Stripe confirm; finances stay Sovereign + passkey.
 *
 * Honest OS limits (shown in the panel): a web/PWA cannot wake-word
 * launch from a locked phone or listen in the background. Install
 * the app for a home-screen icon + shortcuts and use your phone
 * assistant/shortcut to open it; sign-in is saved securely on the
 * device (HttpOnly session cookie up to 7 days, password never
 * stored in the app) so opening it logs you back in instantly
 * while the session is valid. */
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { parseVoiceCommand, SUMMON_PHRASES, VOICE_HONEST_LIMITS } from "@/lib/voiceCommands";
import LivingFace from "@/components/LivingFace";

export default function VoiceCommandBar() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [caption, setCaption] = useState("");
  const [typed, setTyped] = useState("");
  const [summoned, setSummoned] = useState(0);
  const [showOnboarding, setShowOnboarding] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem("moa-summon-onboarding-seen")) setShowOnboarding(true);
    } catch { /* private mode */ }
  }, []);
  function dismissOnboarding() {
    setShowOnboarding(false);
    try { localStorage.setItem("moa-summon-onboarding-seen", "1"); } catch { /* ignore */ }
  }
  const recRef = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const handsFreeRef = useRef(false);

  function execute(raw: string) {
    const cmd = parseVoiceCommand(raw);
    setTranscript(raw);
    setCaption(cmd.label);
    switch (cmd.kind) {
      case "summon": {
        setOpen(true); setSummoned(Date.now()); dismissOnboarding();
        try {
          const u = new SpeechSynthesisUtterance(
            "Your avatar assistant summoned! Magic of AI is listening. What shall we do?");
          u.pitch = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u);
        } catch { /* captions remain */ }
        if (cmd.remainder) {
          const rest = parseVoiceCommand(cmd.remainder);
          if (rest.kind !== "unknown" && rest.kind !== "summon") {
            setTimeout(() => execRef.current(cmd.remainder), 350);
          }
        } else if (!listening) {
          startListening();
        }
        break;
      }
      case "navigate": case "open-store": case "search":
        router.push(cmd.route); break;
      case "mute":
        stopListening(); setHandsFree(false); handsFreeRef.current = false; break;
      case "move": case "stop": case "goto": case "pickup":
      case "drop": case "talk": case "companion":
        if (pathname?.startsWith("/avatar-creator")) {
          window.dispatchEvent(new CustomEvent("moa:voice-command", { detail: raw }));
        } else {
          sessionStorage.setItem("moa-pending-voice", raw);
          router.push("/avatar-creator#movement");
        }
        break;
      default:
        break; // help / refused-money / unknown: caption explains
    }
  }
  const execRef = useRef(execute); execRef.current = execute;

  function stopListening() {
    try { recRef.current?.stop(); } catch { /* already stopped */ }
    setListening(false);
  }

  function startListening() {
    const w = window as unknown as {
      SpeechRecognition?: new () => any; // eslint-disable-line @typescript-eslint/no-explicit-any
      webkitSpeechRecognition?: new () => any; // eslint-disable-line @typescript-eslint/no-explicit-any
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setCaption("This browser has no speech recognition — type commands below instead. Touch, keys, and controller still work. Nothing faked.");
      return;
    }
    const rec = new Rec();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = handsFreeRef.current;
    rec.onresult = (e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const last = e.results?.[e.results.length - 1];
      const text = last?.[0]?.transcript ?? "";
      if (text) execRef.current(text);
    };
    rec.onend = () => {
      setListening(false);
      if (handsFreeRef.current) {
        try { rec.start(); setListening(true); } catch { /* session ended */ }
      }
    };
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    try { rec.start(); setListening(true); }
    catch { setCaption("Mic could not start — check browser microphone permission, or type the command."); }
  }

  useEffect(() => () => { handsFreeRef.current = false; stopListening(); }, []);

  return (
    <div className="fixed bottom-20 right-3 z-50 sm:bottom-6">
      {open && (
        <div className="mb-2 w-[min(92vw,380px)] rounded-2xl bg-slate-900/95 p-4 shadow-2xl ring-1 ring-violet-400/40"
          role="dialog" aria-label="Voice Command mode">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-white">🎙️ Voice Command</h2>
            <button className="min-h-[44px] rounded-lg bg-white/10 px-3 text-white"
              onClick={() => { setOpen(false); handsFreeRef.current = false; setHandsFree(false); stopListening(); }}>
              Close
            </button>
          </div>
          <div className="mt-2 rounded-xl bg-violet-600/25 p-3 text-center">
            <div className={summoned ? "animate-pulse" : ""} key={summoned}>
              <LivingFace seed="gody-summon" name="Your avatar assistant" size={72}
                expression={summoned ? "excited" : "happy"}
                talkingText={summoned ? "Your avatar assistant summoned! Magic of AI is listening." : ""} />
            </div>
            <p className="mt-1 text-sm font-bold text-white">✨ Summon Magic of AI — say any one:</p>
            {SUMMON_PHRASES.map((phrase) => (
              <p key={phrase} className="text-base font-black text-amber-200">“{phrase}”</p>
            ))}
            <p className="text-xs text-slate-200">All three work equally. Add a command in one breath:
              “Magic of AI summon, open planets.”{" "}
              <Link href="/manual" className="underline">📖 Summon Manual</Link></p>
          </div>
          <p className="mt-2 text-xs text-slate-300">
            Then say: “open planets”, “search wizard”, “walk forward”, “go to the market”,
            “pick up the crystal”, “companion fetch”, “open magic theater”, “buy credits”
            (opens the store — voice never completes a purchase), “help”, “mute”.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button aria-pressed={listening}
              className={`min-h-[44px] rounded-lg px-4 py-2 font-semibold text-white ${listening ? "bg-red-600" : "bg-fuchsia-600"}`}
              onClick={() => (listening ? stopListening() : startListening())}>
              {listening ? "🔴 Listening… tap to stop" : "🎙️ Tap & speak"}
            </button>
            <label className="flex min-h-[44px] items-center gap-2 text-sm text-slate-200">
              <input type="checkbox" checked={handsFree}
                onChange={(e) => {
                  setHandsFree(e.target.checked);
                  handsFreeRef.current = e.target.checked;
                  if (e.target.checked && !listening) startListening();
                  if (!e.target.checked) stopListening();
                }} />
              Hands-free session (app open only)
            </label>
          </div>
          <form className="mt-3 flex gap-2"
            onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { execute(typed); setTyped(""); } }}>
            <input value={typed} onChange={(e) => setTyped(e.target.value)}
              aria-label="Type a voice command"
              placeholder="Or type a command…"
              className="min-h-[44px] min-w-0 flex-1 rounded-lg bg-black/40 px-3 py-2 text-white outline-none ring-1 ring-white/15 focus:ring-violet-400" />
            <button type="submit" className="btn-primary min-h-[44px]">Do it</button>
          </form>
          {transcript && (
            <p className="mt-2 text-xs text-slate-400">Heard: “{transcript}”</p>
          )}
          {caption && (
            <p role="status" aria-live="polite"
              className="mt-2 rounded-lg bg-violet-500/15 px-3 py-2 text-sm text-violet-100">
              {caption}
            </p>
          )}
          <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
            {VOICE_HONEST_LIMITS} Tip: after installing, long-press the app icon for
            shortcuts (Planets, Move Avatar, Assistant), or add an OS assistant/shortcut
            phrase that opens Magic of AI Multiverse, then tap the mic here.
          </p>
        </div>
      )}
      {showOnboarding && !open && (
        <div className="mb-2 w-[min(92vw,360px)] rounded-2xl bg-slate-900/95 p-4 shadow-2xl ring-2 ring-amber-300/60"
          role="dialog" aria-label="Learn to summon Magic of AI">
          <p className="font-black text-white">✨ You can summon Magic of AI by voice!</p>
          <p className="mt-1 text-sm text-slate-200">Tap the mic, then say any one of these three phrases:</p>
          {SUMMON_PHRASES.map((phrase) => (
            <p key={phrase} className="text-center text-lg font-black text-amber-200">“{phrase}”</p>
          ))}
          <p className="text-xs text-slate-300">Your avatar assistant appears and listens for your command — navigate,
            search, move your avatar, command your companion, open the Theater or store.
            Listening only while the app is open and you enable the mic; nothing recorded or kept.
            Voice never buys/pays/withdraws.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="min-h-[44px] rounded-full bg-fuchsia-600 px-4 font-bold text-white"
              onClick={() => { setOpen(true); dismissOnboarding(); startListening(); }}>
              🎙️ Practice summoning</button>
            <Link href="/manual" onClick={dismissOnboarding}
              className="min-h-[44px] rounded-full bg-slate-700 px-4 py-2 font-semibold text-white">
              📖 Summon Manual</Link>
            <button className="min-h-[44px] rounded-full bg-white/10 px-4 text-white"
              onClick={dismissOnboarding}>Skip</button>
          </div>
        </div>
      )}
      <button aria-expanded={open} aria-label="Open Voice Command mode — summon Magic of AI"
        className="min-h-[52px] rounded-full bg-fuchsia-600 px-5 py-3 font-bold text-white shadow-2xl ring-2 ring-white/30"
        onClick={() => setOpen((o) => !o)}>
        {listening ? "🔴 Listening" : "✨ Summon · 🎙️ Voice"}
      </button>
    </div>
  );
}
