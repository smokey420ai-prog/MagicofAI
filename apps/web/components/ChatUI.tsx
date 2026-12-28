"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { chatAssistant, getAssistantStatus, transcribeVoice, type AssistantBrain, type ChatMsg } from "@/lib/api";
import WizardAvatar from "./WizardAvatar";
import type { AssistantState } from "./GodyRealistic";

interface UiMsg extends ChatMsg {
  id: string;
  brain?: AssistantBrain | null;
}

/** Steps the wizard is working through while a reply is pending.
 * The real step list arrives with the reply (see BrainPanel below);
 * these are the honest in-progress labels shown meanwhile.
 * Owner-exclusivity (Dec 7, 2026): non-owners never see the workforce
 * named — they get the generic steps; the owner sees the full list. */
const THINKING_STEPS_OWNER = [
  "Searching your memory, canon & projects…",
  "Planning the answer…",
  "Working with the model / agent workforce…",
];
const THINKING_STEPS = [
  "Searching your memory, canon & projects…",
  "Planning the answer…",
  "Working on your answer…",
];

/** The wizard's thinking panel: plan steps, RAG citations and his
 * explanation of what he did — rendered from the brain payload the
 * backend returns with every reply. Galaxy tokens only.
 * Owner-exclusivity: the workforce run id AND the provider/model names
 * are owner-only — rendered only when `isOwner` is true (the backend
 * also strips the run id for non-owners, so there is nothing to leak
 * either way). Non-owners still see the honest real-vs-stub label, just
 * without provider/model names. */
