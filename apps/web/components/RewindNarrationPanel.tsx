"use client";
/* Lunachapter Tales — Rewind.ai narration lane (v42). Layered
 * over the existing browser-voice narration, which stays
 * untouched as the always-works fallback. Honest states:
 * key-pending / unreachable = labelled fallback, never faked
 * audio; 429 = free pool exhausted, queued for next daily reset,
 * never auto-pays, draft kept on-device for resume; 422 = rights
 * attestation required. The server cache may return a repeat
 * synthesis instantly.
 *
 * Credits: browser Listen read-aloud stays free. Downloadable
 * Rewind AI synthesis uses the existing Lunachapter audiobook
 * server charge: 20-credit base, tier discounts apply, owner
 * James 0, prechecked before provider spend and charged only
 * after full success (stable idempotency key per text, so a
 * replay/cache repeat of the same chapter is not re-charged).
 * Key-pending/queued/failed runs are never charged.
 * Estimate/status are free. */
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

const AiLabelSharePanel = dynamic(
  () => import("@/components/AiLabelSharePanel"),
  { ssr: false, loading: () => (
    <p role="status" className="mt-3 text-sm text-slate-300">
      🏷️ Summoning AI-label share steps…
    </p>) });

const DRAFT_KEY = "rewind-narration-draft";

/** Stable non-crypto hash so re-synthesizing the same chapter
 * replays the same server idempotency key (not re-charged). */
function stableHash(input: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}

interface NarrationStatus {
  state?: string; model?: string; voice?: string;
  daily_free_tokens?: number; self_budget?: number;
  estimated_used_today?: number; estimated_remaining?: number;
  reset?: string; estimate_note?: string;
  commercial_note?: string; privacy_note?: string;
}
interface Estimate {
  chars?: number; estimated_tokens?: number; chunks?: number;
  fits_today?: boolean; remaining?: number;
}

async function fetchWithTimeout(
  url: string, init: RequestInit, timeoutMs: number,
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "").slice(0, 60) || "lunachapter";
}

