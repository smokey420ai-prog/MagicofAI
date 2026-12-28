"use client";
/**
 * Sovereign Steward — owner personal assistant + 5,000-agent team
 * (Dec 23, 2026). Owner-only page (owner layout + server require_owner).
 *
 * Speech-to-speech: webkitSpeechRecognition/SpeechRecognition when the
 * browser offers it (honest unsupported note + text fallback otherwise),
 * spoken replies via speechSynthesis with Sovereign's voice profile
 * (pitch/rate + voice picker), push-to-talk, hands-free toggle
 * (auto-listen after each reply), interrupt, live transcript.
 *
 * Consequential intents come back from the API with needs_confirmation +
 * a read-back; nothing executes until James taps Confirm or says
 * "confirm" AFTER the read-back was shown. Withdrawals are never
 * voice/command executed — the API refuses and links the passkey panel.
 *
 * Honest concurrency: 5,000 agents on roster (standby); active work is
 * pooled within free limits and squads wake on dispatch. No claim of
 * 5,000 simultaneous calls anywhere in this UI.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { godGet, godPost } from "@/lib/god";

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyRec = Record<string, any>;

const SOVEREIGN_VOICE = { pitch: 0.82, rate: 0.96, tone: "deep, calm, chief-of-staff" };
const EXAMPLES = [
  "What needs done?",
  "Approve the low-risk batch",
  "Tell the harvest squad to keep going to 50,000",
  "What's my revenue and what's pending?",
];

type Pending =
  | { kind: "command"; text: string; readback: string; agentId?: string }
  | { kind: "dispatch"; payload: AnyRec; readback: string };

interface Turn { who: string; text: string; note?: string }

const isUnavailable = (v: any) => !!v && v.status === "unavailable";
const list = (v: any): any[] => (Array.isArray(v) ? v : []);

/** CSS/SVG portrait medallion — no external assets. Realistic cinematic
 *  description lives in the copy beside it; the medallion is the
 *  Galaxy/gold-cosmic emblem of that character. */
