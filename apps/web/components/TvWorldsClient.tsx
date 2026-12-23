"use client";
/* TV-Show Worlds — 50,000 original episodic planets (Dec 23, 2026
 * 5:45 PM EST, James: "another 50,000 planets of similar TV shows").
 * New total target 200,000 = 50k apps/tools + 50k movie + 50k game
 * + 50k TV. General TV genre archetypes only — NO show titles,
 * character names/likenesses/costumes, catchphrases, logos, episode
 * plots/scenes or music in UI. Corporate-hero satire flagship is
 * family-safe (fame/sponsors/PR vs real heroism, no gore/adult).
 * Generator: 25 genres x 20 settings x 10 tones x 10 eras = 50,000
 * distinct seed-addressable episodic worlds. Honest: generated
 * catalog + handcrafted flagships, not 50,000 handcrafted shows. */
import Link from "next/link";
import { useMemo, useState } from "react";
import Card from "@/components/Card";
import PlanetCast from "@/components/PlanetCast";
import PlanetPackagePanel from "@/components/PlanetPackagePanel";
import PlanetQuestLayer from "@/components/PlanetQuestLayer";

export const TV_GENRES = [
  "Corporate Hero Satire", "Superhero Academy", "Space Opera Crew", "Fantasy Epic Kingdom",
  "Detective Procedural", "Hospital Heroes", "Courtroom Drama", "Workplace Comedy",
  "Sitcom Neighborhood", "Animated Adventure", "Teen Academy", "Cooking Competition",
  "Reality Challenge Island", "Survival Island", "Western Town", "Spy Agency",
  "Time Travel Team", "Mild Mystery Anthology", "Family Saga", "Sports Team Season",
  "Music Band Tour", "Newsroom Live", "Science Lab Squad", "Mystery Small Town", "Villain-of-the-Week",
];
const SETTINGS = [
  "Skyline City", "Orbital Station", "Enchanted Capital", "Harbor Town", "Desert Outpost",
  "Neon District", "Village Green", "Castle Academy", "Undersea Dome", "Mountain Lodge",
  "Candy Suburb", "Robot Borough", "Jungle Temple Town", "Floating Islands", "Crystal Metropolis",
  "Old West Main Street", "Spy Headquarters", "Cooking Arena", "Stadium City", "News Tower",
];
const TONES = ["Heartwarming", "Witty", "Epic", "Cozy", "Thrilling", "Silly", "Mysterious", "Heroic", "Dreamy", "Feel-Good"];
const ERAS = ["Present Day", "Near Future", "Far Future", "Victorian Brass", "Medieval Magic", "Retro 80s Glow", "Ancient Mythic", "Wild Frontier", "Space Age", "Timeless Storybook"];
const CORES = [
  { name: "Episode Maker (Starframe Cinema)", href: "/videos" },
  { name: "Script & Story Studio (Inkstar Canvas)", href: "/workbench" },
  { name: "Character Creator (Avatar Creator)", href: "/avatar-creator" },
  { name: "Theme Song Studio (Nebula Songforge)", href: "/music" },
  { name: "Fan Theory & Trivia (Magic Search)", href: "/search" },
  { name: "Watch-Party & Quest Hub (Starquest)", href: "/starquest" },
];
const FLAGSHIPS = [
  { name: "Fameforge Heroes", genre: "Corporate Hero Satire", blurb: "A sponsor-covered hero team learns real heroism beats camera angles. Family-safe fame/PR satire: rescue first, photos later.", cast: "Captain Spotlight (reformed showboat), Vera Verity (truth-teller PR chief), Kid Comet, Grandma Granite, Sponsor-bot Sponny" },
  { name: "Starlight Academy Class", genre: "Superhero Academy", blurb: "Teen heroes-in-training, power-control classes, friendship tournaments.", cast: "Headmistress Nova, Pip Powers, Zara Zoom, Professor Calm" },
  { name: "The Long Voyage Crew", genre: "Space Opera Crew", blurb: "A starship family explores one new planet per episode.", cast: "Captain Reyes, Engineer Bolt, Doctor Lumen, Ensign Sprout" },
  { name: "Bramble & Clue Detectives", genre: "Detective Procedural", blurb: "Cozy mysteries solved with kindness and magnifying glasses.", cast: "Detective Bramble, Officer Clue, Madame Map" },
  { name: "Moonberry Diner", genre: "Sitcom Neighborhood", blurb: "The whole neighborhood eats, laughs and solves life at one diner.", cast: "Chef Moonberry, Twins Pip & Pop, Old Man Comet" },
  { name: "Golden Whisk Arena", genre: "Cooking Competition", blurb: "Friendly cooking battles, secret ingredients, zero humiliation.", cast: "Judge Saffron, Host Basil, Contestant Roux" },
  { name: "Clockwork Agents", genre: "Spy Agency", blurb: "Gadget kids foil silly villain schemes each episode.", cast: "Agent Tick, Agent Tock, Director Gearheart" },
  { name: "Harmony High Band", genre: "Music Band Tour", blurb: "A school band tours galaxies, one song and one lesson per town.", cast: "Lead singer Lyra, Drummer Boomer, Manager Melody" },
];

