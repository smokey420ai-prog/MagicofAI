"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { godPost } from "@/lib/god";
import WizardAvatar from "@/components/WizardAvatar";

interface TalkReply { heard: string | null; reply: string | null; audio_b64: string | null; detail?: string; tts_detail?: string }
type Phase = "idle" | "listening" | "thinking" | "speaking" | "error";

/** Talk-to-talk (speech-to-speech) on EVERYTHING — layout-level.
 * Tap mic -> speak -> AssemblyAI cloud STT (browser speech recognition
 * fallback) -> Gody/companion reply -> ElevenLabs voice (browser TTS
 * fallback) -> optional hands-free loop. Mic permission + errors honest. */
export default function TalkToTalk() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [loop, setLoop] = useState(false);
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [agent, setAgent] = useState<{ name: string; companionId?: string }>({ name: "Gody" });
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const loopRef = useRef(loop); loopRef.current = loop;
  const phaseRef = useRef(phase); phaseRef.current = phase;

  useEffect(() => {
    const onTalk = (e: Event) => {
      const d = (e as CustomEvent).detail ?? {};
      setAgent({ name: d.agentName || "Gody", companionId: d.companionId });
      setOpen(true);
    };
    addEventListener("magic:talk", onTalk);
    return () => removeEventListener("magic:talk", onTalk);
  }, []);

  const speakBrowser = useCallback((text: string, done: () => void) => {
    if (!("speechSynthesis" in window)) { done(); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.02; u.onend = done; u.onerror = done;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }, []);

  const sendTurn = useCallback(async (body: Record<string, unknown>) => {
    setPhase("thinking"); setError("");
    const r = await godPost<TalkReply>("voice/talk", {
      ...body, context: pathname || "app", agent_name: agent.name,
      companion_id: agent.companionId ?? null, speak: true,
    }, true);
    if (!r.live || !r.data) {
      setPhase("error");
      setError(r.error || "Voice service unreachable — check your connection and try again.");
      return;
    }
    if (r.data.heard) setHeard(r.data.heard);
    if (!r.data.reply) {
      setPhase("error");
      setError(r.data.detail || "I couldn't hear that — try again closer to the mic.");
      return;
    }
    setReply(r.data.reply); setPhase("speaking");
    const after = () => { setPhase("idle"); if (loopRef.current) void startListening(); };
    if (r.data.audio_b64) {
      const audio = new Audio(`data:audio/mpeg;base64,${r.data.audio_b64}`);
      audio.onended = after; audio.onerror = () => speakBrowser(r.data!.reply!, after);
      void audio.play().catch(() => speakBrowser(r.data!.reply!, after));
    } else speakBrowser(r.data.reply, after);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent, pathname, speakBrowser]);

  const browserListen = useCallback((): boolean => {
    const w = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) return false;
    const rec = new Rec(); rec.lang = "en-US"; rec.interimResults = false;
    rec.onresult = (e: any) => { const text = e.results?.[0]?.[0]?.transcript ?? "";
      if (text) { setHeard(text); void sendTurn({ text }); }
      else { setPhase("error"); setError("I didn't catch that — tap the mic and try again."); } };
    rec.onerror = (e: any) => { setPhase("error");
      setError(e?.error === "not-allowed" ? "Microphone permission denied — allow mic access in your browser, or type below."
        : "Speech recognition failed — try again or type below."); };
    rec.onend = () => { if (phaseRef.current === "listening") setPhase("idle"); };
    recRef.current = rec as unknown as MediaRecorder;
    setPhase("listening"); rec.start();
    return true;
  }, [sendTurn]);

  const startListening = useCallback(async () => {
    setError(""); setReply("");
    // Prefer cloud AssemblyAI via MediaRecorder; browser SR fallback.
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        if (!browserListen()) { setPhase("error"); setError("This browser has no mic recording — type below instead."); }
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream; chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      recRef.current = rec;
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        if (blob.size < 800) { // too short — try browser recognition once
          if (!browserListen()) { setPhase("error"); setError("That was too short — hold a beat longer and try again."); }
          return;
        }
        const buf = await blob.arrayBuffer();
        let bin = ""; const bytes = new Uint8Array(buf);
        for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 8192)));
        void sendTurn({ audio_b64: btoa(bin), filename: "audio.webm" });
      };
      setPhase("listening"); rec.start();
      // Auto-stop after 12s so the loop keeps flowing.
      setTimeout(() => { if (rec.state === "recording") rec.stop(); }, 12000);
    } catch {
      if (!browserListen()) {
        setPhase("error");
        setError("Microphone permission denied — allow mic access in your browser settings, or type below.");
      }
    }
  }, [browserListen, sendTurn]);

  const stopListening = () => {
    const rec = recRef.current as unknown as { state?: string; stop?: () => void } | null;
    if (rec?.stop) rec.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
  };
  const stopAll = () => { setLoop(false); stopListening();
    if ("speechSynthesis" in window) speechSynthesis.cancel(); setPhase("idle"); };

  const displayName = agent.name === "Gody" ? "your avatar" : agent.name;
  if (!open) return (
    <button onClick={() => setOpen(true)} aria-label="Talk to your avatar — voice chat"
      className="fixed bottom-24 right-4 z-50 flex min-h-[56px] items-center gap-2 rounded-full bg-violet-600 py-2 pl-2 pr-4 font-semibold text-white shadow-glow lg:bottom-6">
      <WizardAvatar size="sm" label="your AI assistant avatar" /> Talk to your avatar
    </button>
  );
  return (
    <div className="fixed bottom-24 right-4 z-50 w-[min(92vw,380px)] rounded-2xl border border-white/15 bg-[#120826]/95 p-4 shadow-glow backdrop-blur lg:bottom-6" role="dialog" aria-label={`Talk to ${displayName}`}>
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 font-bold text-white">
          {agent.name === "Gody"
            ? <WizardAvatar size="sm" label="your AI assistant avatar" />
            : <span aria-hidden="true">🎙️</span>}
          Talk to {displayName}{agent.name === "Gody" ? " · your AI assistant avatar" : ""}
        </p>
        <button className="btn-ghost btn-sm min-h-[40px]" onClick={() => { stopAll(); setOpen(false); }} aria-label="Close voice chat">✕</button>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        {phase === "listening" ? "Listening… tap Stop when done (auto-stops in 12s)."
          : phase === "thinking" ? `${displayName} is thinking…`
          : phase === "speaking" ? `${displayName} is speaking…`
          : "Tap the mic and talk — replies come back in voice, everywhere in the app."}
      </p>
      {heard && <p className="mt-2 rounded-lg bg-white/5 p-2 text-sm text-slate-200">You: {heard}</p>}
      {reply && <p className="mt-2 rounded-lg bg-violet-500/15 p-2 text-sm text-white">{displayName}: {reply}</p>}
      {error && <p className="mt-2 rounded-lg bg-red-500/15 p-2 text-sm text-red-200">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {phase === "listening"
          ? <button className="btn-primary min-h-[48px]" onClick={stopListening}>⏹ Stop &amp; send</button>
          : <button className="btn-primary min-h-[48px]" disabled={phase === "thinking" || phase === "speaking"}
              onClick={() => void startListening()}>🎙️ {phase === "idle" || phase === "error" ? "Tap & talk" : "…"}</button>}
        <label className="flex min-h-[48px] items-center gap-2 text-sm text-slate-200">
          <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
          Hands-free loop
        </label>
        {(phase === "speaking" || loop) && <button className="btn-ghost min-h-[48px]" onClick={stopAll}>Stop</button>}
      </div>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault();
        if (typed.trim()) { setHeard(typed.trim()); void sendTurn({ text: typed.trim() }); setTyped(""); } }}>
        <input className="input min-h-[48px] flex-1" value={typed} onChange={(e) => setTyped(e.target.value)}
          placeholder="…or type, reply is spoken" aria-label="Type instead of speaking" />
        <button className="btn-ghost min-h-[48px]" type="submit">Send</button>
      </form>
      <p className="mt-2 text-[11px] text-slate-500">Cloud voice hearing + speaking when connected, browser voice fallback. 1 credit per reply; owner unlimited.</p>
    </div>
  );
}