function SovereignMedallion({ speaking }: { speaking: boolean }) {
  return (
    <svg viewBox="0 0 220 220" role="img" className="sovereign-medallion"
      aria-label="Sovereign Steward medallion: a calm, bearded steward in a midnight-and-gold coat holding a gold staff with an armillary sphere, planets orbiting behind him"
      style={{ width: 168, height: 168, flex: "none" }}>
      <defs>
        <radialGradient id="sov-bg" cx="50%" cy="38%" r="75%">
          <stop offset="0%" stopColor="#2b2350" />
          <stop offset="55%" stopColor="#14102e" />
          <stop offset="100%" stopColor="#070514" />
        </radialGradient>
        <linearGradient id="sov-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe9a8" />
          <stop offset="50%" stopColor="#e8b94a" />
          <stop offset="100%" stopColor="#9a6b14" />
        </linearGradient>
        <linearGradient id="sov-coat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#232a52" />
          <stop offset="100%" stopColor="#0b0e26" />
        </linearGradient>
      </defs>
      <circle cx="110" cy="110" r="104" fill="url(#sov-bg)" stroke="url(#sov-gold)" strokeWidth="3" />
      <circle cx="110" cy="110" r="94" fill="none" stroke="#e8b94a" strokeOpacity="0.35" strokeWidth="1" />
      {/* stars + orbiting planets */}
      {[[38, 52], [66, 30], [160, 36], [184, 74], [30, 110], [188, 128], [52, 168], [172, 170], [110, 22]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.2 : 1.3} fill="#ffe9a8" opacity="0.85" />
      ))}
      <ellipse cx="110" cy="104" rx="88" ry="30" fill="none" stroke="#8f7bff" strokeOpacity="0.4" strokeWidth="1" transform="rotate(-14 110 104)" />
      <circle cx="188" cy="82" r="6" fill="#7dd3fc" />
      <circle cx="34" cy="132" r="4.5" fill="#f0abfc" />
      {/* staff with armillary sphere */}
      <line x1="162" y1="86" x2="172" y2="196" stroke="url(#sov-gold)" strokeWidth="4" strokeLinecap="round" />
      <g className={speaking ? "sovereign-orb sovereign-orb-live" : "sovereign-orb"}>
        <circle cx="160" cy="66" r="17" fill="none" stroke="url(#sov-gold)" strokeWidth="2.5" />
        <ellipse cx="160" cy="66" rx="17" ry="6.5" fill="none" stroke="#ffe9a8" strokeWidth="1.4" />
        <ellipse cx="160" cy="66" rx="6.5" ry="17" fill="none" stroke="#ffe9a8" strokeWidth="1.4" />
        <circle cx="160" cy="66" r="4" fill="#fff3c4" />
      </g>
      {/* figure: head, silvered hair, trimmed beard, coat, medallion */}
      <path d="M52 198 C58 152 78 138 104 138 C132 138 150 154 156 198 Z" fill="url(#sov-coat)" stroke="#e8b94a" strokeOpacity="0.5" />
      <path d="M92 140 L104 176 L118 140 L110 138 L104 152 L98 138 Z" fill="#1b1440" />
      <circle cx="104" cy="168" r="9" fill="none" stroke="url(#sov-gold)" strokeWidth="2.5" />
      <circle cx="104" cy="168" r="3" fill="#ffe9a8" />
      <ellipse cx="104" cy="104" rx="27" ry="32" fill="#c99b76" />
      <path d="M77 100 C76 72 90 60 104 60 C120 60 132 74 131 102 C128 84 120 74 104 74 C88 74 80 84 77 100 Z" fill="#3a3348" />
      <path d="M78 98 C80 78 88 68 96 64 C86 74 82 86 82 100 Z" fill="#b9b3c9" opacity="0.8" />
      <path d="M130 98 C128 78 120 68 112 64 C122 74 126 86 126 100 Z" fill="#b9b3c9" opacity="0.8" />
      <path d="M84 118 C88 140 96 148 104 148 C112 148 120 140 124 118 C118 130 112 134 104 134 C96 134 90 130 84 118 Z" fill="#4a4258" />
      <circle cx="93" cy="104" r="2.6" fill="#17122b" />
      <circle cx="115" cy="104" r="2.6" fill="#17122b" />
      <path d="M86 96 Q93 92 100 96 M108 96 Q115 92 122 96" stroke="#2c2640" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M97 122 Q104 126 111 122" stroke="#7c4a3a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {/* gold constellation lines from the medallion */}
      <path d="M104 168 L66 188 M104 168 L142 190 M104 168 L104 198" stroke="#e8b94a" strokeOpacity="0.55" strokeWidth="1.2" />
    </svg>
  );
}

