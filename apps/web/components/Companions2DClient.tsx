"use client";

/**
 * AI 2D Character + Companion Maker (Dec 20, 2026): any realism —
 * realistic / cartoon / anime / chibi / comic / painterly / pixel.
 * Customize appearance, personality, voice, effect; generate art in
 * style (FLUX -> Pollinations -> AI Horde free chain); chat +
 * talk-to-talk (global TalkToTalk); saved to Universe.
 * Creator/Pro/Studio (everything)/trial/owner.
 */
import { useEffect, useState } from "react";
import { godGet, godPost } from "@/lib/god";

const STYLES = [
  ["2d-realistic", "2D Realistic"], ["2d-cartoon", "2D Cartoon"],
  ["2d-anime", "2D Anime"], ["2d-chibi", "2D Chibi"],
  ["2d-comic", "2D Comic"], ["2d-painterly", "2D Painterly"],
  ["2d-pixel", "2D Pixel"],
] as const;
const PERSONALITIES = ["warm", "playful", "wise", "bold", "calm", "witty", "curious", "loyal"];
const VOICES = ["warm-narrator", "bright-hero", "deep-commander", "playful-scout", "soft-storyteller"];
const EFFECTS = ["arcane", "fire", "ice", "nature", "cosmic", "lightning", "shadow", "aurora", "earth"];

interface Companion {
  id: string; name: string; mode?: string; style?: string;
  personality: string; voice: string; effect: string;
  art?: { creation_id: string; style: string } | null;
}

export default function Companions2DClient() {
  const [name, setName] = useState("");
  const [style, setStyle] = useState("2d-anime");
  const [appearance, setAppearance] = useState("");
  const [personality, setPersonality] = useState("warm");
  const [voice, setVoice] = useState("warm-narrator");
  const [effect, setEffect] = useState("cosmic");
  const [mine, setMine] = useState<Companion[]>([]);
  const [selected, setSelected] = useState<Companion | null>(null);
  const [chat, setChat] = useState<{ role: string; content: string }[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const r = await godGet<{ companions: Companion[] }>("v1/companions", true);
    if (r.live && r.data) setMine(r.data.companions.filter((c) => c.mode === "2d"));
  }
  useEffect(() => { void load(); }, []);

  async function create() {
    if (!name.trim()) { setError("Give your 2D companion a name first."); return; }
    setBusy("create"); setError("");
    const r = await godPost<Companion>("v1/companions", {
      name: name.trim(), mode: "2d", style, appearance,
      personality, voice, effect, form: "explorer",
    }, true);
    setBusy("");
    if (r.live && r.data) { setSelected(r.data); await load(); }
    else setError("Could not create — 2D companions need Creator, Pro, Studio, trial, or owner.");
  }

  async function generateArt() {
    if (!selected) return;
    setBusy("art"); setError("");
    const r = await godPost<{ companion: Companion }>(
      `v1/companions/${selected.id}/art`, { style, appearance }, true);
    setBusy("");
    if (r.live && r.data) { setSelected(r.data.companion); await load(); }
    else setError("Art generation failed — free image chain busy, try again.");
  }

  async function sendChat() {
    if (!selected || !message.trim()) return;
    const msg = message.trim(); setMessage("");
    setChat((c) => [...c, { role: "user", content: msg }]);
    const r = await godPost<{ reply: string }>(
      `v1/companions/${selected.id}/chat`, { message: msg }, true);
    setChat((c) => [...c, { role: "companion",
      content: r.live && r.data ? r.data.reply : "My voice is warming up — try again." }]);
  }

  return (
    <div className="space-y-6">
      <section className="galaxy-panel p-5">
        <h2 className="font-bold text-white">🎨 Create a 2D character / companion</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Any realism: realistic, cartoon, anime, chibi, comic, painterly, pixel.
          Art is generated in your style and saved to your Universe. Chat or use
          talk-to-talk (bottom corner) — your companion remembers you.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {STYLES.map(([id, label]) => (
            <button key={id} onClick={() => setStyle(id)}
              className={style === id ? "btn-primary btn-sm" : "btn-ghost btn-sm"}>{label}</button>
          ))}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input className="input" placeholder="Name" value={name}
            onChange={(e) => setName(e.target.value)} aria-label="Name" />
          <input className="input" placeholder="Appearance (hair, outfit, colors…)"
            value={appearance} onChange={(e) => setAppearance(e.target.value)} aria-label="Appearance" />
          <select className="input" value={personality} onChange={(e) => setPersonality(e.target.value)} aria-label="Personality">
            {PERSONALITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select className="input" value={voice} onChange={(e) => setVoice(e.target.value)} aria-label="Voice">
            {VOICES.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
          <select className="input" value={effect} onChange={(e) => setEffect(e.target.value)} aria-label="Effect">
            {EFFECTS.map((e) => <option key={e} value={e}>{e} effect</option>)}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy !== ""} onClick={() => void create()}>
            {busy === "create" ? "Creating…" : "Create 2D companion"}
          </button>
          <button className="btn-ghost" disabled={!selected || busy !== ""} onClick={() => void generateArt()}>
            {busy === "art" ? "Generating art…" : "Generate art in style"}
          </button>
        </div>
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      </section>

      {selected?.art && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">{selected.name} · {selected.style}</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt={`${selected.name} 2D art`} className="mt-3 max-w-sm rounded-2xl"
            src={`/api/backend/v1/makers/creations/${selected.art.creation_id}/image`} />
          <p className="mt-2 text-xs text-slate-400">Saved to your Universe Library.</p>
        </section>
      )}

      {mine.length > 0 && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">My 2D companions</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {mine.map((c) => (
              <button key={c.id} className="btn-ghost btn-sm"
                onClick={() => { setSelected(c); if (c.style) setStyle(c.style); }}>
                {c.name} · {c.style ?? "2d"}
              </button>
            ))}
          </div>
        </section>
      )}

      {selected && (
        <section className="galaxy-panel p-5">
          <h2 className="font-bold text-white">Chat with {selected.name}</h2>
          <div className="mt-2 space-y-2">
            {chat.map((t, i) => (
              <p key={i} className="text-sm text-slate-200">
                <b>{t.role === "user" ? "You" : selected.name}:</b> {t.content}
              </p>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input className="input flex-1" placeholder={`Talk to ${selected.name}…`}
              value={message} onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void sendChat(); }} aria-label="Message" />
            <button className="btn-primary" onClick={() => void sendChat()}>Send</button>
          </div>
        </section>
      )}
    </div>
  );
}