function BrainPanel({ brain, isOwner }: { brain: AssistantBrain; isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="mt-2 w-full rounded-xl border p-3 text-xs leading-relaxed"
      style={{
        borderColor: "var(--acol-border)",
        background: "var(--acol-surface-2)",
      }}
    >
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="font-semibold" style={{ color: "var(--acol-cyan)" }}>
          ✦ How your avatar assistant worked {open ? "▾" : "▸"}
        </span>
        <span
          className="shrink-0 rounded-full border px-2 py-0.5"
          style={{
            borderColor: brain.stub ? "var(--acol-border)" : "var(--acol-cyan)",
            color: brain.stub ? "var(--acol-muted)" : "var(--acol-cyan)",
          }}
        >
          {brain.stub
            ? "honest stub — no model connected yet"
            : isOwner
              ? `real · ${brain.provider ?? "model"}${brain.model ? `:${brain.model}` : ""}`
              : "real"}
        </span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          {brain.fast_mode && (
            <p className="text-amber-200/90">
              ⚡ Fast mode {brain.fast_available ? "ready" : "requested but not connected"}
              {isOwner
                ? brain.fast_note
                  ? ` — ${brain.fast_note}`
                  : ""
                : brain.fast_available
                  ? ""
                  : " — answers still come from the normal route."}
            </p>
          )}
          <div>
            <p className="mb-1 font-semibold text-white">Plan</p>
            <ol className="space-y-1">
              {brain.plan_steps.map((s) => (
                <li key={s.id} className="flex gap-2">
                  <span style={{ color: "var(--acol-cyan)" }}>✓</span>
                  <span>
                    <span className="font-medium text-slate-100">{s.title}</span>
                    <span className="text-slate-400"> — {s.detail}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          {brain.citations.length > 0 && (
            <div>
              <p className="mb-1 font-semibold text-white">
                Grounded in your stuff ({brain.citations.length})
              </p>
              <ul className="space-y-1.5">
                {brain.citations.map((c, i) => (
                  <li key={`${c.document_id ?? i}`} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
                    <span
                      className="mr-1.5 rounded px-1.5 py-0.5 font-semibold"
                      style={{ background: "var(--acol-gradient-soft)", color: "var(--acol-cyan)" }}
                    >
                      {c.source ?? c.kind}
                    </span>
                    <span className="font-medium text-slate-100">{c.title}</span>
                    <span className="block text-slate-400">{c.snippet}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {brain.explanation.length > 0 && (
            <div>
              <p className="mb-1 font-semibold text-white">Why he did it</p>
              <ul className="list-disc space-y-0.5 pl-4 text-slate-400">
                {brain.explanation.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {brain.agent_run_id && isOwner && (
            <p className="text-slate-500">Agent workforce run: {brain.agent_run_id}</p>
          )}
        </div>
      )}
    </div>
  );
}

/** Blob -> bare base64 (no data-URL prefix) for the transcribe route. */
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result ?? "");
      resolve(url.includes(",") ? url.split(",")[1] : url);
    };
    reader.onerror = () => reject(new Error("could not read recording"));
    reader.readAsDataURL(blob);
  });
}

/** Gody chat UI — the realistic wizard portrait, the brain route
 * below. Sends via POST /api/assistant/chat, which proxies to the real
 * backend brain when configured and falls back to the local mock brain
 * otherwise. Every assistant reply can carry its plan steps, citations
 * and explanation, rendered as the thinking panel.
 * `onAssistantState` reports the assistant's activity (thinking while a
 * reply is pending, speaking briefly after a reply lands) so the
 * on-screen 3D companion can animate in sync. `onAssistantReply` fires
 * once per delivered assistant reply so the wizard can play his
 * spell-burst. */
export default function ChatUI({
  onAssistantState,
  onAssistantReply,
  isOwner = false,
}: {
  onAssistantState?: (s: AssistantState) => void;
  onAssistantReply?: () => void;
  /** Owner role — gates workforce mentions (thinking steps, run id). */
  isOwner?: boolean;
}) {
  const onReplyRef = useRef(onAssistantReply);
  onReplyRef.current = onAssistantReply;
  // Owner sees the full thinking steps (incl. the workforce); non-owners
  // see the generic list with no agent mention.
  const thinkingSteps = isOwner ? THINKING_STEPS_OWNER : THINKING_STEPS;
  const [messages, setMessages] = useState<UiMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hey, I'm your AI assistant avatar and companion across the platform. Ask me anything: brainstorm a story, find a marketplace asset, or check your billing.",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [thinkingStep, setThinkingStep] = useState(0);
  // Fast mode (Gemini-first): toggle + live availability from
  // GET /assistant/status. `null` = not checked yet. When Fast is on
  // but unavailable, the UI shows the honest "needs a Gemini key" state
  // and the answer comes from the normal route — never a fake fast path.
  const [fastMode, setFastMode] = useState(false);
  const [fastAvailable, setFastAvailable] = useState<boolean | null>(null);
  const [fastNote, setFastNote] = useState<string | null>(null);
  // Voice input: MediaRecorder -> /voice/transcribe (local faster-whisper
  // or OpenAI Whisper).
  const [recording, setRecording] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  // Backend conversation thread: kept across messages so Gody
  // remembers the chat (Round 2 — was dropped, new conv per message).
  const [conversationId, setConversationId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    getAssistantStatus()
      .then((s) => {
        if (!alive) return;
        setFastAvailable(s.fast?.available ?? false);
        setFastNote(s.fast?.note ?? null);
      })
      .catch(() => {
        if (alive) setFastAvailable(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  // Cycle the in-progress thinking labels while a reply is pending.
  useEffect(() => {
    if (!busy) return;
    setThinkingStep(0);
    const t = setInterval(() => setThinkingStep((s) => (s + 1) % thinkingSteps.length), 1400);
    return () => clearInterval(t);
  }, [busy]);

  // Report activity to the 3D companion: thinking while a reply is pending,
  // speaking briefly after an assistant reply lands, idle otherwise.
  const lastAssistantId = [...messages].reverse().find((m) => m.role === "assistant")?.id;
  useEffect(() => {
    if (!onAssistantState) return;
    if (busy) {
      onAssistantState("thinking");
      return;
    }
    if (lastAssistantId && lastAssistantId !== "welcome") {
      onAssistantState("speaking");
      const t = setTimeout(() => onAssistantState("idle"), 3000);
      return () => clearTimeout(t);
    }
    onAssistantState("idle");
  }, [busy, lastAssistantId, onAssistantState]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    const userMsg: UiMsg = { id: `u-${Date.now()}`, role: "user", text };
    setMessages((m) => [...m, userMsg]);
    setBusy(true);

    try {
      const history = [...messages, userMsg]
        .filter((m) => m.id !== "welcome")
        .map((m) => ({ role: m.role, text: m.text }));
      const { reply, brain, conversation_id } = await chatAssistant(text, history, {
        fast: fastMode,
        conversationId,
      });
      if (conversation_id) setConversationId(conversation_id);
      if (brain && brain.fast_available !== undefined && brain.fast_available !== null) {
        setFastAvailable(brain.fast_available);
        setFastNote(brain.fast_note ?? null);
      }
      setMessages((m) => [
        ...m,
        { id: `a-${Date.now()}`, role: "assistant", text: reply, brain: brain ?? null },
      ]);
      onReplyRef.current?.();
    } catch {
      setMessages((m) => [
        ...m,
        { id: `a-${Date.now()}`, role: "assistant", text: "Hmm, I lost the signal for a moment — try that again?" },
      ]);
    } finally {
      setBusy(false);
    }
  }, [input, busy, messages, fastMode, conversationId]);

  // Voice input: tap to record, tap again to stop; the recording is
  // transcribed (local faster-whisper or OpenAI Whisper) and the text
  // lands in the input box for the user to send. Failures surface the
  // backend's honest detail — never a fake transcript.
  const toggleRecording = useCallback(async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        try {
          const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
          const b64 = await blobToBase64(blob);
          const result = await transcribeVoice(b64, "audio.webm");
          if (result.transcribed && result.text) {
            setInput(result.text);
            setVoiceNotice(null);
          } else {
            setVoiceNotice(result.detail || "Transcription didn't return any text.");
          }
        } catch {
          setVoiceNotice("Couldn't read the recording — try again.");
        }
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
      setVoiceNotice(null);
    } catch {
      setVoiceNotice("Microphone access was blocked — allow microphone access to use voice input.");
    }
  }, [recording]);

  const lastBrain = [...messages].reverse().find((m) => m.brain)?.brain;

  return (
    <div className="glass flex h-[70vh] min-h-[480px] flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b divider px-5 py-3">
        <div className="flex items-center gap-3">
          <WizardAvatar size="sm" label="your AI assistant avatar" />
          <div>
            <p className="font-semibold text-white">Your Avatar Assistant</p>
            <p className="text-xs text-slate-400">
              {busy ? "thinking…" : "online"} · remembers your projects
              {lastBrain ? (lastBrain.stub ? " · demo stub — no model connected" : isOwner ? ` · real model (${lastBrain.provider})` : " · real model") : ""}
              {fastMode && fastAvailable ? " · ⚡ Fast" : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFastMode((v) => !v)}
            className={`btn-ghost btn-sm ${fastMode ? "!border-amber-400/50 !bg-amber-400/15 text-amber-200" : ""}`}
            title={
              fastAvailable === null
                ? "Fast mode — checking availability…"
                : fastAvailable
                  ? "Fast mode on — Gemini first (gemini-2.5-flash)"
                  : isOwner
                    ? "Fast mode — needs a Gemini key"
                    : "Fast mode — not available right now"
            }
          >
            ⚡ {fastMode ? "Fast on" : "Fast"}
          </button>
          <button
            onClick={() => setVoiceMode((v) => !v)}
            className={`btn-ghost btn-sm ${voiceMode ? "!border-fuchsia-500/50 !bg-fuchsia-500/15 text-fuchsia-200" : ""}`}
            title="Voice input — tap to record, tap again to transcribe"
          >
            🎙️ {voiceMode ? "Voice on" : "Voice"}
          </button>
        </div>
      </div>
      {fastMode && fastAvailable === false && (
        <div className="border-b divider px-5 py-2 text-xs text-amber-200/90" style={{ background: "var(--acol-surface-2)" }}>
          ⚡ Fast mode needs a Gemini key —{" "}
          {isOwner ? (
            <>
              add a free one in <a href="/owner/keyforge" className="underline">KeyForge</a> and Fast mode will use Gemini first.
            </>
          ) : (
            "Fast mode isn't available right now. Answers still come from the normal route."
          )}
        </div>
      )}

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {voiceMode && (
          <div className="rounded-xl border border-fuchsia-500/20 bg-fuchsia-500/5 p-4 text-center text-sm text-fuchsia-200">
            <p>🎙️ Voice input — tap the mic to record, tap again to transcribe it into the box below.</p>
            <p className="mt-1 text-xs text-fuchsia-200/70">
              Transcription uses local faster-whisper or OpenAI Whisper. Replies are still text for now.
            </p>
            <button
              onClick={toggleRecording}
              disabled={busy}
              className={`btn-ghost btn-sm mt-3 ${recording ? "!border-red-400/50 !bg-red-400/15 text-red-200" : ""}`}
            >
              {recording ? "● Stop recording…" : "🎙️ Start recording"}
            </button>
            {voiceNotice && <p className="mt-2 text-xs text-amber-200/90">{voiceNotice}</p>}
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] sm:max-w-[70%] ${m.role === "user" ? "" : "w-full sm:w-auto"}`}>
              <div
                className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "rounded-br-md bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
                    : "rounded-bl-md border border-white/10 bg-white/5 text-slate-100"
                }`}
              >
                {m.text}
              </div>
              {m.role === "assistant" && m.brain?.creation?.image_path && (
                <figure className="mt-2 overflow-hidden rounded-2xl border border-fuchsia-400/40 bg-black/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/backend/${m.brain.creation.image_path}`}
                    alt={m.brain.creation.prompt ?? "AI creation"}
                    loading="lazy" decoding="async"
                    className="max-h-80 w-full object-cover"
                  />
                  <figcaption className="flex flex-wrap items-center gap-2 p-3">
                    <span className="text-xs capitalize text-slate-300">
                      Your {m.brain.creation.kind.replace("_", " ")}
                    </span>
                    {m.brain.creation.download_path && (
                      <a
                        href={`/api/backend/${m.brain.creation.download_path}`}
                        download
                        className="btn-primary btn-sm"
                      >
                        ⬇ Download
                      </a>
                    )}
                    <a href="/makers" className="btn-ghost btn-sm">
                      Open AI Makers
                    </a>
                  </figcaption>
                </figure>
              )}
              {m.role === "assistant" && m.brain?.creation?.audio_path && (
                <figure className="mt-2 overflow-hidden rounded-2xl border border-fuchsia-400/40 bg-black/30">
                  <figcaption className="space-y-2 p-3">
                    <span className="text-xs capitalize text-slate-300">
                      🔔 Your {m.brain.creation.kind.replace("_", " ")}
                    </span>
                    {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                    <audio
                      controls
                      preload="none"
                      src={`/api/backend/${m.brain.creation.audio_path}`}
                      className="w-full"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {m.brain.creation.download_path && (
                        <a
                          href={`/api/backend/${m.brain.creation.download_path}`}
                          download
                          className="btn-primary btn-sm"
                        >
                          ⬇ Download MP3
                        </a>
                      )}
                      <a href="/makers" className="btn-ghost btn-sm">
                        Open AI Makers
                      </a>
                    </div>
                  </figcaption>
                </figure>
              )}
              {m.role === "assistant" && m.brain && <BrainPanel brain={m.brain} isOwner={isOwner} />}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start">
            <div
              className="w-full max-w-[85%] rounded-2xl rounded-bl-md border px-4 py-3 sm:max-w-[70%]"
              style={{ borderColor: "var(--acol-border)", background: "var(--acol-surface-2)" }}
            >
              <div className="flex items-center gap-2 text-sm" style={{ color: "var(--acol-cyan)" }}>
                <span className="flex gap-1.5">
                  <span className="typing-dot h-2 w-2 rounded-full bg-fuchsia-300" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-fuchsia-300" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-fuchsia-300" />
                </span>
                <span>{thinkingSteps[thinkingStep]}</span>
              </div>
              <ol className="mt-2 space-y-0.5 text-xs text-slate-400">
                {thinkingSteps.map((s, i) => (
                  <li key={s} className={i === thinkingStep ? "text-slate-200" : ""}>
                    {i < thinkingStep ? "✓ " : i === thinkingStep ? "› " : "· "}
                    {s}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t divider p-4">
        <div className="flex gap-2">
          <input
            className="input"
            placeholder="Ask your avatar anything…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
          />
          <button onClick={send} disabled={busy || !input.trim()} aria-label="Send message" className="btn-primary shrink-0 disabled:opacity-50">
            ➤
          </button>
        </div>
      </div>
    </div>
  );
}
