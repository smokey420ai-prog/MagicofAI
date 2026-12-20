"use client";

/**
 * Real studios (epic pass Dec 20, 2026 — NO DEMOS): image / cartoon
 * frame / storyboard / CGI frame generation via the free FLUX ->
 * Pollinations -> AI Horde chain, real story generation via the free
 * model gateway, real voice TTS. Everything saved to Universe.
 */
import { useState } from "react";
import { godPost } from "@/lib/god";

type Mode = "image" | "cartoon_frame" | "storyboard" | "cgi_frame" | "story" | "voice" | "audiobook";

const STYLES = ["cinematic-realistic", "stylized-cartoon", "2d-realistic", "2d-cartoon",
  "2d-anime", "2d-chibi", "2d-comic", "2d-painterly", "2d-pixel"];

export default function RealStudioClient({ mode, placeholder }: { mode: Mode; placeholder: string }) {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState(mode === "cartoon_frame" ? "2d-cartoon" : "cinematic-realistic");
  const [imageId, setImageId] = useState("");
  const [text, setText] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (!prompt.trim()) { setError("Describe what to make first."); return; }
    setBusy(true); setError("");
    if (mode === "story") {
      const r = await godPost<{ story: string }>("v1/studios/story",
        { prompt, genre: "fantasy" }, true);
      if (r.live && r.data) setText(r.data.story);
      else setError("Story generation unavailable — try again in a moment.");
    } else if (mode === "voice" || mode === "audiobook") {
      const r = await godPost<{ audio_b64?: string; audio_url?: string; provider?: string }>(
        "v1/speech/speak", { speaker: "gody", text: prompt.slice(0, 1500) }, true);
      if (r.live && r.data?.audio_b64) setAudioUrl(`data:audio/mpeg;base64,${r.data.audio_b64}`);
      else if (r.live && r.data?.audio_url) setAudioUrl(r.data.audio_url);
      else setError("Voice generation unavailable — browser talk-to-talk still works (bottom corner).");
    } else {
      const r = await godPost<{ creation_id: string }>("v1/studios/image",
        { prompt, style, kind: mode === "image" ? "studio_image" : mode }, true);
      if (r.live && r.data) setImageId(r.data.creation_id);
      else setError("Image generation failed — free image chain busy, try again.");
    }
    setBusy(false);
  }

  return (
    <section className="galaxy-panel p-5">
      <div className="grid gap-2">
        <textarea className="input" rows={3} value={prompt} placeholder={placeholder}
          onChange={(e) => setPrompt(e.target.value)} aria-label="Prompt" />
        {mode !== "story" && mode !== "voice" && mode !== "audiobook" && (
          <div className="flex flex-wrap gap-2">
            {STYLES.map((s) => (
              <button key={s} onClick={() => setStyle(s)}
                className={style === s ? "btn-primary btn-sm" : "btn-ghost btn-sm"}>{s}</button>
            ))}
          </div>
        )}
        <button className="btn-primary" disabled={busy} onClick={() => void run()}>
          {busy ? "Generating for real…" : "Generate"}
        </button>
        {error && <p className="text-sm text-red-300">{error}</p>}
        {imageId && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="Generated art" className="max-w-xl rounded-2xl"
              src={`/api/backend/v1/makers/creations/${imageId}/image`} />
            <p className="text-xs text-slate-400">Saved to your Universe Library.</p>
          </>
        )}
        {text && <div className="whitespace-pre-wrap text-sm text-slate-200">{text}</div>}
        {audioUrl && (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <audio controls className="w-full" src={audioUrl} />
        )}
      </div>
    </section>
  );
}
