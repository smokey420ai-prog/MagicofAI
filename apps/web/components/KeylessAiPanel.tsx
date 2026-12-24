"use client";
/* KeylessAiPanel (v35, Dec 24, 2026): keyless AI on EVERY planet.
 * Browser-CPU deterministic summarize/keywords/mood/readability —
 * no key, no signup, no upload, works offline. Run = 1 credit on
 * success via server receipt (owner James 0, shown first, failed/
 * insufficient uncharged + current-world store opens via watcher).
 * Read-aloud is accessibility: free, on-device speech synthesis.
 * Labelled deterministic/extractive — never a frontier LLM claim. */
import { useMemo, useState } from "react";
import Card from "@/components/Card";
import { planetAiRun, speakOnDevice, speechCapabilities, stopSpeaking } from "@/lib/keylessAi";
import { chargeLocalTool, localChargeNote } from "@/lib/localToolCharge";

export default function KeylessAiPanel({ planetName, text }: {
  planetName: string;
  text: string;
}) {
  const [result, setResult] = useState<ReturnType<typeof planetAiRun> | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const speech = useMemo(() => speechCapabilities(), []);

  async function run() {
    if (busy) return;
    setBusy(true); setNote("");
    try {
      const computed = planetAiRun(text); // validate/compute first
      if (!computed.summary) { setNote("Nothing to summarize yet — nothing charged."); return; }
      const charge = await chargeLocalTool("keyless-planet-ai");
      if (!charge.ok) { setNote(charge.error); return; }
      setResult(computed);
      setNote(localChargeNote(charge.creditsCharged));
    } finally { setBusy(false); }
  }

  function readAloud() {
    if (speaking) { stopSpeaking(); setSpeaking(false); return; }
    const ok = speakOnDevice(result?.summary ?? text);
    setSpeaking(ok);
    if (!ok) setNote(speech.note);
  }

  return (
    <Card title="🔑🚫 Keyless AI on this planet"
      sub={`Free AI systems with no keys to put in — on-device CPU brain for ${planetName}, plus keyless hosted fallbacks behind the scenes. Other AI besides Google first; Gemini is labelled last fallback only.`}>
      <p className="text-sm text-slate-300">
        Summarize this world, pull its keywords and mood — computed on your
        device, nothing uploaded, works offline. Deterministic/extractive
        Magic code, honestly labelled (not a frontier LLM).
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={run} disabled={busy}
          className="min-h-[44px] rounded-full bg-fuchsia-600 px-4 py-2 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:opacity-60">
          {busy ? "Thinking on-device…" : "✨ Keyless AI summary · 1 credit (owner free)"}
        </button>
        <button type="button" onClick={readAloud}
          aria-pressed={speaking}
          className="min-h-[44px] rounded-full bg-slate-700/70 px-4 py-2 text-sm font-semibold text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
          {speaking ? "⏹️ Stop reading" : "🔊 Read aloud · free accessibility"}
        </button>
      </div>
      {result ? (
        <div className="mt-3 space-y-2 text-sm text-slate-200" role="status" aria-live="polite">
          <p>{result.summary}</p>
          <p className="text-slate-300">
            <b className="text-white">Mood:</b> {result.mood} ·{" "}
            <b className="text-white">Reading:</b> {result.readability.label} ·{" "}
            <b className="text-white">Language:</b> {result.language}
          </p>
          <p className="flex flex-wrap gap-1.5" aria-label="Planet keywords">
            {result.keywords.map((k) => (
              <span key={k} className="rounded-full border border-cyan-400/40 bg-cyan-500/10 px-2.5 py-0.5 text-xs font-semibold text-cyan-100">{k}</span>
            ))}
          </p>
          <p className="text-xs text-slate-400">{result.label}</p>
        </div>
      ) : null}
      {note ? <p className="mt-2 text-sm text-amber-200" role="status">{note}</p> : null}
      <p className="mt-2 text-xs text-slate-400">{speech.note}</p>
    </Card>
  );
}
