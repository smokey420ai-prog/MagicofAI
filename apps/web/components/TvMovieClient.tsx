"use client";
import { useEffect, useState } from "react";
import { godGet, godPost } from "@/lib/god";

interface Pkg { title: string; logline?: string; cast?: { name: string; role: string; description: string }[];
  structure?: unknown[]; scenes?: { scene: number; heading: string; action: string; dialogue: string }[];
  script?: string; trailer?: { teaser_script: string; tagline: string; duration_s: number };
  storyboard?: { scene: number; caption: string; image_url: string; provider: string }[]; limit_note?: string }
interface Project { id: string; kind: string; title: string; package: Pkg; limit_note: string }

export default function TvMovieClient({ defaultKind = "tv" }: { defaultKind?: "tv" | "movie" }) {
  const [kind, setKind] = useState<"tv" | "movie">(defaultKind);
  const [idea, setIdea] = useState("");
  const [genre, setGenre] = useState("sci-fi fantasy");
  const [tone, setTone] = useState("epic");
  const [episodes, setEpisodes] = useState(6);
  const [projects, setProjects] = useState<Project[]>([]);
  const [current, setCurrent] = useState<Project | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [audio, setAudio] = useState("");

  const load = async () => {
    const r = await godGet<{ projects: Project[] }>("v1/tv-movie/projects", true);
    if (r.live && r.data) setProjects(r.data.projects);
  };
  useEffect(() => { void load(); }, []);

  async function generate() {
    if (idea.trim().length < 3) { setNotice("Give your show/movie an idea first."); return; }
    setBusy(true); setNotice(""); setAudio("");
    const r = await godPost<Project>("v1/tv-movie/generate",
      { kind, idea: idea.trim(), genre, tone, episodes, storyboard_panels: 6 }, true);
    setBusy(false);
    if (!r.live || !r.data) { setNotice(r.error || "Generation failed."); return; }
    setCurrent(r.data); setProjects((xs) => [r.data!, ...xs]);
    setNotice(`${r.data.title} saved to your Universe Library — script, storyboard, cast, structure and trailer package ready.`);
  }

  async function voiceover(part: string) {
    if (!current) return; setBusy(true);
    const r = await godPost<{ audio_b64: string | null; detail?: string }>(
      `v1/tv-movie/projects/${current.id}/voiceover`, { part }, true);
    setBusy(false);
    if (!r.live || !r.data) { setNotice(r.error || "Voiceover failed."); return; }
    if (r.data.audio_b64) setAudio(`data:audio/mpeg;base64,${r.data.audio_b64}`);
    else setNotice(r.data.detail || "Cloud voice unavailable — browser Talk button can read it aloud.");
  }

  async function exportPkg() {
    if (!current) return;
    const r = await godGet<unknown>(`v1/tv-movie/projects/${current.id}/export`, true);
    const blob = new Blob([JSON.stringify(r.data ?? current, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${current.title.replace(/\W+/g, "-").toLowerCase()}-package.json`;
    a.click(); URL.revokeObjectURL(a.href);
  }

  const pkg = current?.package;
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-sm text-slate-300">
          Idea → title, logline, cast, {kind === "tv" ? "season/episode structure" : "acts & scenes"},
          full script, storyboard images, voiceover audio and a trailer package — saved to your Universe.
          Use the 🎙️ Talk button (bottom right) to voice-control ideas here too.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Honest limit: script + storyboard + audio production package. Persistent full video
          rendering is labeled — no rendered video is claimed. Creator/trial full, owner unlimited.
        </p>
      </div>
      {notice && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">{notice}</p>}

      <section className="galaxy-panel p-5">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="TV or movie">
          <button className={kind === "tv" ? "btn-primary min-h-[48px]" : "btn-ghost min-h-[48px]"} onClick={() => setKind("tv")}>📺 TV Show Maker</button>
          <button className={kind === "movie" ? "btn-primary min-h-[48px]" : "btn-ghost min-h-[48px]"} onClick={() => setKind("movie")}>🎬 Movie Maker</button>
        </div>
        <textarea className="input mt-3 min-h-[96px] w-full" value={idea} onChange={(e) => setIdea(e.target.value)}
          placeholder={kind === "tv" ? "Your show idea — e.g. a wizard and dragon crew deliver wishes across the galaxy, one planet per episode"
                                     : "Your movie idea — e.g. a young star-mapper steals a dragon to save her dying sun"}
          aria-label="Show or movie idea" />
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <input className="input min-h-[48px]" value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Genre" placeholder="Genre" />
          <input className="input min-h-[48px]" value={tone} onChange={(e) => setTone(e.target.value)} aria-label="Tone" placeholder="Tone" />
          {kind === "tv" && <label className="flex items-center gap-2 text-sm text-slate-300">Episodes
            <input type="number" min={1} max={12} className="input min-h-[48px] w-24" value={episodes}
              onChange={(e) => setEpisodes(Number(e.target.value))} aria-label="Episode count" /></label>}
        </div>
        <button className="btn-primary mt-4 min-h-[48px]" disabled={busy} onClick={generate}>
          {busy ? "Creating your package…" : kind === "tv" ? "📺 Create my TV show" : "🎬 Create my movie"}
        </button>
      </section>

      {projects.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-white">Your shows &amp; movies</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {projects.map((p) => (
              <button key={p.id} className="btn-ghost min-h-[48px]" onClick={() => setCurrent(p)}>
                {p.kind === "movie" ? "🎬" : "📺"} {p.title}
              </button>))}
          </div>
        </section>
      )}

      {current && pkg && (
        <section className="space-y-5">
          <div className="galaxy-panel p-5">
            <h2 className="text-2xl font-bold text-white">{pkg.title}</h2>
            <p className="mt-1 text-slate-300">{pkg.logline}</p>
            {pkg.trailer && <p className="mt-2 text-sm text-fuchsia-200">Trailer ({pkg.trailer.duration_s}s): “{pkg.trailer.teaser_script}” — {pkg.trailer.tagline}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-primary min-h-[48px]" disabled={busy} onClick={() => voiceover("trailer")}>🎙️ Trailer voiceover</button>
              <button className="btn-ghost min-h-[48px]" disabled={busy} onClick={() => voiceover("dialogue")}>🎭 Dialogue audio</button>
              <button className="btn-ghost min-h-[48px]" onClick={exportPkg}>⬇ Export package</button>
            </div>
            {audio && <audio className="mt-3 w-full" controls src={audio} />}
          </div>

          {!!pkg.storyboard?.length && (
            <div>
              <h3 className="text-lg font-bold text-white">Storyboard</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {pkg.storyboard.map((f) => (
                  <figure key={f.scene} className="galaxy-panel overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.image_url} alt={`Scene ${f.scene} storyboard`} className="aspect-video w-full object-cover" loading="lazy" />
                    <figcaption className="p-3 text-xs text-slate-300">Scene {f.scene}: {f.caption}<span className="block text-slate-500">{f.provider}</span></figcaption>
                  </figure>))}
              </div>
            </div>
          )}

          {!!pkg.cast?.length && (
            <div className="galaxy-panel p-5">
              <h3 className="font-bold text-white">Cast</h3>
              <ul className="mt-2 space-y-1 text-sm text-slate-300">
                {pkg.cast.map((c) => <li key={c.name}><b className="text-white">{c.name}</b> — {c.role}: {c.description}</li>)}
              </ul>
            </div>
          )}
          {!!pkg.structure?.length && (
            <div className="galaxy-panel p-5">
              <h3 className="font-bold text-white">{current.kind === "movie" ? "Acts" : "Season & episodes"}</h3>
              <pre className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{JSON.stringify(pkg.structure, null, 2)}</pre>
            </div>
          )}
          {pkg.script && (
            <div className="galaxy-panel p-5">
              <h3 className="font-bold text-white">Script</h3>
              <pre className="mt-2 max-h-[480px] overflow-y-auto whitespace-pre-wrap text-sm text-slate-200">{pkg.script}</pre>
            </div>
          )}
          <p className="text-xs text-slate-500">{current.limit_note}</p>
        </section>
      )}
    </div>
  );
}
