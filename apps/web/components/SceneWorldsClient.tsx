"use client";
/* 500,000 Scene Worlds (v27 expansion Dec 23, 2026 11:29 PM EST —
 * James: "add another 800,000 Planets").
 * TOTAL: 1,000,153 base planets = 250,153 apps/tools + 250,000
 * movie-scene + 250,000 game + 250,000 TV (plus James-published
 * additions); scene catalog below is the movie/game slice.
 * Expansion range (index >= 50,000) gains region + epithet dimensions
 * mirroring the API registry exactly, so names match planet pages;
 * original 50,000 per class unchanged.
 * HONEST METHOD: deterministic procedural generators. Every world is
 * seed-addressable (index 0–249,999 per class) and distinct by
 * construction (mixed-radix combination of genre × setting × era ×
 * mood × objective × cast × quest × mini-game × core app). Flagship
 * handcrafted worlds live in MoviePlanetsClient / Starquest; these
 * are generated variants, never claimed handcrafted.
 * COPYRIGHT-SAFE: general scene archetypes only, original names/
 * characters/quests/art. No film/game titles, characters, plots,
 * levels, assets or music in UI.
 * ON TOP OF THE CORE: each world wraps a usable Magic of AI Multiverse app/tool
 * core linked FIRST; scene + cast + quest + mini-game are the bonus
 * layer, core never gated by game completion. */
