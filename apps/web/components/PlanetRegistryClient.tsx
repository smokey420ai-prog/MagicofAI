"use client";

/* Universal planet browser — all 1,000,153 planets inside the app +
 * website (Dec 23, 2026). Mixed galaxy by default (app planet, then
 * movie, then game, then TV…), search/filter/sort/pagination,
 * Surprise Jump, favorites/history continue-exploring. Browsing and
 * previews free; entering counts allowance once; actions cost
 * credits on success; owner free/unlimited. */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Card from "@/components/Card";
import { PlanetVisualOrb } from "@/components/PlanetVisualHero";
import { SKILL_TAXONOMY } from "@/lib/planetPackage";
import {
  PlanetSummary, registryGet, localFavorites, localHistory,
} from "@/lib/planetRegistry";

interface Counts {
  total: number; by_class: Record<string, number>;
  citizens_min: number; honest_method: string;
  composition?: Record<string, unknown>;
}
interface Browse { total: number; page: number; pages: number; planets: PlanetSummary[] }

// All-genres canonical tags (48) + primary genres; filter matches
// primary genre or any canonical tag on the planet.
const GENRE_OPTIONS = [
  "Comedy", "Fantasy", "Sci-Fi", "Horror", "Romance", "Mystery", "Thriller",
  "Action", "Adventure", "Drama", "Musical", "Western", "War", "Historical",
  "Superhero", "Noir", "Cyberpunk", "Steampunk", "Dystopian", "Utopian",
  "Slice of Life", "Sports", "Racing", "Puzzle", "Strategy", "Simulation",
  "RPG", "Shooter", "Platformer", "Survival", "Crafting & Building",
  "Educational", "Documentary & News", "Kids & Family",
  "Adult-Animation Satire", "Cosmic", "Magical", "Detective", "Heist",
  "Spy", "Martial Arts", "Mecha", "Kaiju Friends", "Underwater",
  "Space Opera", "Time Travel", "Parallel Worlds", "Animated Cartoon",
  "Wizard Fantasy", "Robot City", "Mystery Manor", "Platform Quest",
  "Racing Nebula", "Puzzle Temple", "Builder Sandbox", "Boss Challenge",
  "Corporate Hero Satire", "Animated Adventure", "Detective Procedural",
  "Workplace Comedy", "Sitcom Neighborhood", "Space Opera Crew",
  "Newsroom Live", "Music Band Tour", "Image", "Video", "Voice & Audio",
  "Chat & Assistants", "Coding", "Writing", "Games",
];
const CLASSES = [
  { id: "", label: "🌌 Mixed galaxy (1,000,153 base + James additions)" },
  { id: "app_tool", label: "🧰 App / tool planets (250,153)" },
  { id: "movie", label: "🎬 Movie worlds (250,000)" },
  { id: "game", label: "🎮 Game worlds (250,000)" },
  { id: "tv", label: "📺 TV worlds (250,000 · 80,000 cartoon)" },
];