export type TvWorld = { index: number; name: string; genre: string; setting: string; tone: string; era: string; core: (typeof CORES)[number]; seasonArc: string };
export function tvWorld(index: number): TvWorld {
  const genre = TV_GENRES[index % 25];
  const setting = SETTINGS[Math.floor(index / 25) % 20];
  const tone = TONES[Math.floor(index / 500) % 10];
  const era = ERAS[Math.floor(index / 5000) % 10];
  return {
    index, genre, setting, tone, era,
    name: `${setting} ${genre.split(" ").slice(-1)[0]} World #${(index + 1).toLocaleString()}`,
    core: CORES[index % CORES.length],
    seasonArc: `Season arc: ${tone.toLowerCase()} ${genre.toLowerCase()} in ${era.toLowerCase()} ${setting} — pilot quest, 8 episode quests, mid-season twist, season finale + cliffhanger hook. New season rotates rivals and festivals.`,
  };
}

export default function TvWorldsClient() {
  const [genre, setGenre] = useState("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<TvWorld | null>(null);
  const [episodeDone, setEpisodeDone] = useState<string[]>([]);
  const filtered = useMemo(() => {
    const out: TvWorld[] = [];
    for (let i = 0; i < 50000 && out.length < 2400; i++) {
      const w = tvWorld(i);
      if (genre !== "All" && w.genre !== genre) continue;
      if (query && !`${w.name} ${w.genre} ${w.setting}`.toLowerCase().includes(query.toLowerCase())) continue;
      out.push(w);
    }
    return out;
  }, [genre, query]);
  const pageItems = filtered.slice(page * 24, page * 24 + 24);
  const episodes = ["Pilot: Arrival", "Episode 2: First Challenge", "Episode 3: Rival Appears", "Episode 4: Team Trouble", "Episode 5: Festival Special", "Episode 6: Secret Revealed", "Episode 7: The Big Test", "Episode 8: Cliffhanger", "Season Finale: Heart of the Show"];

  return (
    <div className="space-y-4">
      <Card title="📺 TV-Show Worlds — 50,000 episodic planets">
        <p className="text-sm text-slate-300">
          The universe grows to <b className="text-white">200,000 planets</b>: 50,153 apps/tools + 50,000
          movie worlds + 50,000 game planets + <b className="text-white">50,000 TV-show worlds</b>. Each TV
          planet is an original episodic world — ensemble cast, season arc, episode quests, mini-games,
          500+ citizens, living homes/families — with a usable creator core first (episode maker, script
          studio, character creator). Similar show <i>spirit</i>, never copied shows, characters or plots.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {FLAGSHIPS.map((f) => (
            <article key={f.name} className="rounded-3xl border border-fuchsia-300/25 bg-fuchsia-500/5 p-3">
              <p className="text-sm font-black text-white">⭐ {f.name}</p>
              <p className="text-[11px] font-bold text-fuchsia-300">{f.genre} · featured flagship</p>
              <p className="mt-1 text-xs text-slate-300">{f.blurb}</p>
              <p className="mt-1 text-[11px] text-slate-400">Cast: {f.cast}</p>
            </article>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }}
            placeholder="Search TV worlds, genres, settings…" aria-label="Search TV worlds"
            className="min-h-[48px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" />
          <select value={genre} onChange={(e) => { setGenre(e.target.value); setPage(0); }} aria-label="Filter by TV genre"
            className="min-h-[48px] rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white">
            <option>All</option>
            {TV_GENRES.map((g) => <option key={g}>{g}</option>)}
          </select>
          <button type="button" onClick={() => setSelected(tvWorld(Math.floor(Math.random() * 50000)))}
            className="btn-primary min-h-[48px] px-4 text-sm font-bold">🎲 Random episode world</button>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {pageItems.map((w) => (
            <button key={w.index} type="button" onClick={() => setSelected(w)}
              className="rounded-3xl border border-white/10 bg-white/5 p-3 text-left transition hover:border-fuchsia-300/40">
              <p className="text-sm font-bold text-white">📺 {w.name}</p>
              <p className="mt-0.5 text-[11px] text-slate-300">{w.genre} · {w.tone} · {w.era} · {w.setting}</p>
              <p className="mt-1 text-[11px] text-emerald-300">Core first: {w.core.name} · cast + episode quests + mini-game on top · 500+ citizens</p>
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="btn-ghost min-h-[44px] px-4 text-sm disabled:opacity-40">← Prev</button>
          <span className="text-xs text-slate-300">Cluster page {page + 1} · {filtered.length.toLocaleString()} shown of 50,000 (lazy clusters, never render all)</span>
          <button type="button" disabled={(page + 1) * 24 >= filtered.length} onClick={() => setPage(page + 1)} className="btn-ghost min-h-[44px] px-4 text-sm disabled:opacity-40">Next →</button>
        </div>
      </Card>
      {selected && (
        <Card title={`📺 ${selected.name}`}>
          <p className="text-sm text-slate-300">{selected.seasonArc}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={selected.core.href} className="btn-primary inline-flex min-h-[52px] items-center px-4 text-sm font-bold">
              ▶ Use core now: {selected.core.name}
            </Link>
            <Link href="/videos" className="btn-ghost inline-flex min-h-[52px] items-center px-4 text-sm">
              🎬 Create your own episode — publish 90/10
            </Link>
          </div>
          <p className="mt-3 text-sm font-black text-white">🎞️ Season quest chain (solo or team)</p>
          <ol className="mt-2 grid gap-2 sm:grid-cols-3">
            {episodes.map((ep) => {
              const key = `${selected.index}:${ep}`;
              const done = episodeDone.includes(key);
              return (
                <li key={ep}>
                  <button type="button" aria-pressed={done}
                    onClick={() => setEpisodeDone(done ? episodeDone : [...episodeDone, key])}
                    className={`min-h-[52px] w-full rounded-2xl border px-3 text-left text-xs font-semibold ${done ? "border-emerald-300/40 bg-emerald-500/15 text-emerald-100" : "border-white/10 bg-white/5 text-slate-100"}`}>
                    {done ? "✓ " : "▶ "}{ep}
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="mt-4"><PlanetCast planet={selected.name} galaxy={selected.genre} featured /></div>
          <PlanetPackagePanel cls="tv" name={selected.name} genre={selected.genre}
            setting={`${selected.era} ${selected.setting}`} coreLabel={selected.core.name} />
          <div className="mt-4"><PlanetQuestLayer planet={selected.name} galaxy={selected.genre} /></div>
          <p className="mt-3 text-[11px] text-slate-400">
            Reruns/new seasons rotate rivals, festivals and episode quests. CGI episode cutscenes via
            Starframe Cinema. Watch-party rooms + fan theory board via core tools. Mild mystery worlds
            stay family-safe; no gore, humiliation or adult content. Planet allowance + credits apply;
            owner/Multiverse all 200,000 planets, owner free.
          </p>
        </Card>
      )}
    </div>
  );
}