export default function OwnerAssistantClient() {
  const [briefing, setBriefing] = useState<AnyRec | null>(null);
  const [briefingError, setBriefingError] = useState<string | null>(null);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [roster, setRoster] = useState<AnyRec | null>(null);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [division, setDivision] = useState("");
  const [page, setPage] = useState(1);
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [sttSupported, setSttSupported] = useState<boolean | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [refusal, setRefusal] = useState<AnyRec | null>(null);
  const [talkAgent, setTalkAgent] = useState<AnyRec | null>(null);
  const [dispatchDivision, setDispatchDivision] = useState("RSH");
  const [dispatchTask, setDispatchTask] = useState("");
  const [squadSize, setSquadSize] = useState(5);
  const [lastDispatch, setLastDispatch] = useState<AnyRec | null>(null);
  const [busy, setBusy] = useState(false);

  const recognitionRef = useRef<any>(null);
  const handsFreeRef = useRef(false);
  const pendingRef = useRef<Pending | null>(null);
  const talkAgentRef = useRef<AnyRec | null>(null);
  const voiceURIRef = useRef("");
  handsFreeRef.current = handsFree;
  pendingRef.current = pending;
  talkAgentRef.current = talkAgent;
  voiceURIRef.current = voiceURI;

  const addTurn = useCallback((who: string, text: string, note?: string) => {
    setTurns((t) => [...t.slice(-39), { who, text, note }]);
  }, []);

  /* ---------------------------------------------------------- speech out */
  const speak = useCallback((text: string, profile = SOVEREIGN_VOICE) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.pitch = profile.pitch;
    utter.rate = profile.rate;
    const chosen = window.speechSynthesis.getVoices()
      .find((v) => v.voiceURI === voiceURIRef.current);
    if (chosen) utter.voice = chosen;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => {
      setSpeaking(false);
      if (handsFreeRef.current) startListeningRef.current();
    };
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const interrupt = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    addTurn("System", "Speech interrupted. Sovereign is listening for text or push-to-talk.");
  }, [addTurn]);

  /* ----------------------------------------------------------- commands */
  const applyResult = useCallback((body: AnyRec, agent?: AnyRec | null) => {
    const who = agent && body.intent === "agent_talk" ? agent.name : "Sovereign";
    addTurn(who, body.reply || "(no reply text)",
      body.intent === "agent_talk"
        ? "Role-aware roster reply — labelled, no model call this turn."
        : undefined);
    if (body.data?.briefing) setBriefing(body.data.briefing);
    if (body.intent === "dispatch" && body.action_taken) {
      setLastDispatch(body.data);
      setPending(null);
    }
    if (body.intent === "withdrawal_refused" || body.intent === "hard_bound_refused") {
      setRefusal(body);
      setPending(null); // never a confirm button for these
    } else {
      setRefusal(null);
    }
    const profile = agent && body.intent === "agent_talk"
      ? agent.voice_profile : SOVEREIGN_VOICE;
    speak(body.reply || "", profile);
  }, [addTurn, speak]);

  const sendCommand = useCallback(async (
    text: string, confirm = false, agentId?: string, echoUser = true,
  ) => {
    if (!text.trim()) return;
    if (echoUser) addTurn("James", text);
    setBusy(true);
    const agent = talkAgentRef.current;
    const r = await godPost<AnyRec>("owner-assistant/command", {
      text, confirm, agent_id: agentId ?? agent?.id ?? null,
    });
    setBusy(false);
    if (!r.live || !r.data) {
      const msg = `Backend not reached (${r.status ?? "offline"}${r.error ? `: ${r.error}` : ""}). `
        + "Sovereign's router must be registered in main.py and owner-assistant "
        + "allowlisted in the web proxy — nothing was executed.";
      addTurn("System", msg);
      return;
    }
    if (r.data.needs_confirmation) {
      setPending({ kind: "command", text, readback: r.data.readback || r.data.reply,
                   agentId: agentId ?? agent?.id });
    } else if (confirm) {
      setPending(null);
    }
    applyResult(r.data, agent);
  }, [addTurn, applyResult]);

  const confirmPending = useCallback(async () => {
    const p = pendingRef.current;
    if (!p) return;
    setPending(null);
    if (p.kind === "dispatch") {
      setBusy(true);
      const r = await godPost<AnyRec>("owner-assistant/dispatch",
        { ...p.payload, confirm: true });
      setBusy(false);
      if (!r.live || !r.data) {
        addTurn("System", `Dispatch not reached (${r.status ?? "offline"}). Nothing queued.`);
        return;
      }
      applyResult(r.data, null);
      return;
    }
    await sendCommand(p.text, true, p.agentId, false);
  }, [addTurn, applyResult, sendCommand]);

  const handleUtterance = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const lower = clean.toLowerCase().replace(/[.!]+$/, "");
    // Voice "confirm" counts ONLY after a read-back is on screen.
    if (pendingRef.current && /^(confirm|yes confirm|confirm it|do it)$/.test(lower)) {
      addTurn("James", clean);
      void confirmPending();
      return;
    }
    if (pendingRef.current && /^(cancel|never mind|stop that)$/.test(lower)) {
      addTurn("James", clean);
      setPending(null);
      addTurn("Sovereign", "Cancelled, James. Nothing was executed.");
      speak("Cancelled, James. Nothing was executed.");
      return;
    }
    void sendCommand(clean);
  }, [addTurn, confirmPending, sendCommand, speak]);

  /* ----------------------------------------------------------- speech in */
  const startListening = useCallback(() => {
    if (typeof window === "undefined") return;
    const Ctor = (window as any).SpeechRecognition
      || (window as any).webkitSpeechRecognition;
    if (!Ctor) { setSttSupported(false); return; }
    try { recognitionRef.current?.stop(); } catch { /* already stopped */ }
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (event: any) => {
      let interimText = "";
      let finalText = "";
      for (const result of Array.from(event.results) as any[]) {
        if (result.isFinal) finalText += result[0].transcript;
        else interimText += result[0].transcript;
      }
      setInterim(interimText);
      if (finalText.trim()) {
        setInterim("");
        handleUtterance(finalText);
      }
    };
    rec.onerror = (event: any) => {
      setListening(false);
      if (event?.error && event.error !== "aborted" && event.error !== "no-speech") {
        addTurn("System", `Microphone recognition error: ${event.error}. Text input still works.`);
      }
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }, [addTurn, handleUtterance]);
  const startListeningRef = useRef(startListening);
  startListeningRef.current = startListening;

  const stopListening = useCallback(() => {
    try { recognitionRef.current?.stop(); } catch { /* noop */ }
    setListening(false);
    setInterim("");
  }, []);

  /* -------------------------------------------------------------- loading */
  const loadBriefing = useCallback(async () => {
    const r = await godGet<AnyRec>("owner-assistant/briefing");
    if (r.live && r.data) { setBriefing(r.data); setBriefingError(null); }
    else setBriefingError(
      `Briefing backend not reached (${r.status ?? "offline"}${r.error ? `: ${r.error}` : ""}). `
      + "Parent wiring: register the router in main.py + allowlist owner-assistant in the web proxy.");
  }, []);

  useEffect(() => {
    void loadBriefing();
    void (async () => {
      const r = await godGet<AnyRec>("owner-assistant/divisions");
      if (r.live && r.data) setDivisions(list(r.data.divisions));
    })();
    if (typeof window !== "undefined") {
      setSttSupported(!!((window as any).SpeechRecognition
        || (window as any).webkitSpeechRecognition));
      if ("speechSynthesis" in window) {
        const load = () => setVoices(window.speechSynthesis.getVoices());
        load();
        window.speechSynthesis.onvoiceschanged = load;
      }
    }
  }, [loadBriefing]);

  useEffect(() => {
    const t = setTimeout(() => {
      void (async () => {
        const params = new URLSearchParams({
          page: String(page), page_size: "24",
          ...(query.trim() ? { q: query.trim() } : {}),
          ...(division ? { division } : {}),
        });
        const r = await godGet<AnyRec>(`owner-assistant/roster?${params}`);
        if (r.live && r.data) { setRoster(r.data); setRosterError(null); }
        else setRosterError(`Roster backend not reached (${r.status ?? "offline"}).`);
      })();
    }, 250);
    return () => clearTimeout(t);
  }, [query, division, page]);

  /* -------------------------------------------------------------- dispatch */
  const reviewDispatch = async () => {
    if (!dispatchTask.trim()) return;
    const payload = { division: dispatchDivision, task: dispatchTask.trim(),
                      squad_size: Math.min(25, Math.max(1, squadSize)) };
    setBusy(true);
    const r = await godPost<AnyRec>("owner-assistant/dispatch",
      { ...payload, confirm: false });
    setBusy(false);
    if (!r.live || !r.data) {
      addTurn("System", `Dispatch review not reached (${r.status ?? "offline"}). Nothing queued.`);
      return;
    }
    setPending({ kind: "dispatch", payload, readback: r.data.readback || r.data.reply });
    addTurn("Sovereign", r.data.reply);
    speak(r.data.reply);
  };

  const startTalk = (agent: AnyRec) => {
    setTalkAgent(agent);
    const greeting = `${agent.name} here — ${agent.role} in ${agent.division}, `
      + `stationed at ${agent.world}. Ask me about my work, or tell Sovereign `
      + `to dispatch ${agent.division} and I will join the squad queue.`;
    addTurn(agent.name, greeting,
      "Voice profile: pitch " + agent.voice_profile?.pitch
      + ", rate " + agent.voice_profile?.rate + ", " + agent.voice_profile?.tone);
    speak(greeting, agent.voice_profile);
    if (typeof window !== "undefined") {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    }
  };

  const approvals = briefing?.approvals_waiting;
  const money = briefing?.money;
  const systems = briefing?.systems;
  const harvest = briefing?.harvest;
  const blockers = briefing?.blockers;

  return (
    <div className="space-y-6">
      <style>{`
        .sovereign-orb { transform-origin: 160px 66px; }
        .sovereign-orb-live { animation: sov-pulse 1.6s ease-in-out infinite; }
        @keyframes sov-pulse { 0%,100% { opacity: .75; } 50% { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .sovereign-orb-live { animation: none; }
        }
      `}</style>

      {/* ------------------------------------------------ identity + voice */}
      <Card title="Sovereign Steward — call him Sovereign"
        sub="Your owner-only personal assistant. Your avatar assistant serves the public; Sovereign serves you alone. You get ALL planets — unlimited, no meter/lock, 0 credits.">
        <div className="flex flex-col gap-5 sm:flex-row">
          <SovereignMedallion speaking={speaking} />
          <div className="min-w-0 flex-1 space-y-3 text-sm text-slate-300">
            <p>
              A realistic cinematic adult man in his forties, tall and calm, dark
              hair silvered at the temples, short trimmed beard, midnight-and-gold
              steward&apos;s coat over a starfield waistcoat, gold astrolabe
              medallion, slender gold staff with a turning armillary sphere —
              planets orbiting behind him on the Galaxy command deck. Signature
              effect: <strong className="text-amber-200">gold/cosmic</strong> —
              constellation lines trace from his medallion when he dispatches a
              squad; the halo ring brightens while he speaks.
            </p>
            <p className="rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-amber-100">
              Honest concurrency: <strong>5,000 agents on roster</strong>, standby
              by default. Active work is pooled within free provider limits and
              squads wake on dispatch — this is not 5,000 simultaneous model calls,
              and standby agents cost nothing.
            </p>
            {talkAgent && (
              <p className="rounded-xl border border-sky-300/30 bg-sky-300/10 p-3 text-sky-100">
                Talking to <strong>{talkAgent.name}</strong> ({talkAgent.id} ·{" "}
                {talkAgent.division} · {talkAgent.role}). Replies use their voice
                profile; consequential commands still go through Sovereign&apos;s
                read-back safeguards.{" "}
                <button type="button" className="underline" onClick={() => setTalkAgent(null)}>
                  Back to Sovereign
                </button>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={sttSupported === false}
                onClick={() => (listening ? stopListening() : startListening())}
                className="rounded-full bg-amber-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-40">
                {listening ? "Stop listening" : "Push to talk"}
              </button>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={handsFree}
                  onChange={(e) => {
                    setHandsFree(e.target.checked);
                    if (!e.target.checked) stopListening();
                  }} />
                Hands-free (auto-listen after reply)
              </label>
              <button type="button" onClick={interrupt}
                className="rounded-full border border-slate-500 px-4 py-2">
                Interrupt speech
              </button>
              <span aria-live="polite" className="text-slate-400">
                {listening ? "Listening…" : speaking ? "Speaking…" : "Standby"}
              </span>
            </div>
            {sttSupported === false && (
              <p className="text-amber-200">
                Voice input is not supported in this browser (no
                SpeechRecognition). Text commands below work fully; spoken
                replies still play where speechSynthesis exists.
              </p>
            )}
            <label className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400">
                Sovereign voice (pitch {SOVEREIGN_VOICE.pitch}, rate {SOVEREIGN_VOICE.rate}):
              </span>
              <select value={voiceURI} onChange={(e) => setVoiceURI(e.target.value)}
                className="max-w-full rounded-lg bg-slate-900 px-2 py-1 text-slate-100">
                <option value="">Browser default voice</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" disabled={busy}
                  onClick={() => void sendCommand(ex)}
                  className="rounded-full border border-slate-600 px-3 py-1.5 text-left hover:border-amber-300">
                  {ex}
                </button>
              ))}
            </div>
            <form className="flex gap-2" onSubmit={(e) => {
              e.preventDefault();
              const text = input;
              setInput("");
              handleUtterance(text);
            }}>
              <input value={input} onChange={(e) => setInput(e.target.value)}
                placeholder={talkAgent
                  ? `Talk to ${talkAgent.name}… (or type “confirm” after a read-back)`
                  : "Type a command for Sovereign…"}
                className="min-w-0 flex-1 rounded-xl bg-slate-900 px-3 py-2 text-slate-100"
                aria-label="Command for Sovereign" />
              <button type="submit" disabled={busy || !input.trim()}
                className="rounded-xl bg-amber-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-40">
                Send
              </button>
            </form>
            {interim && <p className="text-slate-400">Hearing: “{interim}”</p>}
          </div>
        </div>

        {/* confirmation read-back — the only path to execution */}
        {pending && (
          <div role="alertdialog" aria-label="Confirm command"
            className="mt-5 rounded-2xl border-2 border-amber-300 bg-amber-300/10 p-4">
            <p className="font-semibold text-amber-100">Read-back — confirm before anything runs</p>
            <p className="mt-1 text-sm text-slate-100">{pending.readback}</p>
            <p className="mt-1 text-xs text-slate-400">
              Tap Confirm, or say “confirm” now that the read-back is shown.
              Withdrawals are never confirmed here — they need approval + your
              owner passkey in the Withdrawals panel.
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => void confirmPending()}
                className="rounded-full bg-amber-400 px-5 py-2 font-bold text-slate-950">
                Confirm
              </button>
              <button type="button" onClick={() => {
                setPending(null);
                addTurn("Sovereign", "Cancelled, James. Nothing was executed.");
              }} className="rounded-full border border-slate-500 px-5 py-2">
                Cancel
              </button>
            </div>
          </div>
        )}
        {refusal && (
          <div role="alert" className="mt-5 rounded-2xl border-2 border-red-400/60 bg-red-400/10 p-4">
            <p className="font-semibold text-red-100">Refused by safeguard — nothing executed</p>
            <p className="mt-1 text-sm text-slate-100">{refusal.readback || refusal.reply}</p>
            {refusal.data?.panel && (
              <Link href={refusal.data.panel} className="mt-2 inline-block underline text-amber-200">
                Open the explicit panel ({refusal.data.panel})
              </Link>
            )}
          </div>
        )}

        {/* live transcript */}
        <div aria-live="polite" className="mt-5 max-h-72 space-y-2 overflow-y-auto rounded-2xl bg-slate-950/60 p-4">
          {turns.length === 0 && (
            <p className="text-sm text-slate-400">
              Transcript appears here. Try “What needs done?” by voice or text.
            </p>
          )}
          {turns.map((t, i) => (
            <p key={i} className="text-sm">
              <strong className={t.who === "James" ? "text-sky-200" : "text-amber-200"}>
                {t.who}:
              </strong>{" "}
              <span className="text-slate-100">{t.text}</span>
              {t.note && <span className="block text-xs text-slate-500">{t.note}</span>}
            </p>
          ))}
        </div>
      </Card>

      {/* ------------------------------------------------------- briefing */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-white">Briefing</h2>
        <button type="button" onClick={() => void loadBriefing()}
          className="rounded-full border border-slate-600 px-4 py-1.5 text-sm">
          Refresh briefing
        </button>
      </div>
      {briefingError && <p className="text-sm text-amber-200">{briefingError}</p>}
      {briefing && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Card title="Needs done">
            {list(briefing.needs_done).length === 0
              ? <p className="text-sm text-slate-300">Nothing needs you right now.</p>
              : <ul className="list-disc space-y-1 pl-5 text-sm text-slate-200">
                  {list(briefing.needs_done).map((s, i) => <li key={i}>{s}</li>)}
                </ul>}
          </Card>
          <Card title="Doesn't need you">
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-200">
              {list(briefing.doesnt_need).map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </Card>
          <Card title="Approvals waiting">
            {isUnavailable(approvals)
              ? <p className="text-sm text-amber-200">Unavailable: {approvals.error}</p>
              : <>
                  <p className="text-sm text-slate-200">
                    {approvals?.pending_count ?? "—"} pending ·{" "}
                    {approvals?.hard_bound_count ?? "—"} hard-bound ·{" "}
                    {approvals?.low_risk_count ?? "—"} provably low-risk
                  </p>
                  <ul className="mt-2 space-y-1 text-xs text-slate-400">
                    {list(approvals?.top).map((a: AnyRec) => (
                      <li key={a.id}>{a.title} ({a.kind}, {a.risk_tier}
                        {a.hard_bound ? ", hard-bound" : ""})</li>
                    ))}
                  </ul>
                  <Link href="/owner/approvals" className="mt-2 inline-block text-sm underline text-amber-200">
                    Approval buttons
                  </Link>
                </>}
          </Card>
          <Card title="Money snapshot (read-only)">
            {isUnavailable(money)
              ? <p className="text-sm text-amber-200">Unavailable: {money.error}</p>
              : <dl className="space-y-1 text-sm text-slate-200">
                  <div>Gross settled: {money?.gross_settled ?? "—"}</div>
                  <div>Pending: {money?.pending_revenue ?? "—"}</div>
                  <div>MRR: {money?.mrr ?? "—"} · Net: {money?.net ?? "—"}</div>
                  <div>Available to withdraw: {money?.available_to_withdraw ?? "—"}</div>
                  <div className="text-xs text-slate-400">
                    {money?.label}. Sovereign never moves money — withdrawals
                    need explicit approval + owner passkey.
                  </div>
                </dl>}
          </Card>
          <Card title="Systems & harvest to 50,000">
            {isUnavailable(systems)
              ? <p className="text-sm text-amber-200">Systems unavailable: {systems.error}</p>
              : <dl className="space-y-1 text-sm text-slate-200">
                  <div>Directory: {systems?.directory_total?.toLocaleString?.() ?? "—"}
                    {" "}+ in-app {systems?.in_app_tools ?? "—"} ={" "}
                    <strong>{systems?.grand_total?.toLocaleString?.() ?? "—"}</strong></div>
                  <div>Planet types: {systems?.grand_by_planet_type?.ai_app?.toLocaleString?.() ?? "—"} AI apps · {systems?.grand_by_planet_type?.ai_tool?.toLocaleString?.() ?? "—"} AI tools · {systems?.grand_by_planet_type?.tool ?? "—"} tools</div>
                  <div>Cast coverage: {systems?.cast_coverage?.planets_with_cast?.toLocaleString?.() ?? "—"}/{systems?.cast_coverage?.planets?.toLocaleString?.() ?? "—"} directory planets · {systems?.cast_coverage?.total_characters?.toLocaleString?.() ?? "—"} characters · missing {systems?.cast_coverage?.missing_cast ?? "—"} · {systems?.cast_coverage?.style_families ?? "—"} style families. Planets first, then cast. You get ALL planets.</div>
                  <div>Skills taxonomy: {systems?.skills_taxonomy_count ?? "—"} ·
                    Roster: {systems?.roster_agents?.toLocaleString?.() ?? "—"} agents
                    in {systems?.divisions ?? "—"} divisions</div>
                </dl>}
            {isUnavailable(harvest)
              ? <p className="mt-2 text-sm text-amber-200">Harvest unavailable: {harvest.error}</p>
              : <div className="mt-3">
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-amber-400"
                      style={{ width: `${Math.min(100, harvest?.percent ?? 0)}%` }} />
                  </div>
                  <p className="mt-1 text-sm text-slate-200">
                    {harvest?.grand_total?.toLocaleString?.()} / 50,000
                    ({harvest?.percent}%) — {harvest?.remaining?.toLocaleString?.()} to go
                  </p>
                </div>}
          </Card>
          <Card title="Blockers & recommendations">
            {isUnavailable(blockers)
              ? <p className="text-sm text-amber-200">Unavailable: {blockers.error}</p>
              : <div className="space-y-2 text-sm text-slate-200">
                  <p>{isUnavailable(blockers?.keys)
                    ? `Keys unavailable: ${blockers.keys.error}`
                    : blockers?.keys?.label}</p>
                  <p className="text-xs text-slate-400">{blockers?.stripe_connect?.label}</p>
                </div>}
            <ul className="mt-3 space-y-1 text-sm text-slate-200">
              {list(briefing.recommendations).map((r: AnyRec, i: number) => (
                <li key={i}>{r.text} <span className="text-xs text-slate-400">
                  (risk: {r.risk} · cost: {r.cost})</span></li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {/* ------------------------------------------------------- dispatch */}
      <Card title="Dispatch a squad"
        sub="Creates a queued owner task record + audit log. Review shows the read-back first; Confirm queues it. Squads up to 25, pooled within free limits.">
        <div className="flex flex-col gap-3 sm:flex-row">
          <select value={dispatchDivision}
            onChange={(e) => setDispatchDivision(e.target.value)}
            className="rounded-xl bg-slate-900 px-3 py-2 text-slate-100"
            aria-label="Division">
            {(divisions.length ? divisions : [{ code: "RSH", name: "Research & Harvest-to-50k", count: 600 }])
              .map((d: AnyRec) => (
                <option key={d.code} value={d.code}>
                  {d.name} ({d.count})
                </option>
              ))}
          </select>
          <input value={dispatchTask} onChange={(e) => setDispatchTask(e.target.value)}
            placeholder="Task — e.g. Keep harvesting verified free tools toward 50,000"
            className="min-w-0 flex-1 rounded-xl bg-slate-900 px-3 py-2 text-slate-100"
            aria-label="Dispatch task" />
          <label className="flex items-center gap-2 text-sm text-slate-300">
            Squad
            <input type="number" min={1} max={25} value={squadSize}
              onChange={(e) => setSquadSize(Number(e.target.value) || 1)}
              className="w-20 rounded-xl bg-slate-900 px-2 py-2 text-slate-100"
              aria-label="Squad size (max 25)" />
          </label>
          <button type="button" disabled={busy || !dispatchTask.trim()}
            onClick={() => void reviewDispatch()}
            className="rounded-xl bg-amber-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-40">
            Review dispatch
          </button>
        </div>
        {lastDispatch && (
          <div className="mt-4 rounded-2xl bg-slate-950/60 p-4 text-sm text-slate-200">
            <p>
              <strong className="text-amber-200">Last dispatch:</strong>{" "}
              {lastDispatch.task} — {lastDispatch.division}, status{" "}
              {lastDispatch.task_status}, task {lastDispatch.task_id}
            </p>
            <p className="mt-1 text-xs text-slate-400">{lastDispatch.note}</p>
            <p className="mt-2">
              Squad: {list(lastDispatch.squad).map((a: AnyRec) => `${a.name} (${a.id})`).join(", ")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {["Pause", "Cancel", "Reprioritize"].map((verb) => (
                <button key={verb} type="button" disabled={busy}
                  onClick={() => void sendCommand(
                    `${verb} task ${lastDispatch.task_id}`)}
                  className="rounded-full border border-slate-600 px-3 py-1.5">
                  {verb} task (read-back first)
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* --------------------------------------------------------- roster */}
      <Card title="5,000-agent roster"
        sub="17 divisions summing to exactly 5,000. First 20 are your existing workforce, preserved as commanders. Everyone else is a deterministic roster agent on standby until dispatched.">
        <div className="flex flex-wrap gap-2">
          {divisions.map((d: AnyRec) => (
            <button key={d.code} type="button"
              onClick={() => { setDivision(division === d.code ? "" : d.code); setPage(1); }}
              className={`rounded-full border px-3 py-1.5 text-xs ${division === d.code
                ? "border-amber-300 bg-amber-300/15 text-amber-100"
                : "border-slate-600 text-slate-300"}`}>
              {d.name}: {d.count}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Division total: {divisions.reduce((s, d) => s + (d.count || 0), 0).toLocaleString()}
          {" "}agents{division ? ` · filtering ${division}` : ""}
        </p>
        <input value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          placeholder="Search name, ID, role, division, or skill…"
          className="mt-3 w-full rounded-xl bg-slate-900 px-3 py-2 text-slate-100"
          aria-label="Search roster" />
        {rosterError && <p className="mt-2 text-sm text-amber-200">{rosterError}</p>}
        {roster && (
          <>
            <p className="mt-3 text-sm text-slate-300">
              {roster.total.toLocaleString()} matching · page {roster.page} of {roster.pages}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {list(roster.agents).map((a: AnyRec) => (
                <article key={a.id} className="rounded-2xl border border-slate-700/70 bg-slate-950/50 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-white">{a.name}</h3>
                    <span className="text-xs text-slate-400">{a.id}</span>
                  </div>
                  {a.commander && (
                    <p className="mt-1 inline-block rounded-full bg-amber-300/15 px-2 py-0.5 text-xs text-amber-200">
                      Commander · leads {a.leads_division}
                    </p>
                  )}
                  <p className="mt-1 text-sm text-slate-300">{a.role}</p>
                  <p className="text-xs text-slate-400">
                    {a.division} · {a.world} · {a.signature_effect} effect ·{" "}
                    {a.trust_level} · {a.status}
                  </p>
                  <p className="text-xs text-slate-400">
                    Voice: {a.voice_profile?.tone} (pitch {a.voice_profile?.pitch},
                    rate {a.voice_profile?.rate})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {list(a.skills).map((s: string) => (
                      <span key={s} className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                        {s}
                      </span>
                    ))}
                  </div>
                  <button type="button" onClick={() => startTalk(a)}
                    className="mt-3 rounded-full border border-amber-300/60 px-3 py-1.5 text-sm text-amber-100">
                    Talk to agent
                  </button>
                </article>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <button type="button" disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-full border border-slate-600 px-4 py-1.5 disabled:opacity-40">
                Previous
              </button>
              <span className="text-sm text-slate-400">Page {page} of {roster.pages}</span>
              <button type="button" disabled={page >= roster.pages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-full border border-slate-600 px-4 py-1.5 disabled:opacity-40">
                Next
              </button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
