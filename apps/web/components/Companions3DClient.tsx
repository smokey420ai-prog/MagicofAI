"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
const Companion3D = dynamic(() => import("@/components/Companion3D"), {
  ssr: false,
  loading: () => <div role="status" aria-label="Loading 3D companion" className="grid h-[380px] place-items-center text-sm text-slate-400">Summoning your companion…</div>,
});
import GodyRealistic from "@/components/GodyRealistic";
import { godGet, godPost } from "@/lib/god";

interface Preset { id: string; name: string; form: string; personality: string; voice: string; effect: string; role: string; tagline: string; colors: { primary: string; accent: string } }
interface Companion extends Preset { memory?: { role: string; content: string }[]; memory_count?: number }
interface Catalog { companions: Preset[]; forms: string[]; voices: string[]; personalities: string[];
  effects: { id: string; name: string; tier: string }[]; unlocked: boolean; tier_note: string }

const displayName = (name?: string | null) =>
  name === "Gody" ? "Your avatar assistant" : (name ?? "Companion");
const cleanCopy = (s?: string | null) =>
  (s ?? "").replace(/\bGody\b/g, "your avatar assistant");

export default function Companions3DClient() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [mine, setMine] = useState<Companion[]>([]);
  const [selected, setSelected] = useState<Companion | Preset | null>(null);
  const [form, setForm] = useState({ name: "", form: "wizard", personality: "warm", voice: "warm-narrator", effect: "arcane", primary: "#4c1d95", accent: "#22d3ee" });
  const [chat, setChat] = useState<{ role: string; content: string }[]>([]);
  const [msg, setMsg] = useState("");
  const [state, setState] = useState<"idle" | "thinking" | "speaking">("idle");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [c, m] = await Promise.all([
      godGet<Catalog>("v1/companions/catalog", true),
      godGet<{ companions: Companion[] }>("v1/companions", true),
    ]);
    if (c.live && c.data) { setCatalog(c.data); setSelected((s) => s ?? c.data!.companions[0]); }
    else setNotice(c.error || "Companions backend unreachable.");
    if (m.live && m.data) setMine(m.data.companions);
  };
  useEffect(() => { void load(); }, []);

  const isMine = (c: Companion | Preset | null): c is Companion =>
    !!c && mine.some((x) => x.id === c.id);

  async function create(preset?: Preset) {
    setBusy(true); setNotice("");
    const body = preset
      ? { name: preset.name, form: preset.form, personality: preset.personality, voice: preset.voice,
          effect: preset.effect, role: preset.role, backstory: preset.tagline, colors: preset.colors }
      : { name: form.name.trim(), form: form.form, personality: form.personality, voice: form.voice,
          effect: form.effect, colors: { primary: form.primary, accent: form.accent } };
    if (!body.name) { setNotice("Give your companion a name first."); setBusy(false); return; }
    const r = await godPost<Companion>("v1/companions", body, true);
    setBusy(false);
    if (!r.live || !r.data) { setNotice(r.error || "Could not create companion."); return; }
    setMine((xs) => [r.data!, ...xs]); setSelected(r.data); setChat([]);
    setNotice(`${r.data.name} saved to your account and Universe Library. Chat or talk below — ${r.data.name} remembers.`);
  }

  async function sendChat() {
    if (!msg.trim() || !isMine(selected)) return;
    const text = msg.trim(); setMsg("");
    setChat((xs) => [...xs, { role: "user", content: text }]); setState("thinking");
    const r = await godPost<{ reply: string; companion: Companion }>(
      `v1/companions/${selected.id}/chat`, { message: text }, true);
    if (!r.live || !r.data) { setState("idle"); setNotice(r.error || "Chat failed."); return; }
    setChat((xs) => [...xs, { role: "companion", content: r.data!.reply }]);
    setSelected(r.data.companion);
    setMine((xs) => xs.map((x) => (x.id === r.data!.companion.id ? r.data!.companion : x)));
    setState("speaking"); setTimeout(() => setState("idle"), 2500);
  }

  const talk = () => {
    if (!isMine(selected)) { setNotice("Create/save this companion first, then talk to them."); return; }
    dispatchEvent(new CustomEvent("magic:talk", { detail: { agentName: selected.name, companionId: selected.id } }));
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-sm text-slate-300">
          Pick a companion or build your own — name, personality, voice, signature effect and 3D form.
          Drag to orbit, scroll to zoom. Chat or <b>talk voice-to-voice</b>; your companion remembers
          your conversations and lives in your <Link className="text-fuchsia-300 underline" href="/universe">Universe Library</Link>.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {catalog ? catalog.tier_note : "Loading…"} Your avatar assistant keeps a realistic cinematic look; other companions are stylized real-time 3D, not rigged photoreal.
          {catalog && !catalog.unlocked && <> You can preview below — creating needs Creator/trial. <Link className="text-fuchsia-300 underline" href="/pricing">See plans</Link></>}
        </p>
      </div>
      {notice && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">{notice}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {selected && (selected.name === "Gody"
            ? <GodyRealistic state={state} height={340} variant="portrait" />
            : <Companion3D name={selected.name} form={selected.form} effect={selected.effect}
                colors={selected.colors} state={state} />)}
          <div className="galaxy-panel p-4">
            <h2 className="font-bold text-white">{displayName(selected?.name)}</h2>
            <p className="text-sm text-slate-400">
              {selected && "tagline" in selected ? cleanCopy(selected.tagline) : isMine(selected) ? `Remembers ${(selected as Companion).memory_count ?? 0} messages` : ""}
              {selected && <> · {selected.personality} · voice {selected.voice} · {selected.effect} effect</>}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {!isMine(selected)
                ? <button className="btn-primary min-h-[48px]" disabled={busy} onClick={() => selected && create(selected as Preset)}>
                    {busy ? "Creating…" : `Create ${displayName(selected?.name)} as mine`}</button>
                : <button className="btn-primary min-h-[48px]" onClick={talk}>🎙️ Talk to {displayName(selected.name)}</button>}
            </div>
            {isMine(selected) && (
              <>
                <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
                  {(chat.length ? chat : selected.memory ?? []).map((t, i) => (
                    <p key={i} className={`rounded-lg p-2 text-sm ${t.role === "user" ? "bg-white/5 text-slate-200" : "bg-violet-500/15 text-white"}`}>
                      <b>{t.role === "user" ? "You" : displayName(selected.name)}:</b> {t.content}
                    </p>))}
                  {!chat.length && !(selected.memory?.length) && <p className="text-sm text-slate-400">Say hello — {displayName(selected.name)} will remember this conversation.</p>}
                </div>
                <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); void sendChat(); }}>
                  <input className="input min-h-[48px] flex-1" value={msg} onChange={(e) => setMsg(e.target.value)}
                    placeholder={`Chat with ${displayName(selected.name)}…`} aria-label="Companion chat message" />
                  <button className="btn-primary min-h-[48px]" type="submit" disabled={state === "thinking"}>Send</button>
                </form>
              </>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <section>
            <h2 className="text-lg font-bold text-white">Companion gallery</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {(catalog?.companions ?? []).map((p) => (
                <button key={p.id} onClick={() => { setSelected(p); setChat([]); }}
                  className={`galaxy-panel p-4 text-left ${selected?.id === p.id ? "ring-2 ring-fuchsia-400" : ""}`}>
                  {p.name === "Gody" && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <span aria-hidden className="text-4xl">🪐</span>
                  )}
                  <p className="font-bold text-white">{displayName(p.name)} <span className="badge badge-violet ml-1">{p.name === "Gody" ? "realistic" : p.role}</span></p>
                  <p className="mt-1 text-sm text-slate-300">{cleanCopy(p.tagline)}</p>
                  <p className="mt-1 text-xs text-slate-500">{p.form} · {p.personality} · {p.effect}</p>
                </button>
              ))}
            </div>
          </section>

          {mine.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-white">Your companions</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {mine.map((c) => (
                  <button key={c.id} className="btn-ghost min-h-[48px]"
                    onClick={() => { setSelected(c); setChat(c.memory ?? []); }}>
                    {c.name} · {c.memory_count ?? 0} memories
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="galaxy-panel p-5">
            <h2 className="text-lg font-bold text-white">Create your own 3D companion</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input className="input min-h-[48px]" placeholder="Name" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} aria-label="Companion name" />
              <select className="input min-h-[48px]" value={form.form} aria-label="3D form"
                onChange={(e) => setForm({ ...form, form: e.target.value })}>
                {(catalog?.forms ?? ["wizard"]).map((f) => <option key={f} value={f}>{f.replace("_", " ")}</option>)}
              </select>
              <select className="input min-h-[48px]" value={form.personality} aria-label="Personality"
                onChange={(e) => setForm({ ...form, personality: e.target.value })}>
                {(catalog?.personalities ?? ["warm"]).map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              <select className="input min-h-[48px]" value={form.voice} aria-label="Voice"
                onChange={(e) => setForm({ ...form, voice: e.target.value })}>
                {(catalog?.voices ?? ["warm-narrator"]).map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              <select className="input min-h-[48px]" value={form.effect} aria-label="Signature effect"
                onChange={(e) => setForm({ ...form, effect: e.target.value })}>
                {(catalog?.effects ?? []).map((f) => <option key={f.id} value={f.id}>{f.name} ({f.tier})</option>)}
              </select>
              <div className="flex items-center gap-3">
                <label className="text-sm text-slate-300">Robe <input type="color" value={form.primary}
                  onChange={(e) => setForm({ ...form, primary: e.target.value })} aria-label="Primary color" /></label>
                <label className="text-sm text-slate-300">Glow <input type="color" value={form.accent}
                  onChange={(e) => setForm({ ...form, accent: e.target.value })} aria-label="Accent color" /></label>
              </div>
            </div>
            <button className="btn-primary mt-4 min-h-[48px]" disabled={busy} onClick={() => create()}>
              {busy ? "Creating…" : "✨ Create my 3D companion"}
            </button>
            <button className="btn-ghost ml-2 min-h-[48px]" onClick={() =>
              setSelected({ id: "preview", name: form.name || "Preview", form: form.form, personality: form.personality,
                voice: form.voice, effect: form.effect, role: "Preview", tagline: "Live preview of your design.",
                colors: { primary: form.primary, accent: form.accent } })}>
              Preview in 3D
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
