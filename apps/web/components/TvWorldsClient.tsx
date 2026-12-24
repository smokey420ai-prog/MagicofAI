"use client";
/* TV-Show Worlds — 250,000 original episodic planets (v27 expansion
 * Dec 23, 2026 11:29 + 11:34 PM EST, James: +800,000 planets and
 * "add TV Cartoon Planets ... our own characters don't copyright").
 * Total 1,000,153 = 250,153 apps/tools + 250k movie + 250k game +
 * 250k TV. Inside TV: 80,000 original TV Cartoon Planets in 8 broad
 * animated-comedy genre families (10,000 each) — coined casts,
 * distinct silhouettes/palettes/art styles, family-safe satire.
 * General genre archetypes only — NO show titles, character names/
 * likenesses/costumes, catchphrases, logos, episode plots or music
 * in UI. Generator: 25 genres x 20 settings x 10 tones x 10 eras =
 * 50,000 cores x expansion regions/epithets = 250,000 seed-
 * addressable worlds, mirroring the API registry name-for-name.
 * Honest: generated catalog + handcrafted flagships. */
import Link from "next/link";
import { useMemo, useState } from "react";
import Card from "@/components/Card";
import PlanetCast from "@/components/PlanetCast";
import PlanetPackagePanel from "@/components/PlanetPackagePanel";
import PlanetQuestLayer from "@/components/PlanetQuestLayer";
import { expansionSuffix, isHorrorIndex } from "@/components/SceneWorldsClient";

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

export const TV_WORLD_COUNT = 250000;
export const TV_CARTOON_COUNT = 80000;
export const CARTOON_FAMILIES = [
  { family: "Paper-Diorama Snow-Village Satire", art: "layered paper-cut diorama, stitched felt skies, round original cast", core: { name: "Animation & Storyboard Studio (Starframe Cinema)", href: "/videos" } },
  { family: "Portal Family Adventure Cartoon", art: "bold ink outlines, teal-and-amber portal glow, varied species family", core: { name: "Episode Maker (Starframe Cinema)", href: "/videos" } },
  { family: "Moonlight Detective Cartoon", art: "noir watercolor, long shadows, crescent-moon palette", core: { name: "Script & Story Studio (Inkstar Canvas)", href: "/workbench" } },
  { family: "Cosmic Diner Crew Cartoon", art: "retro diner neon, chrome-and-mint, multi-species crew", core: { name: "Voice Acting Booth (Starvoice Studio)", href: "/voice" } },
  { family: "Absurd Workplace Cartoon", art: "flat vector office, pastel cubicles, expressive original coworkers", core: { name: "Comic Panel Maker (Nebula Canvas)", href: "/images" } },
  { family: "Cape-and-Comedy Hero Cartoon", art: "halftone comic panels, original emblems, slapstick heroics", core: { name: "Character Creator (Avatar Creator)", href: "/avatar-creator" } },
  { family: "Floating Isles Fantasy Cartoon", art: "storybook gouache, floating isles, woven-cloak travelers", core: { name: "Theme Song Studio (Nebula Songforge)", href: "/music" } },
  { family: "Deep-Sea School Cartoon", art: "soft underwater gradients, bubble lettering, sea-creature classmates", core: { name: "Animation & Storyboard Studio (Starframe Cinema)", href: "/videos" } },
];
export function cartoonFor(index: number) {
  if (index < 50000) return null;
  const block = Math.floor(index / 25);
  if (block % 5 !== 0 && block % 5 !== 2) return null;
  const cartoonBlock = Math.floor(block / 5) * 2 + (block % 5 === 0 ? 0 : 1);
  return CARTOON_FAMILIES[cartoonBlock % 8];
}
function nthCartoonIndex(n: number): number {
  const cb = 800 + Math.floor(n / 25);
  const block = Math.floor(cb / 2) * 5 + (cb % 2 === 0 ? 0 : 2);
  return block * 25 + (n % 25);
}

export type TvWorld = { index: number; name: string; genre: string; setting: string; tone: string; era: string; core: { name: string; href: string }; seasonArc: string; cartoonFamily?: string; artStyle?: string };
export function tvWorld(index: number): TvWorld {
  const i = ((index % TV_WORLD_COUNT) + TV_WORLD_COUNT) % TV_WORLD_COUNT;
  const genre = TV_GENRES[i % 25];
  const setting = SETTINGS[Math.floor(i / 25) % 20];
  const tone = TONES[Math.floor(i / 500) % 10];
  const era = ERAS[Math.floor(i / 5000) % 10];
  const cartoon = cartoonFor(i);
  const { region, suffix } = expansionSuffix(i);
  return {
    index: i, genre, setting: region ? `${setting}, ${region}` : setting, tone, era,
    name: `${setting} ${genre.split(" ").slice(-1)[0]} ${cartoon ? "Cartoon " : ""}World #${(i + 1).toLocaleString()}${suffix}${!cartoon && isHorrorIndex(i) ? " · 🌑 Horror Planet" : ""}`,
    core: cartoon ? cartoon.core : CORES[i % CORES.length],
    cartoonFamily: cartoon?.family, artStyle: cartoon?.art,
    seasonArc: cartoon
      ? `${cartoon.family} — ${cartoon.art}. Original ensemble cast and citizens with brains; pilot quest, episode quests, side quests, every citizen's mini-quest, season finale and mini-game on top of an animation/storyboard/voice/comic creator core. Family-safe satire, all-ages default. Credit Pack Store on this planet like every world.`
      : `Season arc: ${tone.toLowerCase()} ${genre.toLowerCase()} in ${era.toLowerCase()} ${setting}${region ? `, ${region}` : ""} — pilot quest, 8 episode quests, side quests, citizen mini-quests, mid-season twist, season finale + cliffhanger hook. New season rotates rivals and festivals.`,
  };
}