export default function PlanetRegistryClient() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [cls, setCls] = useState("");
  const [skill, setSkill] = useState("");
  const [genre, setGenre] = useState(searchParams.get("genre") || "");
  const [sort, setSort] = useState("mixed");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Browse | null>(null);
  const [busy, setBusy] = useState(false);
  const [favs, setFavs] = useState<string[]>([]);
  const [hist, setHist] = useState<string[]>([]);
  const [surprise, setSurprise] = useState<PlanetSummary | null>(null);

  useEffect(() => {
    registryGet<Counts>("planets/counts").then(setCounts);
    setFavs(localFavorites());
    setHist(localHistory());
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    const params = new URLSearchParams({
      q, cls, skill, genre, sort, page: String(page), page_size: "24",
    });
    const out = await registryGet<Browse>(`planets/browse?${params}`);
    setData(out);
    setBusy(false);
  }, [q, cls, skill, genre, sort, page]);

  useEffect(() => {
    const t = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const jump = async () => {
    const out = await registryGet<{ planet: PlanetSummary }>(
      `planets/surprise?seed=${Date.now()}`);
    if (out?.planet) setSurprise(out.planet);
  };

  return (
    <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 space-y-5">
      <header className="text-center space-y-2">
        <p className="text-4xl" aria-hidden>🪐</p>
        <h1 className="text-3xl font-bold text-white">Planet Registry — every planet inside</h1>
        <p className="text-slate-300 max-w-3xl mx-auto">
          {counts ? `${counts.total.toLocaleString()} planets` : "1,000,153 planets"} in one
          mixed Multiverse: 250,153 app/tool planets + 250,000 movie worlds + 250,000 game
          worlds + 250,000 TV worlds (incl. 80,000 TV Cartoon Planets), all mixed together so the next planet is always a
          different kind. Every planet opens to its own page with its core app/tool first,
          featured cast, 500+ citizens each with their own mini-quest and personal AI
          brain, quests, a mini-game, features and skill moons.
        </p>
        <p className="text-sm text-slate-400">
          Browsing &amp; previews free · entering a new planet counts your monthly planet
          allowance once (revisits/favorites free) · actions inside cost credits shown
          first, charged only on success · no refunds on anything paid · owner free.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <button onClick={jump} className="rounded-full bg-fuchsia-600 px-4 py-2 text-white font-semibold">
            🎲 Surprise Jump preview
          </button>
          <Link href="/network" className="rounded-full bg-indigo-600 px-4 py-2 text-white font-semibold">
            🕸️ Multiverse Network
          </Link>
          <Link href="/multiverse" className="rounded-full bg-slate-700 px-4 py-2 text-white font-semibold">
            🗺️ Galaxy map
          </Link>
          <Link href="/starwire" className="rounded-full bg-slate-700 px-4 py-2 text-white font-semibold">
            📡 Starwire Prime
          </Link>
        </div>
        {surprise && (
          <p className="text-amber-200">
            Surprise planet: <Link className="underline font-semibold" href={surprise.detail_path}>
              {surprise.icon} {surprise.name}</Link> — {surprise.class_label} · {surprise.genre}
            {" "}(preview free; entering counts allowance + 1 credit, owner free)
          </p>
        )}
      </header>

      {(favs.length > 0 || hist.length > 0) && (
        <Card title="Continue exploring" sub="Favorites + history — revisits never consume allowance. Server syncs when signed in; on-device copy is the offline fallback.">
          <div className="flex flex-wrap gap-2">
            {favs.slice(0, 12).map((id) => (
              <Link key={`f${id}`} href={`/planets/${id}`} className="rounded-full bg-amber-500/20 px-3 py-1 text-amber-100 text-sm">⭐ {id}</Link>
            ))}
            {hist.slice(0, 12).map((id) => (
              <Link key={`h${id}`} href={`/planets/${id}`} className="rounded-full bg-slate-700 px-3 py-1 text-slate-100 text-sm">↩ {id}</Link>
            ))}
          </div>
        </Card>
      )}

      <Card title="Search all planets — 1,000,153 base + James-published additions" sub="Name, genre, setting, skill, app/tool — every result opens its full planet page.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-sm text-slate-300">Search
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="wizard, image, racing, cooking…"
              className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white" />
          </label>
          <label className="text-sm text-slate-300">Planet kind
            <select value={cls} onChange={(e) => { setCls(e.target.value); setPage(1); }}
              className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white">
              {CLASSES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-300">Skill moon
            <select value={skill} onChange={(e) => { setSkill(e.target.value); setPage(1); }}
              className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white">
              <option value="">Any of 80 skills</option>
              {SKILL_TAXONOMY.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-300">Genre / collection
            <select value={genre} onChange={(e) => { setGenre(e.target.value); setPage(1); }}
              className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white">
              <option value="">All genres</option>
              <option value="TV Cartoon Planets">🎨📺 TV Cartoon Planets (80,000)</option>
              <option value="Horror Planets">🌑 Horror Planets (26,000 · scary, opt-in)</option>
              {GENRE_OPTIONS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-300">Sort
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}
              className="mt-1 w-full rounded-lg bg-slate-800 px-3 py-2 text-white">
              <option value="mixed">Mixed galaxy (different kind each step)</option>
              <option value="index">Registry order</option>
              <option value="name">Name A–Z</option>
            </select>
          </label>
        </div>
        <p className="mt-3 text-sm text-slate-400" role="status">
          {busy ? "Scanning the registry…" : data
            ? `${data.total.toLocaleString()} planets match · page ${data.page} of ${data.pages.toLocaleString()}`
            : "Registry unreachable right now — your account, credits and creations are safe; try again in a moment."}
        </p>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(data?.planets ?? []).map((p) => (
          <article key={p.id} className="glass epic-card p-4 space-y-2"
            style={{ borderTop: `3px solid hsl(${p.hue} 80% 65%)` }}>
            <div className="flex items-start gap-3">
              <PlanetVisualOrb planet={{
                id: p.id, name: p.name, cls: p.cls, genre: p.genre,
                setting: p.setting, subcollection: p.subcollection,
                cartoon_family: p.cartoon_family,
                horror_family: p.horror_family, art_style: p.art_style,
                hue: p.hue, genre_tags: p.genre_tags,
              }} size={64} />
              <div className="min-w-0">
                <p className="text-xs text-slate-400">{p.icon} {p.class_label} · {p.id} · {p.population.citizens_label} citizens</p>
                <h2 className="text-lg font-semibold text-white">
                  <Link href={p.detail_path} className="hover:underline">{p.name}</Link>
                </h2>
              </div>
            </div>
            <p className="text-sm text-slate-300">{p.subcollection === "Horror Planets" ? `🌑 ${p.horror_family} · ${p.content_rating} · ` : p.subcollection ? `🎨📺 ${p.cartoon_family} · ` : ""}{p.genre} · {p.setting}</p>
            <p className="text-sm text-slate-400 line-clamp-3">{p.flavor}</p>
            <p className="text-xs text-slate-400">
              Core first: {p.core.label}
              {p.runs_inside ? " · runs/opens inside" : p.subtype === "directory" ? " · official launch + in-app equivalent" : ""}
            </p>
            <div className="flex flex-wrap gap-1">
              {p.skill_labels.slice(0, 4).map((s) => (
                <span key={s} className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-xs text-indigo-100">{s}</span>
              ))}
            </div>
            <Link href={p.detail_path}
              className="inline-block rounded-full bg-fuchsia-600 px-3 py-1.5 text-sm font-semibold text-white">
              Open planet page →
            </Link>
            <p className="text-[11px] text-slate-400">
              {(p.genre_tags ?? []).slice(0, 4).join(" · ")}
              {p.difficulty ? ` · ⚔️ ${p.difficulty.tier}` : ""}
            </p>
            <p className="text-[11px] text-slate-500">Fingerprint {p.fingerprint} · {p.origin}</p>
          </article>
        ))}
      </div>

      <nav className="flex items-center justify-center gap-3" aria-label="Planet pages">
        <button disabled={page <= 1 || busy} onClick={() => setPage(page - 1)}
          className="rounded-full bg-slate-700 px-4 py-2 text-white disabled:opacity-40">← Previous</button>
        <span className="text-slate-300 text-sm">Page {page}{data ? ` / ${data.pages.toLocaleString()}` : ""}</span>
        <button disabled={busy || (data ? page >= data.pages : true)} onClick={() => setPage(page + 1)}
          className="rounded-full bg-slate-700 px-4 py-2 text-white disabled:opacity-40">Next →</button>
      </nav>

      <Card title="How all planets live inside — 1,000,153 base + James additions" sub="Bigger database + more systems, free/cloud — no paid servers.">
        <p className="text-sm text-slate-300">
          App/tool planets are 49,725 stored verified directory entries in sharded catalog
          datasets + 428 in-app catalog + 200,000 original generated AI app worlds (coined
          names, real in-app cores, never invented external apps); movie/game/TV planets are deterministic
          seed-addressable worlds with handcrafted flagships inside the same counts.
          Deep detail (cast, citizens, brains, quests, mini-games) regenerates from each
          planet&apos;s seed, so billions of citizen rows are never stored and no planet is
          falsely claimed hand-authored. Your favorites, history, quest progress,
          friendships and home galaxy sync to the server database; money/ownership are
          always server-authoritative. See the <Link href="/network" className="underline">Multiverse
          Network</Link> for the database map, routes and events.
        </p>
      </Card>
    </main>
  );
}