import { useMemo, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import PlanetCast from "@/components/PlanetCast";
import PlanetPackagePanel from "@/components/PlanetPackagePanel";
import PlanetQuestLayer from "@/components/PlanetQuestLayer";

export const MOVIE_WORLD_COUNT = 250000;
export const GAME_WORLD_COUNT = 250000;
export const TV_WORLD_COUNT = 250000;
export const APP_TOOL_PLANETS = 250153;
export const TOTAL_PLANETS = APP_TOOL_PLANETS + MOVIE_WORLD_COUNT + GAME_WORLD_COUNT + TV_WORLD_COUNT;
const EXPANSION_REGIONS = ["Ember Reach", "Aurora Shallows", "Cinder Vale", "Moonberry Coast", "Crystal Steppe", "Harbor of Echoes", "Willow Deep", "Saffron Dunes", "Onyx Highlands", "Lantern Marsh", "Prism Falls", "Meadow of Bells", "Tempest Shelf", "Lagoon of Stars", "Marble Wilds", "Copper Canyon", "Velvet Tundra", "Summit of Songs", "Glimmer Fen", "Harborlight Bay"];
const EXPANSION_EPITHETS = ["Reborn", "Uncharted", "Golden Hour", "Second Dawn", "Hidden Chapter", "Festival Season", "Deep Season", "Starfall Edition", "New Frontier", "Echo Season"];
export function isHorrorIndex(i: number): boolean {
  return i >= 50000 && (i - 50000) % 20 === 7;
}
export function expansionSuffix(i: number): { region: string; epithet: string; suffix: string } {
  if (i < 50000) return { region: "", epithet: "", suffix: "" };
  const block = Math.floor(i / 50000);
  const region = EXPANSION_REGIONS[(Math.floor(i / 20) + block * 7) % 20];
  const epithet = EXPANSION_EPITHETS[(Math.floor(i / 500) + block * 3) % 10];
  return { region, epithet, suffix: ` — ${region} (${epithet})` };
}

const CORES = [
  { label: "Nebula Songforge — music maker", href: "/music" },
  { label: "Starframe Cinema — video maker", href: "/videos" },
  { label: "Lunachapter Tales — audiobooks", href: "/audiobooks" },
  { label: "Nebula Canvas — image maker", href: "/images" },
  { label: "Echo Orbit — voice & podcast", href: "/audio" },
  { label: "Galaxy Workbench — writing/slides/data/code", href: "/workbench" },
  { label: "Heartlight Haven — companions & avatars", href: "/haven" },
  { label: "Mirrorforge — similar-app planets", href: "/mirrorforge" },
  { label: "AI Search — cited research", href: "/search" },
  { label: "Wonder Tools — real utilities", href: "/real-tools" },
  { label: "Maker Constellation — 154 makers", href: "/makers" },
  { label: "Starquest Nexus — center galaxy game", href: "/starquest" },
];
const NAME_A = ["Velvet", "Amber", "Crimson", "Silent", "Golden", "Midnight", "Crystal", "Ember", "Willow", "Harbor", "Saffron", "Onyx", "Meadow", "Tempest", "Lantern", "Marble", "Cinder", "Lagoon", "Summit", "Willow"];
const NAME_B = ["Harbor", "Kingdom", "Station", "Garden", "Citadel", "Lagoon", "Theatre", "Observatory", "Market", "Sanctum", "Crossing", "Atelier", "Bazaar", "Monastery", "Lighthouse", "Arcade", "Conservatory", "Outpost", "Palace", "Workshop"];
const CAST_A = ["Luma", "Pip", "Fern", "Nova", "Miri", "Sef", "Juno", "Willa", "Coral", "Ines", "Starla", "Velvet", "Sprocket", "Fenn", "Reyes", "Mirage", "Boulder", "Fizz", "Tide", "Carlo"];
const CAST_B = ["the Guide", "the Keeper", "the Scout", "the Maker", "the Storyteller", "the Guardian", "the Tutor", "the Rival", "the Healer", "the Cartographer"];
const VOICES = ["warm and wise", "bright and quick", "calm and brave", "playful", "regal and kind", "dry and clever", "soft echo", "bold and warm"];

// Movie-scene dimensions: 20 genres × 25 settings × 10 eras × 10 moods = 50,000 cores, × 20 regions × 10 epithets in expansion range = 250,000
const M_GENRES = ["Space Opera", "Wizard Fantasy", "Dino Adventure", "Superhero", "Pirate Seas", "Desert Epic", "Neon Cyber", "Friendly Haunted", "Candy Wonder", "Undersea", "Jungle Temple", "Wild West", "Spy Thriller", "Robot City", "Fairy Tale", "Heist Caper", "Musical", "Mystery Manor", "Kaiju-Sized Friends", "Time Voyage"];
const M_SETTINGS = ["floating castle", "jungle island", "skyline rooftops", "treasure archipelago", "dune sea", "rain district", "candle manor", "lollipop forest", "pearl towers", "vine temple", "frontier town", "volcano lounge", "brass tramways", "talking forest", "station cantina", "impossible theatre", "moonlit harbor", "crystal caverns", "sky pirate docks", "enchanted library", "volcano bakery", "floating market", "clockwork city", "aurora tundra", "coral palace"];
const M_ERAS = ["ancient", "medieval", "clockwork", "golden-age", "retro-future", "near-future", "far-future", "timeless", "dreamtime", "new-dawn"];
const M_MOODS = ["wondrous", "cozy", "thrilling", "mysterious", "joyful", "bittersweet", "mischievous", "heroic", "dreamy", "festive"];
const M_OBJECTIVES = ["recover the lost star-crystals", "guide the lost ones home", "restore the signal moons", "share the treasure with every port", "broker peace between rival crews", "deliver the memory parcel", "throw the celebration of the century", "melt the sour spell with a song", "sing the reef back to brightness", "solve the sun-dial chambers"];

// Game-scene dimensions: 20 genres × 25 biomes × 10 mechanics × 10 challenges = 50,000 cores, × regions/epithets in expansion = 250,000
const G_GENRES = ["Platform Quest", "Racing Nebula", "Puzzle Temple", "Tower Defense Garden", "Rhythm Arena", "Stealth Garden", "Builder Sandbox", "Rogue-Lite Delve", "Kart Carnival", "Fishing Odyssey", "Farm Galaxy", "Dungeon Delve", "Space Shooter", "Word Wizardry", "Memory Maze", "Cooking Chaos", "Pet Paradise", "City Builder", "Treasure Hunt", "Boss Challenge"];
const G_BIOMES = ["crystal caverns", "mushroom forest", "lava bakery", "ice palace", "desert ruins", "sky islands", "coral reef", "haunted library", "candy canyon", "robot factory", "bamboo grove", "pirate cove", "moon base", "enchanted swamp", "volcano spa", "cloud kingdom", "gem mines", "sakura valley", "storm coast", "honeycomb hive", "mirror desert", "aurora fields", "toyshop attic", "dragon roost", "starlight pier"];
const G_MECHANICS = ["double-jump stars", "gravity flips", "time echoes", "companion commands", "build bridges", "rhythm steps", "shadow swap", "element mixing", "portal pairs", "star magnet"];
const G_CHALLENGES = ["rescue the stranded crew", "beat the friendly rival", "collect every hidden star", "escort the cargo safely", "solve the three locks", "win the kindness tournament", "restore the beacon chain", "outrun the rolling comet", "feed every hungry sprite", "defeat the grumpy guardian with kindness"];

export interface SceneWorld {
  index: number; id: string; name: string; cls: "movie" | "game";
  genre: string; setting: string; flavor: string; objective: string;
  core: (typeof CORES)[number]; cast: { name: string; role: string; voice: string }[];
  hue: number;
}

function castFor(seed: number, count: number) {
  return Array.from({ length: count }, (_, i) => ({
    name: `${CAST_A[(seed + i * 7) % CAST_A.length]} ${CAST_B[(seed + i * 3) % CAST_B.length]}`,
    role: ["Quest giver", "Guide", "Tutor", "Companion", "Guardian"][i % 5],
    voice: VOICES[(seed + i) % VOICES.length],
  }));
}

export function movieWorld(index: number): SceneWorld {
  const i = ((index % MOVIE_WORLD_COUNT) + MOVIE_WORLD_COUNT) % MOVIE_WORLD_COUNT;
  const genre = M_GENRES[i % 20];
  const setting = M_SETTINGS[Math.floor(i / 20) % 25];
  const era = M_ERAS[Math.floor(i / 500) % 10];
  const mood = M_MOODS[Math.floor(i / 5000) % 10];
  const { region, suffix } = expansionSuffix(i);
  return {
    index: i, id: `movie-${i + 1}`, cls: "movie",
    name: `${NAME_A[i % 20]} ${NAME_B[Math.floor(i / 20) % 20]} #${(i + 1).toLocaleString()}${suffix}${isHorrorIndex(i) ? " · 🌑 Horror Planet" : ""}`,
    genre, setting: region ? `${setting}, ${region}` : setting,
    flavor: `A ${mood} ${era} ${genre.toLowerCase()} scene in a ${setting}${region ? `, ${region}` : ""} — cinematic CGI-style environment, original cast, main + side quests, citizen mini-quests and mini-game on top of a usable AI core. Credit Pack Store on this planet like every world.`,
    objective: M_OBJECTIVES[i % M_OBJECTIVES.length],
    core: CORES[i % CORES.length],
    cast: castFor(i, 3 + (i % 3)),
    hue: (i * 37) % 360,
  };
}

export function gameWorld(index: number): SceneWorld {
  const i = ((index % GAME_WORLD_COUNT) + GAME_WORLD_COUNT) % GAME_WORLD_COUNT;
  const genre = G_GENRES[i % 20];
  const biome = G_BIOMES[Math.floor(i / 20) % 25];
  const mechanic = G_MECHANICS[Math.floor(i / 500) % 10];
  const challenge = G_CHALLENGES[Math.floor(i / 5000) % 10];
  const { region, suffix } = expansionSuffix(i);
  return {
    index: i, id: `game-${i + 1}`, cls: "game",
    name: `${NAME_B[i % 20]} of ${NAME_A[Math.floor(i / 20) % 20]} #${(i + 1).toLocaleString()}${suffix}${isHorrorIndex(i) ? " · 🌑 Horror Planet" : ""}`,
    genre, setting: region ? `${biome}, ${region}` : biome,
    flavor: `A ${genre.toLowerCase()} level in ${biome}${region ? `, ${region}` : ""} built around ${mechanic} — playable main + side quests, citizen mini-quests and mini-game, solo or with your team, on top of a usable AI core. Credit Pack Store on this planet like every world.`,
    objective: challenge,
    core: CORES[(i + 5) % CORES.length],
    cast: castFor(i + 999, 3 + (i % 3)),
    hue: (i * 53 + 120) % 360,
  };
}

export default function SceneWorldsClient() {
  const [cls, setCls] = useState<"movie" | "game">("movie");
  const [genre, setGenre] = useState("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<SceneWorld>(() => movieWorld(0));
  const genres = cls === "movie" ? M_GENRES : G_GENRES;
  const make = cls === "movie" ? movieWorld : gameWorld;

  const pageWorlds = useMemo(() => {
    // Cluster browsing: genre filter strides through the seed space so
    // every page is a distinct slice; search jumps by world number.
    const out: SceneWorld[] = [];
    const q = query.trim().toLowerCase();
    if (q) {
      const num = parseInt(q.replace(/[^0-9]/g, ""), 10);
      if (!Number.isNaN(num) && num >= 1 && num <= 250000) out.push(make(num - 1));
      for (let k = 0; out.length < 24 && k < 250000; k += 997) {
        const w = make(k + page * 24);
        if (w.name.toLowerCase().includes(q) || w.genre.toLowerCase().includes(q) || w.setting.includes(q)) out.push(w);
      }
      return out.slice(0, 24);
    }
    const stride = genre === "All" ? 1 : 20;
    const offset = genre === "All" ? 0 : genres.indexOf(genre);
    for (let k = 0; k < 24; k++) out.push(make(offset + (page * 24 + k) * stride));
    return out;
  }, [cls, genre, query, page, genres, make]);

  return (
    <Card title="🌌 500,000 Scene Worlds — 250,000 movie scenes + 250,000 game scenes">
      <p className="text-sm text-slate-300">
        With <b className="text-white">250,153 app/tool planets</b> and 250,000 TV worlds, Magic of AI Multiverse now carries{" "}
        <b className="text-white">250,000 movie-scene worlds</b> and <b className="text-white">250,000 game-scene planets</b> —{" "}
        <b className="text-white">{TOTAL_PLANETS.toLocaleString()} planets</b> in one open game universe.
        Every world: usable AI app/tool core first, then scene, cast of characters, quest and
        mini-game on top. Similar scene spirit, never copied — original names, characters and quests.
        Generated seed-addressable catalog (flagship handcrafted worlds in Starquest &amp; Movie-Scene Planets).
        Planet allowance counts distinct planets across all classes; Multiverse + owner explore all.
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Scene world class">
        {(["movie", "game"] as const).map((c) => (
          <button key={c} type="button" role="tab" aria-selected={cls === c}
            onClick={() => { setCls(c); setGenre("All"); setPage(0); setSelected(c === "movie" ? movieWorld(0) : gameWorld(0)); }}
            className={`min-h-[48px] rounded-full px-4 text-sm font-bold ${cls === c ? "bg-amber-400 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>
            {c === "movie" ? "🎬 250,000 Movie-Scene Worlds" : "🎮 250,000 Game-Scene Planets"}
          </button>
        ))}
        <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }}
          placeholder="Search name/genre/setting/region or world # (1–250,000)"
          aria-label="Search scene worlds"
          className="min-h-[48px] min-w-[220px] flex-1 rounded-full bg-black/40 px-4 text-sm text-slate-100 outline-none ring-1 ring-white/10 focus:ring-amber-400" />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Genre clusters">
        {["All", ...genres].map((g) => (
          <button key={g} type="button" aria-pressed={genre === g}
            onClick={() => { setGenre(g); setPage(0); }}
            className={`min-h-[40px] rounded-full px-2.5 text-[11px] font-bold ${genre === g ? "bg-violet-500 text-white" : "bg-white/10 text-slate-200 hover:bg-white/20"}`}>
            {g}
          </button>
        ))}
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label={`${cls} scene worlds page ${page + 1}`}>
        {pageWorlds.map((w) => (
          <li key={w.id}>
            <button type="button" onClick={() => setSelected(w)}
              aria-pressed={selected.id === w.id}
              className="min-h-[88px] w-full rounded-3xl border border-white/10 p-3 text-left hover:border-amber-300/50"
              style={{ background: `radial-gradient(80% 90% at 15% 0%, hsl(${w.hue} 90% 55% / .35), transparent 65%), rgba(0,0,0,.45)` }}>
              <span className="block text-sm font-black text-white">{w.cls === "movie" ? "🎬" : "🎮"} {w.name}</span>
              <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-wider text-violet-300">{w.genre} · {w.setting}</span>
              <span className="mt-1 block text-[11px] text-slate-300">Core: {w.core.label} · Cast {w.cast.length} · Quest + mini-game moons</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}
          className="btn-ghost min-h-[44px] px-4 text-sm disabled:opacity-40">← Prev cluster</button>
        <span className="text-xs text-slate-300">Cluster page {page + 1} of {Math.ceil(250000 / 24).toLocaleString()} · browsing free</span>
        <button type="button" onClick={() => setPage(page + 1)}
          className="btn-ghost min-h-[44px] px-4 text-sm">Next cluster →</button>
        <button type="button" onClick={() => setSelected(make(Math.floor(Math.random() * 250000)))}
          className="btn-primary ml-auto min-h-[44px] px-4 text-sm font-bold">🎲 Random world</button>
      </div>

      <article className="mt-4 overflow-hidden rounded-3xl border border-white/10"
        style={{ background: `radial-gradient(80% 60% at 20% 0%, hsl(${selected.hue} 90% 55% / .35), transparent 65%), linear-gradient(180deg,#0b0e24,#070818)` }}>
        <div className="p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[.2em] text-violet-300">
            {selected.cls === "movie" ? "🎬 Movie-Scene World" : "🎮 Game-Scene Planet"} · {selected.genre} · {selected.setting}
          </p>
          <h3 className="mt-1 text-2xl font-black text-white">{selected.name}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-200">{selected.flavor}</p>
          <div className="mt-4 rounded-2xl border border-emerald-300/30 bg-emerald-500/10 p-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">▶ Core app/tool on this planet — use it right now</p>
            <Link href={selected.core.href} className="btn-primary mt-2 inline-flex min-h-[52px] items-center px-4 text-sm font-bold">
              Open {selected.core.label} →
            </Link>
            <p className="mt-1 text-[11px] text-slate-300">Fully usable without playing. Scene, cast, quest and mini-game below are the bonus layer on top — multiple AI apps, features, skills and tools orbit every planet.</p>
          </div>
          <p className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-500/10 p-3 text-sm text-amber-50">
            📜 {selected.cls === "movie" ? "Scene quest" : "Level quest"}: <b>{selected.objective}</b> — solo or with your team (avatar + companion + cast). XP, stars, achievements and inventory rewards across the whole game universe.
          </p>
          <PlanetCast planet={selected.name} galaxy={selected.genre}
            skills={[selected.genre, selected.setting]} description={selected.flavor}
            runsInside equivalent={selected.core.href} />
          <PlanetPackagePanel cls={selected.cls} name={selected.name}
            genre={selected.genre} setting={selected.setting}
            coreLabel={selected.core.label}
            castNames={selected.cast.map((c) => c.name)} />
          <PlanetQuestLayer planet={selected.name} galaxy={selected.genre}
            skills={[selected.genre, selected.setting]} coreLabel={selected.core.label} />
        </div>
      </article>
    </Card>
  );
}