export default function TvWorldsClient() {
  const [genre, setGenre] = useState("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<TvWorld | null>(null);
  const [episodeDone, setEpisodeDone] = useState<string[]>([]);
  const { pageItems, totalShown } = useMemo(() => {
    // Formula paging — never scan/render 250,000 worlds per keystroke.
    const q = query.trim().toLowerCase();
    if (q) {
      const out: TvWorld[] = [];
      const num = parseInt(q.replace(/[^0-9]/g, ""), 10);
      if (!Number.isNaN(num) && num >= 1 && num <= TV_WORLD_COUNT) out.push(tvWorld(num - 1));
      for (let k = 0; out.length < 240 && k < TV_WORLD_COUNT; k += 997) {
        const w = tvWorld(k + page * 24);
        if (`${w.name} ${w.genre} ${w.setting} ${w.cartoonFamily ?? ""} cartoon`.toLowerCase().includes(q) && !out.some((x) => x.index === w.index)) out.push(w);
      }
      return { pageItems: out.slice(0, 24), totalShown: out.length };
    }
    if (genre === "TV Cartoon Planets") {
      return {
        pageItems: Array.from({ length: 24 }, (_, k) => tvWorld(nthCartoonIndex(page * 24 + k))),
        totalShown: TV_CARTOON_COUNT,
      };
    }
    if (genre !== "All") {
      const offset = TV_GENRES.indexOf(genre);
      return {
        pageItems: Array.from({ length: 24 }, (_, k) => tvWorld(offset + (page * 24 + k) * 25)),
        totalShown: TV_WORLD_COUNT / 25,
      };
    }
    return {
      pageItems: Array.from({ length: 24 }, (_, k) => tvWorld(page * 24 + k)),
      totalShown: TV_WORLD_COUNT,
    };
  }, [genre, query, page]);
  const episodes = ["Pilot: Arrival", "Episode 2: First Challenge", "Episode 3: Rival Appears", "Episode 4: Team Trouble", "Episode 5: Festival Special", "Episode 6: Secret Revealed", "Episode 7: The Big Test", "Episode 8: Cliffhanger", "Season Finale: Heart of the Show"];

  return (
    <div className="space-y-4">
      <Card title="📺 TV-Show Worlds — 250,000 episodic planets incl. 80,000 TV Cartoon Planets">
        <p className="text-sm text-slate-300">
          The universe is <b className="text-white">1,000,153 base planets</b>: 250,153 apps/tools + 250,000
          movie worlds + 250,000 game planets + <b className="text-white">250,000 TV-show worlds</b>, including{" "}
          <b className="text-white">80,000 original TV Cartoon Planets</b> in 8 cartoon families, plus 26,000 Horror Planets across movie/game/TV (scary story quests, intensity-labelled, opt-in with reduced-scares/exit controls) (paper-diorama
          snow-village satire, portal family adventure, moonlight detective, cosmic diner crew, absurd
          workplace, cape-and-comedy heroes, floating-isles fantasy, deep-sea school — 10,000 each). Each TV
          planet is an original episodic world — ensemble cast, season arc, episode + side quests, citizen
          mini-quests, mini-games, 500+ citizens with brains — with a usable creator core first (animation/
          storyboard, episode maker, script, voice acting, comic maker) and a Credit Pack Store on every
          planet. Broad cartoon <i>spirit</i> only, never copied shows, characters, looks or plots.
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
            placeholder="Search TV/cartoon worlds, family, setting, or # (1–250,000)…" aria-label="Search TV worlds"
            className="min-h-[48px] flex-1 rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white" />
          <select value={genre} onChange={(e) => { setGenre(e.target.value); setPage(0); }} aria-label="Filter by TV genre"
            className="min-h-[48px] rounded-2xl border border-white/15 bg-black/60 px-3 text-sm text-white">
            <option>All</option>
            <option>TV Cartoon Planets</option>
            {TV_GENRES.map((g) => <option key={g}>{g}</option>)}
          </select>
          <button type="button" onClick={() => setSelected(tvWorld(Math.floor(Math.random() * TV_WORLD_COUNT)))}
            className="btn-primary min-h-[48px] px-4 text-sm font-bold">🎲 Random episode world</button>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {pageItems.map((w) => (
            <button key={w.index} type="button" onClick={() => setSelected(w)}
              className="rounded-3xl border border-white/10 bg-white/5 p-3 text-left transition hover:border-fuchsia-300/40">
              <p className="text-sm font-bold text-white">{w.cartoonFamily ? "🎨📺" : "📺"} {w.name}</p>
              <p className="mt-0.5 text-[11px] text-slate-300">{w.cartoonFamily ? `${w.cartoonFamily} · ${w.artStyle} · ` : ""}{w.genre} · {w.tone} · {w.era} · {w.setting}</p>
              <p className="mt-1 text-[11px] text-emerald-300">Core first: {w.core.name} · cast + episode quests + mini-game on top · 500+ citizens</p>
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="btn-ghost min-h-[44px] px-4 text-sm disabled:opacity-40">← Prev</button>
          <span className="text-xs text-slate-300">Cluster page {page + 1} · {totalShown.toLocaleString()} in this slice of 250,000 TV worlds (formula paging, never render all)</span>
          <button type="button" disabled={(page + 1) * 24 >= totalShown} onClick={() => setPage(page + 1)} className="btn-ghost min-h-[44px] px-4 text-sm disabled:opacity-40">Next →</button>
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
            owner/Multiverse all 1,000,153 base planets, owner free. Credit Pack Store below on this world like every planet.
          </p>
        </Card>
      )}
    </div>
  );
}