export default function RewindNarrationPanel({
  initialText, title,
}: { initialText: string; title: string }) {
  const [text, setText] = useState(initialText);
  const [status, setStatus] = useState<NarrationStatus | null>(null);
  const [statusKnown, setStatusKnown] = useState(false);
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [filename, setFilename] = useState("");
  const [draftText, setDraftText] = useState("");
  const audioUrlRef = useRef("");
  audioUrlRef.current = audioUrl;

  useEffect(() => () => {
    if (audioUrlRef.current.startsWith("blob:")) {
      URL.revokeObjectURL(audioUrlRef.current);
    }
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetchWithTimeout(
          "/api/backend/v1/narration/status",
          { headers: { Accept: "application/json" } }, 8000);
        const data = await res.json().catch(() => null);
        if (!live) return;
        if (res.ok && data && typeof data === "object") {
          setStatus(data as NarrationStatus);
        }
      } catch { /* status stays unknown = labelled fallback */ }
      if (live) setStatusKnown(true);
    })();
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (draft?.text && typeof draft.text === "string"
          && draft.text !== initialText) {
        if (!initialText.trim()) setText(draft.text);
        else setDraftText(draft.text);
      }
    } catch { /* no draft */ }
    return () => { live = false; };
    // Mount-only: host remounts per chapter via key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const live = status?.state === "live";
  const keyPending = statusKnown && !live;

  function saveDraft(value: string) {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(
        { text: value, title, savedAt: new Date().toISOString() }));
    } catch { /* storage blocked */ }
  }

  async function runEstimate() {
    if (!text.trim() || busy) return;
    setBusy("estimate"); setNote("");
    try {
      const res = await fetchWithTimeout(
        "/api/backend/v1/narration/estimate",
        { method: "POST",
          headers: { "Content-Type": "application/json",
                     Accept: "application/json" },
          body: JSON.stringify({ text }) }, 15000);
      const data = await res.json().catch(() => null);
      if (res.ok && data && typeof data === "object") {
        setEstimate(data as Estimate);
      } else {
        setEstimate(null);
        setNote(res.status === 503 || res.status === 404
          ? "Rewind.ai narration key-pending — browser/CPU voice fallback above still works. Estimate unavailable until the lane is connected; nothing charged."
          : `Estimate unavailable (HTTP ${res.status}) — nothing charged. Browser-voice listening above still works.`);
      }
    } catch {
      setEstimate(null);
      setNote("Estimate unreachable — nothing charged. Browser-voice listening above still works.");
    } finally { setBusy(""); }
  }

  async function synthesize() {
    if (!text.trim() || busy) return;
    if (!rights) {
      setNote("Please tick the rights attestation first — only your own, original or licensed text, and no copyrighted text or voice likeness without rights.");
      return;
    }
    setBusy("synthesize"); setNote("");
    try {
      const res = await fetchWithTimeout(
        "/api/backend/v1/narration/synthesize",
        { method: "POST",
          headers: { "Content-Type": "application/json",
                     Accept: "audio/*, application/json" },
          body: JSON.stringify(
            { text, rights_attested: true, title,
              idempotency_key: `rewind:${stableHash(title + "|" + text)}` }) }, 90000);
      const contentType = res.headers.get("content-type") ?? "";
      if (res.ok && (contentType.startsWith("audio/")
          || contentType.startsWith("application/octet-stream"))) {
        const blob = await res.blob();
        if (audioUrlRef.current.startsWith("blob:")) {
          URL.revokeObjectURL(audioUrlRef.current);
        }
        const ext = contentType.includes("wav") ? "wav"
          : contentType.includes("ogg") ? "ogg"
          : contentType.includes("mp4") || contentType.includes("m4a")
            ? "m4a"
            : contentType.includes("mpeg") || contentType.includes("mp3")
              ? "mp3" : "audio";
        setFilename(`${slug(title)}-ai-narration.${ext}`);
        setAudioUrl(URL.createObjectURL(blob));
        setNote("✅ AI narration ready — play or download below. A repeat of the same text may return instantly from the server cache and is not re-charged (same idempotency key). Audiobook charge: 20-credit base with tier discounts, success-only, owner James 0.");
        return;
      }
      const data = await res.json().catch(() => null) as
        { detail?: string } | null;
      if (res.status === 429) {
        saveDraft(text);
        setNote("⏳ Queued for next daily reset — free pool exhausted, never auto-pays. Your text is kept as an on-device draft below/in this box so you can resume after the reset; browser-voice listening above still works now. Nothing charged.");
      } else if (res.status === 503 || res.status === 404) {
        setNote("Rewind.ai narration key-pending — browser/CPU voice fallback: use ▶ Listen above for word-highlight narration. Nothing charged, and no audio was faked.");
      } else if (res.status === 422) {
        setNote(`Rights check stopped this (422)${data?.detail ? `: ${data.detail}` : ""}. Only narrate your own, original or licensed text — no copyrighted text or voice likeness without rights. Nothing charged.`);
      } else {
        setNote(`Narration failed (HTTP ${res.status})${data?.detail ? `: ${data.detail}` : ""} — nothing charged. Browser-voice listening above still works.`);
      }
    } catch {
      setNote("Narration unreachable — nothing charged. Browser-voice listening above still works.");
    } finally { setBusy(""); }
  }

  return (
    <section aria-label="Rewind.ai narration"
      className="galaxy-panel p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-bold text-white">
          🎙️ Rewind.ai narration — studio voice lane
        </h2>
        <span role="status" aria-live="polite"
          className="rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-cyan-100">
          {!statusKnown
            ? "Checking Rewind.ai lane…"
            : live
              ? `✨ Rewind.ai narration live${status?.voice ? ` · voice ${status.voice}` : ""}${status?.model ? ` · ${status.model}` : ""}`
              : "Rewind.ai narration key-pending — browser/CPU voice fallback"}
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        {live
          ? <>Estimated free pool today:{" "}
              <b className="text-slate-200">
                {status?.estimated_remaining ?? "—"} of{" "}
                {status?.self_budget ?? 4500}</b> self-budget tokens
              remaining (daily free pool {status?.daily_free_tokens ?? 5000};
              used ≈{status?.estimated_used_today ?? "—"}
              {status?.reset ? `; resets ${status.reset}` : ""}).
              Estimates are approximate; the server cache may return
              a repeat instantly.</>
          : "Until this lane is connected, ▶ Listen above (browser voice, word highlighting) is the narration path — it always works and stays free. No audio is faked here."}
      </p>
      <p className="mt-1 text-xs text-amber-200">
        🔒 Privacy: text is sent to Rewind.ai — no private/owner
        content. {status?.privacy_note ?? ""}
      </p>
      <p className="mt-1 text-xs text-slate-400">
        {status?.commercial_note
          ?? "Commercial note: free-pool narration — commercial-use terms are not confirmed in the lane status, so don't sell this audio until they are. This lane never auto-pays."}
        {status?.estimate_note ? ` ${status.estimate_note}` : ""}
      </p>
      <p className="mt-1 text-xs text-slate-400">
        Cost: same as narration in this studio today — browser
        listening is free, estimate/status here are free, and this
        synthesis uses the Lunachapter audiobook charge:
        20-credit base, tier discounts apply, success-only,
        owner James 0; same-text replay not re-charged.
      </p>

      <label htmlFor="rewind-narration-text"
        className="mt-3 block text-sm font-semibold text-white">
        Text to narrate (current chapter/manuscript, editable)
      </label>
      <textarea id="rewind-narration-text" rows={6} value={text}
        onChange={(e) => { setText(e.target.value); setEstimate(null); }}
        className="input mt-1 w-full"
        placeholder="Write or import a chapter above, or paste your own/original/licensed text here…" />
      <p className="mt-1 text-xs text-slate-400">
        {text.length.toLocaleString()} characters
        {estimate
          ? <> · server estimate: {estimate.chars ?? text.length} chars ·{" "}
              ≈{estimate.estimated_tokens ?? "—"} tokens ·{" "}
              {estimate.chunks ?? "—"} chunk(s) ·{" "}
              {estimate.fits_today
                ? "fits today's free pool"
                : "does not fit today's remaining free pool"}
              {estimate.remaining !== undefined
                ? ` · ≈${estimate.remaining} remaining` : ""}</>
          : " · run the free estimate for tokens/chunks before synthesizing"}
      </p>
      {draftText && (
        <button type="button"
          aria-label="Restore the saved narration draft kept on this device"
          onClick={() => { setText(draftText); setDraftText(""); setEstimate(null); }}
          className="btn-ghost btn-sm mt-2 min-h-[44px]">
          ↩ Restore saved draft ({draftText.length.toLocaleString()} chars, kept on this device)
        </button>
      )}

      <label className="mt-3 flex min-h-[48px] items-start gap-2 rounded-2xl border border-white/15 bg-black/40 p-3 text-sm text-slate-100">
        <input type="checkbox" checked={rights}
          onChange={(e) => setRights(e.target.checked)}
          className="mt-1 h-5 w-5 shrink-0" />
        <span>
          I attest this is my own, original or licensed text, with
          no copyrighted text or voice likeness used without rights.
        </span>
      </label>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy !== "" || !text.trim()}
          onClick={() => void runEstimate()}
          className="btn-ghost min-h-[48px] disabled:opacity-50">
          {busy === "estimate" ? "Estimating…" : "🧮 Estimate (free)"}
        </button>
        <button type="button"
          disabled={busy !== "" || !text.trim() || !rights || keyPending}
          aria-label={keyPending
            ? "Synthesize with Rewind.ai (unavailable while key-pending; use browser voice above)"
            : "Synthesize AI narration with Rewind.ai — audiobook 20-credit base, tier discounts, success-only, owner free"}
          onClick={() => void synthesize()}
          className="btn-primary min-h-[48px] disabled:opacity-50">
          {busy === "synthesize"
            ? "Narrating…"
            : keyPending
              ? "🎙️ Rewind.ai key-pending — use ▶ Listen above"
              : "🎙️ Synthesize AI narration"}
        </button>
      </div>
      {!rights && text.trim() && (
        <p className="mt-1 text-xs text-slate-400">
          Tick the rights attestation to enable synthesis.
        </p>
      )}
      {note && <p className="mt-2 text-sm text-cyan-100" role="status">{note}</p>}

      {audioUrl && (
        <div className="mt-4 rounded-2xl border border-emerald-300/25 bg-emerald-500/10 p-3">
          <p className="text-sm font-bold text-white">
            🔊 AI narration ready — {filename}
          </p>
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <audio controls src={audioUrl} className="mt-2 w-full"
            aria-label={`AI-narrated audio for ${title}`} />
          <div className="mt-2 flex flex-wrap gap-2">
            <a href={audioUrl} download={filename}
              aria-label={`Download AI narration file ${filename}`}
              className="inline-flex min-h-[48px] items-center rounded-full bg-emerald-600 px-5 py-2 font-semibold text-white">
              ⬇ Download {filename}
            </a>
          </div>
          <p className="mt-2 text-xs text-slate-300">
            🏷️ Starlabel: the filename carries “ai-narration” and
            the caption/platform label steps below disclose the AI
            voice. No in-file audio disclosure is embedded in this
            audio file — use the destination app&apos;s own AI
            label when you post it.
          </p>
          <AiLabelSharePanel
            title={title}
            defaultRealistic
            originalUrl={audioUrl}
            originalFilename={filename}
            exportHint="Audio narration: no labelled-file download here and no in-file audio disclosure embedding — the download above (filename includes ai-narration) plus the destination AI-label step and caption line are the disclosure. Label steps and caption copy are free."
          />
        </div>
      )}
    </section>
  );
}
