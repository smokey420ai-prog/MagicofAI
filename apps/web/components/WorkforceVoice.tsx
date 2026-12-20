"use client";

/**
 * Workforce voice channel (owner-only) — speech-to-speech with any
 * agent on the team. Mic -> browser speech recognition (transcript
 * shown) or recorded audio -> POST v1/owner/workforce/{role_key}/talk
 * -> ElevenLabs audio back, browser TTS fallback. Until the talk
 * endpoint lands, text turns fall back to the existing
 * speech-to-speech endpoint and say so. Hands-free loop optional.
 *
 * Voice commands: "approve …" / "reject …" never execute on voice
 * alone — the matched approval item is shown with a big Confirm /
 * Cancel first. Mic-permission and recognition errors are honest.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Card from "@/components/Card";
import { godPost } from "@/lib/god";
import { speechToSpeech } from "@/lib/v11";

export interface VoiceAgent {
  name: string;
  role_key: string;
  speaker?: string;
}

export interface VoiceApprovalItem {
  id: string;
  kind?: string;
  title: string;
}

interface TalkReply {
  heard?: string | null;
  reply?: string | null;
  text?: string | null;
  message?: string | null;
  audio_b64?: string | null;
  audio_format?: string | null;
  detail?: string | null;
  browser_speech?: { voice_name: string; rate: number; pitch: number } | null;
}

type Phase = "idle" | "listening" | "thinking" | "speaking" | "error";

interface Line {
  who: "you" | "agent" | "system";
  text: string;
}

function matchApproval(
  text: string,
  items: VoiceApprovalItem[]
): { item: VoiceApprovalItem; decision: "approved" | "rejected" } | null {
  const t = text.toLowerCase();
  const decision = /\b(reject|discard|decline|don't|do not|no thanks)\b/.test(t)
    ? "rejected"
    : /\b(approve|build it|go ahead|yes|run it|do it)\b/.test(t)
      ? "approved"
      : null;
  if (!decision || items.length === 0) return null;
  if (/\b(first|top|next)\b/.test(t)) return { item: items[0], decision };
  let best: VoiceApprovalItem | null = null;
  let bestScore = 0;
  for (const item of items) {
    let score = 0;
    if (t.includes("idea") && item.kind === "idea") score += 2;
    if (/bug|fix|error/.test(t) && /bug|fix|error/.test(item.kind ?? "")) score += 2;
    for (const word of item.title.toLowerCase().split(/[^a-z0-9]+/)) {
      if (word.length > 3 && t.includes(word)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  // A bare "approve" with exactly one item waiting is unambiguous.
  if (!best && items.length === 1) best = items[0];
  return best ? { item: best, decision } : null;
}

export default function WorkforceVoice({
  agents,
  agent,
  onAgentChange,
  startSignal,
  pendingItems,
  onVoiceDecide,
}: {
  agents: VoiceAgent[];
  agent: VoiceAgent | null;
  onAgentChange: (a: VoiceAgent) => void;
  /** Increment to auto-start listening (per-agent Talk buttons). */
  startSignal: number;
  pendingItems: VoiceApprovalItem[];
  onVoiceDecide: (
    item: VoiceApprovalItem,
    decision: "approved" | "rejected"
  ) => Promise<boolean>;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [loop, setLoop] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [command, setCommand] = useState<{
    item: VoiceApprovalItem;
    decision: "approved" | "rejected";
  } | null>(null);
  const [commandBusy, setCommandBusy] = useState(false);
  const recRef = useRef<{ stop?: () => void; state?: string } | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopRef = useRef(loop);
  loopRef.current = loop;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const agentRef = useRef(agent);
  agentRef.current = agent;
  const pendingRef = useRef(pendingItems);
  pendingRef.current = pendingItems;

  const push = useCallback((who: Line["who"], text: string) => {
    if (text.trim()) setLines((prev) => [...prev.slice(-11), { who, text: text.trim() }]);
  }, []);

  const speak = useCallback(
    (reply: TalkReply, text: string) => {
      setPhase("speaking");
      const after = () => {
        setPhase("idle");
        if (loopRef.current) void startListeningRef.current();
      };
      const browserTts = () => {
        if (!("speechSynthesis" in window)) {
          after();
          return;
        }
        const u = new SpeechSynthesisUtterance(text);
        const bs = reply.browser_speech;
        if (bs) {
          const voices = window.speechSynthesis.getVoices();
          const match =
            voices.find((v) => v.name === bs.voice_name) ||
            voices.find((v) => bs.voice_name.includes(v.name.split(" ")[0]));
          if (match) u.voice = match;
          u.rate = bs.rate;
          u.pitch = bs.pitch;
        }
        u.onend = after;
        u.onerror = after;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      };
      if (reply.audio_b64) {
        const audio = new Audio(
          `data:audio/${reply.audio_format || "mpeg"};base64,${reply.audio_b64}`
        );
        audio.onended = after;
        audio.onerror = browserTts;
        void audio.play().catch(browserTts);
      } else {
        browserTts();
      }
    },
    []
  );

  const handleHeard = useCallback(
    (heard: string) => {
      const matched = matchApproval(heard, pendingRef.current);
      if (matched) {
        setCommand(matched);
        push(
          "system",
          `Voice command heard — confirm below before anything ${matched.decision === "approved" ? "runs" : "is discarded"}.`
        );
      } else if (/\b(approve|reject|build it)\b/i.test(heard) && pendingRef.current.length > 0) {
        push(
          "system",
          "I heard an approve/reject but couldn't tell which item — say its name, or use the Approval Buttons page."
        );
      }
    },
    [push]
  );

  const sendTurn = useCallback(
    async (body: { text?: string; audio_b64?: string; filename?: string }) => {
      const current = agentRef.current;
      if (!current) {
        setPhase("error");
        setError("No agent selected yet — the roster is still loading.");
        return;
      }
      setPhase("thinking");
      setError("");
      if (body.text) {
        push("you", body.text);
        handleHeard(body.text);
      }
      const r = await godPost<TalkReply>(
        `v1/owner/workforce/${encodeURIComponent(current.role_key)}/talk`,
        body,
        true
      );
      if (r.live && r.data) {
        const heard = r.data.heard ?? null;
        if (heard && !body.text) {
          push("you", heard);
          handleHeard(heard);
        }
        const replyText = r.data.reply ?? r.data.text ?? r.data.message ?? null;
        if (!replyText) {
          setPhase("error");
          setError(r.data.detail || "I couldn't hear that — try again closer to the mic.");
          return;
        }
        push("agent", replyText);
        speak(r.data, replyText);
        return;
      }
      // Talk endpoint not live yet — existing speech-to-speech for text.
      if (body.text && (r.status === 404 || r.status === 405)) {
        const s = await speechToSpeech(current.speaker || current.role_key, body.text);
        if (s.live && s.data?.reply) {
          push("agent", s.data.reply);
          push("system", "Workforce talk endpoint not live yet — answered via speech-to-speech.");
          speak(
            {
              audio_b64: s.data.audio_b64,
              audio_format: "mp3",
              browser_speech: s.data.browser_speech,
            },
            s.data.reply
          );
          return;
        }
        setPhase("error");
        setError(s.error || "Voice reply unavailable right now — try again in a moment.");
        return;
      }
      setPhase("error");
      setError(
        r.error ||
          "Voice service unreachable — check your connection, or type below instead."
      );
    },
    [handleHeard, push, speak]
  );

  const browserListen = useCallback((): boolean => {
    const w = window as unknown as {
      SpeechRecognition?: new () => any; // eslint-disable-line @typescript-eslint/no-explicit-any
      webkitSpeechRecognition?: new () => any; // eslint-disable-line @typescript-eslint/no-explicit-any
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) return false;
    const rec = new Rec();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.onresult = (e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const text = e.results?.[0]?.[0]?.transcript ?? "";
      if (text) void sendTurn({ text });
      else {
        setPhase("error");
        setError("I didn't catch that — tap the mic and try again.");
      }
    };
    rec.onerror = (e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      setPhase("error");
      setError(
        e?.error === "not-allowed" || e?.error === "service-not-allowed"
          ? "Microphone permission denied — allow mic access in your browser settings, or type below."
          : e?.error === "no-speech"
            ? "No speech heard — tap the mic and talk a little closer."
            : "Speech recognition failed — try again or type below."
      );
    };
    rec.onend = () => {
      if (phaseRef.current === "listening") setPhase("idle");
    };
    recRef.current = rec;
    setPhase("listening");
    try {
      rec.start();
    } catch {
      setPhase("error");
      setError("Couldn't start the mic — try again or type below.");
      return false;
    }
    return true;
  }, [sendTurn]);

  const startListening = useCallback(async () => {
    setError("");
    // Browser STT first: instant transcript for the log + voice commands.
    if (browserListen()) return;
    // No browser STT — record audio and let the backend transcribe.
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setPhase("error");
        setError("This browser has no mic recording or speech recognition — type below instead.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream);
      recRef.current = rec;
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        if (blob.size < 800) {
          setPhase("error");
          setError("That was too short — hold a beat longer and try again.");
          return;
        }
        const buf = await blob.arrayBuffer();
        let bin = "";
        const bytes = new Uint8Array(buf);
        for (let i = 0; i < bytes.length; i += 8192)
          bin += String.fromCharCode.apply(
            null,
            Array.from(bytes.subarray(i, i + 8192))
          );
        void sendTurn({ audio_b64: btoa(bin), filename: "audio.webm" });
      };
      setPhase("listening");
      rec.start();
      setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 12000);
    } catch {
      setPhase("error");
      setError(
        "Microphone permission denied — allow mic access in your browser settings, or type below."
      );
    }
  }, [browserListen, sendTurn]);

  const startListeningRef = useRef(startListening);
  startListeningRef.current = startListening;

  useEffect(() => {
    if (startSignal > 0) void startListeningRef.current();
  }, [startSignal]);

  useEffect(
    () => () => {
      recRef.current?.stop?.();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    []
  );

  function stopAll() {
    setLoop(false);
    recRef.current?.stop?.();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setPhase("idle");
  }

  async function confirmCommand() {
    if (!command) return;
    setCommandBusy(true);
    const ok = await onVoiceDecide(command.item, command.decision);
    push(
      "system",
      ok
        ? command.decision === "approved"
          ? `✅ Approved by voice — “${command.item.title}” is running.`
          : `✕ Rejected by voice — “${command.item.title}” discarded.`
        : "That decision did not go through — try the Approval Buttons page."
    );
    setCommand(null);
    setCommandBusy(false);
  }

  const agentName = agent?.name ?? "your workforce";

  return (
    <Card
      title="🎙️ Workforce voice channel"
      sub={`Talk speech-to-speech with ${agentName}. Say “approve the idea” or “reject …” and confirm on screen — voice alone never runs anything.`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          Agent
          <select
            className="input"
            value={agent?.role_key ?? ""}
            onChange={(e) => {
              const next = agents.find((a) => a.role_key === e.target.value);
              if (next) onAgentChange(next);
            }}
          >
            {agents.length === 0 && <option value="">Loading roster…</option>}
            {agents.map((a) => (
              <option key={a.role_key} value={a.role_key}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        {phase === "listening" ? (
          <button className="btn-primary min-h-[48px] px-5" onClick={() => recRef.current?.stop?.()}>
            ⏹ Stop &amp; send
          </button>
        ) : (
          <button
            className="btn-primary min-h-[48px] px-5"
            disabled={!agent || phase === "thinking" || phase === "speaking"}
            onClick={() => void startListening()}
          >
            🎙️ {phase === "thinking" ? "Thinking…" : phase === "speaking" ? "Speaking…" : `Talk to ${agentName}`}
          </button>
        )}
        <label className="flex min-h-[48px] items-center gap-2 text-sm text-slate-200">
          <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
          Hands-free loop
        </label>
        {(phase === "speaking" || phase === "listening" || loop) && (
          <button className="btn-ghost min-h-[48px]" onClick={stopAll}>
            Stop
          </button>
        )}
        <span className="text-xs text-slate-500">
          {phase === "listening"
            ? "Listening…"
            : phase === "thinking"
              ? `${agentName} is thinking…`
              : phase === "speaking"
                ? `${agentName} is speaking…`
                : "ElevenLabs voice, browser voice fallback."}
        </span>
      </div>

      {error && (
        <p className="mt-3 rounded-lg bg-red-500/15 p-2.5 text-sm text-red-200">{error}</p>
      )}

      {command && (
        <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3">
          <p className="text-sm text-amber-100">
            {command.decision === "approved" ? "✅ Approve" : "✕ Reject"} “
            <span className="font-semibold">{command.item.title}</span>”
            {command.item.kind ? ` (${command.item.kind.replaceAll("_", " ")})` : ""}? Nothing
            happens until you confirm.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <button
              className={
                command.decision === "approved"
                  ? "btn-primary flex-1 px-5 py-3"
                  : "flex-1 rounded-lg border border-red-400/40 bg-red-400/15 px-5 py-3 font-semibold text-red-200 hover:bg-red-400/25"
              }
              disabled={commandBusy}
              onClick={() => void confirmCommand()}
            >
              {commandBusy
                ? "Working…"
                : command.decision === "approved"
                  ? "✓ Confirm — approve & run only this"
                  : "✕ Confirm — reject & discard"}
            </button>
            <button
              className="btn-ghost px-5 py-3"
              disabled={commandBusy}
              onClick={() => setCommand(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {lines.length > 0 && (
        <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto" aria-live="polite">
          {lines.map((line, i) => (
            <p
              key={i}
              className={`rounded-lg p-2 text-sm ${
                line.who === "you"
                  ? "bg-white/5 text-slate-200"
                  : line.who === "agent"
                    ? "bg-violet-500/15 text-white"
                    : "bg-amber-400/10 text-amber-200"
              }`}
            >
              <span className="font-semibold">
                {line.who === "you" ? "You" : line.who === "agent" ? agentName : "Note"}:{" "}
              </span>
              {line.text}
            </p>
          ))}
        </div>
      )}

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) {
            void sendTurn({ text: typed.trim() });
            setTyped("");
          }
        }}
      >
        <input
          className="input min-h-[48px] flex-1"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="…or type, the reply is spoken"
          aria-label="Type instead of speaking"
        />
        <button className="btn-ghost min-h-[48px]" type="submit" disabled={!agent}>
          Send
        </button>
      </form>
    </Card>
  );
}
