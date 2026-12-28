"use client";
/* Planet Mini Theater (v45): every planet gets its own small movie
 * theater building — marquee, colours and architecture form seeded
 * from the planet id + name, so each planet's theater looks like its
 * own place while the doors always lead to the one real Magic
 * Theater Planet (/magic-theater-planet). The featured title is a
 * seeded original Magic Originals pick, different on every planet;
 * the pick-from list covers Magic Originals, the legal-free catalog
 * and user premieres, all watched inside Magic Theater Planet.
 * Same building, personal screen: every user gets their own screen
 * and seat instance, so two people in the same theater can watch
 * two different things; a watch party is optional, never forced.
 * Browsing/picking here is free; watching shows its credit cost
 * first inside the theater and charges only on success, owner
 * James always 0, no refunds on completed watches. Honest picture:
 * adaptive tiers, a 2160p/4K badge only for a measured source of at
 * least 3840×2160, vector art that is resolution-independent, and
 * phone playback that adapts to the phone instead of faking native
 * 4K. The planet's core tool stays front-center above, never gated. */
import Link from "next/link";
import { useMemo, useState } from "react";

export interface PlanetMiniTheaterProps {
  planet: { id: string; name: string };
}

/* ---- seeded per-planet look ------------------------------------ */
function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function pick<T>(list: readonly T[], seed: number, salt: number): T {
  return list[Math.floor(seed / salt) % list.length];
}

const FORMS = [
  "a domed picture palace", "a crystal-arch pavilion",
  "a stepped star tower", "a wave-roof picture house",
  "a lantern-lit arcade theater", "a comet-spire cinema hall",
  "a round moon-dome theater", "a terraced garden picture house",
] as const;
const MATERIALS = [
  "moonstone brick", "starwood timber", "crystal glass",
  "nebula marble", "comet copper", "aurora stone",
  "dreamwood planks", "obsidian tile",
] as const;
const MARQUEES = [
  "an arched bulb marquee", "a tall vertical blade sign",
  "a round halo marquee", "a sweeping ribbon marquee",
  "a twin-lantern marquee", "a crown-of-stars marquee",
] as const;
const CURTAINS = [
  "deep violet", "crimson", "midnight teal", "royal indigo",
  "ember orange", "forest green", "rose magenta", "sapphire blue",
] as const;
const LOBBIES = [
  "a popcorn-and-starlight lobby", "a poster-gallery lobby",
  "a fountain lobby under a glass dome", "a lantern stair lobby",
  "a comet-tail ramp lobby", "a garden-atrium lobby",
] as const;

/* ---- seeded featured Magic Original (original titles only) ----- */
const TITLE_A = [
  "The Lantern", "A Comet", "The Moonlit", "The Clockwork",
  "A Pocketful of", "The Velvet", "The Singing", "A Map of",
  "The Paper", "The Glass", "A Garden of", "The Midnight",
] as const;
const TITLE_B = [
  "Harbour", "Orchard", "Observatory", "Bakery", "Lighthouse",
  "Train", "Market", "Library", "Workshop", "Meadow",
  "Arcade", "Signal",
] as const;
const TITLE_C = [
  "of Small Wonders", "Beyond the Aurora", "That Remembered Tomorrow",
  "Under Three Moons", "at the Edge of the Map", "of Borrowed Stars",
  "Where Rivers Glow", "of the Last Encore", "in the Quiet Galaxy",
  "That Sang Back", "of Open Doors", "Before the Dawn Parade",
] as const;
const GENRES = [
  "family adventure", "gentle comedy", "mystery", "musical fable",
  "space adventure", "cozy drama", "animated quest", "romantic comedy",
] as const;
const LOGLINES = [
  "A young keeper and a talkative robot crew race to relight a sky full of fading story-lanterns before the big premiere.",
  "Two rival bakers on a floating market street must bake one impossible cake together to save their neighbourhood festival.",
  "A shy mapmaker discovers a door that only opens for people who arrive with a friend, and a whole new street beyond it.",
  "A retired starship captain and a runaway comet learn to slow down, look up, and enjoy the view together.",
  "When the town clock starts telling stories instead of time, a clockmaker's apprentice has one night to set it right.",
  "A garden that grows memories needs a new gardener, and the only applicant is the one person afraid of remembering.",
] as const;

/* ---- pick-from shelves ------------------------------------------ */
type ShelfId = "originals" | "legal" | "premieres";
interface ShelfPick {
  id: string; shelf: ShelfId; icon: string; title: string;
  kind: string; note: string;
}
const SHELVES: { id: ShelfId; label: string; blurb: string }[] = [
  { id: "originals", label: "✨ Magic Originals",
    blurb: "Original movies and TV made for Magic of AI Multiverse — captions on, rights clean, made to be watched here." },
  { id: "legal", label: "📽️ Legal-free catalog",
    blurb: "Public-domain and open-license titles only. Source, license, attribution and true resolution are shown per title inside the theater before you watch." },
  { id: "premieres", label: "🎟️ User premieres",
    blurb: "Movies and TV published by creators. Every premiere passes moderation and rights gates before it lists; ticket price, if any, is shown first." },
];
const PICKS: ShelfPick[] = [
  { id: "orig-featured", shelf: "originals", icon: "🌟", title: "This planet's featured Original",
    kind: "Movie or TV pick", note: "Seeded for this planet above — a different featured title on every world." },
  { id: "orig-series", shelf: "originals", icon: "📺", title: "Original series shelf",
    kind: "TV seasons & episodes", note: "Episode-by-episode Originals with captions; resume picks up where you left off." },
  { id: "orig-shorts", shelf: "originals", icon: "🎞️", title: "Original shorts shelf",
    kind: "Shorts", note: "Small stories for a quick seat — same personal screen, shorter sitting." },
  { id: "legal-classics", shelf: "legal", icon: "📽️", title: "Free classics shelf",
    kind: "Movies", note: "Legal-free catalog titles with license and attribution labelled on every card." },
  { id: "legal-tv", shelf: "legal", icon: "📺", title: "Legal-free TV shelf",
    kind: "TV", note: "Only episodes that pass a per-episode rights audit join this shelf." },
  { id: "legal-open", shelf: "legal", icon: "🌐", title: "Open-license shelf",
    kind: "Movies & shorts", note: "Openly licensed works, credited to their makers, true resolution shown honestly." },
  { id: "prem-new", shelf: "premieres", icon: "🎟️", title: "Newest user premieres",
    kind: "Movies & TV", note: "Fresh creator premieres, auto-listed after moderation and rights gates pass." },
  { id: "prem-creators", shelf: "premieres", icon: "🌟", title: "Creator spotlight shelf",
    kind: "Movies & TV", note: "Monetized watches pay the creator 90% and James 10%; free watches stay free." },
  { id: "prem-yours", shelf: "premieres", icon: "🏠", title: "Your own premiere",
    kind: "Publish inside", note: "Made something in the studios? Publish it in the theater and it lists for everyone." },
];

type Quality = "auto" | "saver" | "balanced" | "hd" | "uhd";
const QUALITIES: { id: Quality; label: string; note: string }[] = [
  { id: "auto", label: "Auto (adaptive)",
    note: "Starts at a tier your connection and screen can hold, then steps up or down as conditions change — no buffering theatre." },
  { id: "saver", label: "Data-saver",
    note: "Lowest adaptive tier (around 480p where available): least data, least battery, marquee glow calms down too." },
  { id: "balanced", label: "Balanced 720p",
    note: "A crisp middle tier for most phones, easy on data and battery." },
  { id: "hd", label: "HD 1080p",
    note: "Full HD where the source truly has it; never upscaled and relabelled as more than it is." },
  { id: "uhd", label: "2160p if verified",
    note: "Only when the measured source is at least 3840×2160 does a title earn the 2160p/4K badge — and your phone still adapts playback to its own screen, never faking native 4K." },
];

const SEAT_ROWS = ["Front", "Middle", "Balcony"] as const;

export default function PlanetMiniTheater({ planet }: PlanetMiniTheaterProps) {
  const look = useMemo(() => {
    const seed = seedOf(`${planet.id}::${planet.name}::mini-theater`);
    const hue = seed % 360;
    return {
      seed, hue, hue2: (hue + 55 + (seed % 70)) % 360,
      form: pick(FORMS, seed, 1),
      material: pick(MATERIALS, seed, 7),
      marquee: pick(MARQUEES, seed, 13),
      curtain: pick(CURTAINS, seed, 29),
      lobby: pick(LOBBIES, seed, 43),
      bulbs: 9 + (seed % 8),
      featured: {
        title: `${pick(TITLE_A, seed, 3)} ${pick(TITLE_B, seed, 11)} ${pick(TITLE_C, seed, 17)}`,
        kind: seed % 3 === 0 ? "TV episode" : "Movie",
        genre: pick(GENRES, seed, 19),
        runtime: seed % 3 === 0 ? 24 + (seed % 22) : 78 + (seed % 55),
        logline: pick(LOGLINES, seed, 23),
      },
    };
  }, [planet.id, planet.name]);

  const [shelf, setShelf] = useState<ShelfId>("originals");
  const [picked, setPicked] = useState<ShelfPick>(PICKS[0]);
  const [quality, setQuality] = useState<Quality>("auto");
  const [row, setRow] = useState<(typeof SEAT_ROWS)[number]>("Middle");
  const [party, setParty] = useState(false);
  const calm = quality === "saver";
  const qualityNote = QUALITIES.find((q) => q.id === quality)?.note ?? "";

  const btn = (active: boolean) =>
    `inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-4 py-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
      active ? "bg-fuchsia-600" : "bg-white/10 hover:bg-white/20"}`;

  return (
    <section aria-label={`Mini movie theater on ${planet.name}`}
      className="glass rounded-3xl p-4 sm:p-6">
      <h2 className="text-xl font-bold text-white">
        🎬 Mini Theater — {planet.name}&apos;s own picture house
      </h2>
      <p className="mt-1 text-sm text-slate-300">
        Every planet carries a mini movie theater, and no two look alike:
        on {planet.name} it stands as {look.form} in {look.material}, with{" "}
        {look.marquee}, {look.curtain} curtains and {look.lobby} — lit in
        this planet&apos;s own colours. Walk in and you step into Magic
        Theater Planet, where the watching happens.
      </p>
      <p className="mt-2 rounded-2xl bg-white/5 px-3 py-2 text-sm text-slate-200">
        ⭐ This planet&apos;s core tool stays front-center above, first and
        never gated — the theater is a place to visit, not a toll gate.
        Browsing and picking here are free.
      </p>

      {/* Cinematic picture: seeded theater building + personal screen.
          Pure vector (SVG), so it is resolution-independent — sharp at
          any size, on any screen, with no fake pixel claims. */}
      <div className="mt-4 overflow-hidden rounded-3xl border border-white/10">
        <svg viewBox="0 0 640 360" className="block h-auto w-full" role="img"
          aria-label={`Cinematic picture of the mini theater on ${planet.name}: ${look.form} with ${look.marquee}, ${look.curtain} curtains and a glowing personal screen showing ${picked.title}`}>
          <defs>
            <linearGradient id="pmt-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={`hsl(${look.hue} 70% 10%)`} />
              <stop offset="100%" stopColor={`hsl(${look.hue2} 75% 24%)`} />
            </linearGradient>
            <linearGradient id="pmt-screen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={`hsl(${look.hue2} 85% 62%)`} />
              <stop offset="100%" stopColor={`hsl(${look.hue} 85% 42%)`} />
            </linearGradient>
          </defs>
          <rect width="640" height="360" fill="url(#pmt-sky)" />
          {Array.from({ length: 42 }, (_, i) => (
            <circle key={i} cx={(look.seed >> (i % 20)) % 640 + ((i * 53) % 37)}
              cy={(i * 29) % 120 + 8} r={i % 5 === 0 ? 2 : 1.2}
              fill="#fff" opacity={0.35 + (i % 5) * 0.13} />
          ))}
          <circle cx="556" cy="52" r="26" fill="#ffe9a8" />
          <circle cx="568" cy="44" r="22" fill={`hsl(${look.hue} 70% 12%)`} />
          {/* building */}
          <path d="M120 330 V150 Q320 60 520 150 V330 Z"
            fill={`hsl(${look.hue} 45% 20%)`} stroke={`hsl(${look.hue2} 80% 65%)`} strokeWidth="3" />
          <path d="M120 150 Q320 60 520 150" fill="none"
            stroke={`hsl(${look.hue2} 85% 70%)`} strokeWidth="10" strokeLinecap="round" />
          {/* marquee bulbs */}
          {Array.from({ length: look.bulbs }, (_, i) => {
            const x = 150 + i * (340 / Math.max(1, look.bulbs - 1));
            const y = 138 - Math.sin((i / Math.max(1, look.bulbs - 1)) * Math.PI) * 34;
            return (
              <circle key={i} cx={x} cy={y} r="6"
                fill={i % 2 ? "#ffd166" : "#fff3c4"}
                opacity={calm ? 0.55 : 1}
                className={calm ? undefined : "animate-pulse"} />
            );
          })}
          <text x="320" y="128" textAnchor="middle" fill="#ffffff"
            fontSize="21" fontWeight="800" fontFamily="system-ui, sans-serif">
            🎬 {planet.name.length > 26 ? "MINI THEATER" : planet.name.toUpperCase()}
          </text>
          {/* curtains + personal screen */}
          <path d="M168 330 V196 Q196 214 192 330 Z" fill={`hsl(${look.hue2} 65% 30%)`} />
          <path d="M472 330 V196 Q444 214 448 330 Z" fill={`hsl(${look.hue2} 65% 30%)`} />
          <rect x="198" y="196" width="244" height="104" rx="10" fill="url(#pmt-screen)" />
          <polygon points="306,228 306,268 342,248" fill="#ffffff" opacity="0.92" />
          <text x="320" y="292" textAnchor="middle" fill="#ffffff"
            fontSize="13" fontWeight="700" fontFamily="system-ui, sans-serif">
            {picked.title.length > 38 ? `${picked.title.slice(0, 37)}…` : picked.title}
          </text>
          {/* light beam + seats: your own seat instance */}
          <polygon points="320,196 250,330 390,330" fill="#ffffff" opacity="0.07" />
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <rect x={228 + i * 42} y="316" width="32" height="22" rx="7"
                fill={i === 2 ? `hsl(${look.hue2} 85% 55%)` : "hsl(230 30% 16%)"} />
              {i === 2 && <circle cx="320" cy="310" r="9" fill="#ffe9a8" />}
            </g>
          ))}
          <rect y="338" width="640" height="22" fill="hsl(230 35% 10%)" />
        </svg>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        The picture above is vector art — resolution-independent, sharp at
        any size. It previews your personal screen; the real watching,
        with captions, happens inside Magic Theater Planet.
      </p>

      {/* Featured title, seeded per planet */}
      <article className="mt-4 rounded-3xl border border-amber-300/25 bg-amber-400/10 p-4"
        aria-label={`Featured on ${planet.name}`}>
        <p className="text-xs font-bold uppercase tracking-wide text-amber-200">
          🌟 Featured on {planet.name} · Magic Originals
        </p>
        <h3 className="mt-1 text-lg font-bold text-white">{look.featured.title}</h3>
        <p className="mt-1 text-sm text-slate-200">
          {look.featured.kind} · {look.featured.genre} · about{" "}
          {look.featured.runtime} min · captions on. {look.featured.logline}
        </p>
        <p className="mt-2 text-sm text-slate-300">
          A different featured Original is seeded on every planet, so each
          world&apos;s marquee leads with its own story. Beside the
          Originals sits the legal-free catalog — public-domain and
          open-license movies and TV, each labelled with source, license,
          attribution and true resolution inside the theater.
        </p>
      </article>

      {/* Pick from the shelves */}
      <div className="mt-5">
        <h3 className="font-bold text-white">🎟️ Pick what to watch</h3>
        <div className="mt-2 flex flex-wrap gap-2" role="group"
          aria-label="Choose a shelf: Magic Originals, legal-free catalog, or user premieres">
          {SHELVES.map((s) => (
            <button key={s.id} type="button" aria-pressed={shelf === s.id}
              onClick={() => setShelf(s.id)} className={btn(shelf === s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-slate-300">
          {SHELVES.find((s) => s.id === shelf)?.blurb}
        </p>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3"
          aria-label="Titles and shelves you can pick from">
          {PICKS.filter((p) => p.shelf === shelf).map((p) => (
            <li key={p.id}
              className={`flex flex-col rounded-3xl border p-3 ${
                picked.id === p.id
                  ? "border-fuchsia-300/50 bg-fuchsia-500/15"
                  : "border-white/10 bg-white/5"}`}>
              <p className="font-semibold text-white">{p.icon} {p.title}</p>
              <p className="text-xs font-semibold text-cyan-200">{p.kind}</p>
              <p className="mt-1 flex-1 text-sm text-slate-300">{p.note}</p>
              <button type="button" aria-pressed={picked.id === p.id}
                aria-label={`Put ${p.title} on my personal screen`}
                onClick={() => setPicked(p)}
                className={`${btn(picked.id === p.id)} mt-3 w-full`}>
                {picked.id === p.id ? "✓ On my screen" : "Put on my screen"}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Personal screen + seat, optional watch party */}
      <div className="mt-5 rounded-3xl border border-white/10 bg-white/5 p-4">
        <h3 className="font-bold text-white">🪑 Your personal screen &amp; seat</h3>
        <p className="mt-1 text-sm text-slate-300">
          Same theater building, your own screen instance: everyone here
          can watch something different at the same time, from their own
          seat, without changing anyone else&apos;s picture. A watch party
          is optional — turn it on only when you want friends synced to
          the same title; solo watching is always the default.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group"
          aria-label="Choose your seat row">
          <span className="text-sm font-semibold text-slate-200">Seat row:</span>
          {SEAT_ROWS.map((r) => (
            <button key={r} type="button" aria-pressed={row === r}
              aria-label={`Sit in the ${r.toLowerCase()} row`}
              onClick={() => setRow(r)} className={btn(row === r)}>
              {r}
            </button>
          ))}
          <button type="button" aria-pressed={party}
            aria-label={party ? "Turn the optional watch party off" : "Turn the optional watch party on"}
            onClick={() => setParty(!party)} className={btn(party)}>
            {party ? "🎉 Watch party on" : "🎉 Watch party (optional)"}
          </button>
        </div>
        <p className="mt-3 text-sm text-slate-200" role="status" aria-live="polite">
          On your personal screen: <b className="text-white">{picked.title}</b>{" "}
          · {row} row seat · {party
            ? "watch party on — friends who join see this same title, synced together."
            : "solo — nobody else's screen changes, and yours stays yours."}
        </p>
      </div>

      {/* Honest picture quality */}
      <div className="mt-5 rounded-3xl border border-cyan-300/25 bg-cyan-500/10 p-4">
        <h3 className="font-bold text-white">📺 Honest HD &amp; 4K picture</h3>
        <div className="mt-2 flex flex-wrap gap-2" role="group"
          aria-label="Choose picture quality tier">
          {QUALITIES.map((q) => (
            <button key={q.id} type="button" aria-pressed={quality === q.id}
              aria-label={`Picture quality: ${q.label}`}
              onClick={() => setQuality(q.id)} className={btn(quality === q.id)}>
              {q.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-cyan-50" role="status" aria-live="polite">
          {qualityNote}
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-200">
          <li>Adaptive tiers step between about 480p, 720p, 1080p and —
            only where truly available — 2160p, matching your connection
            and screen instead of forcing one size.</li>
          <li>A 2160p/4K badge appears only when the measured source is at
            least 3840×2160. Upscaled or smaller sources are labelled at
            their true resolution, never dressed up as 4K.</li>
          <li>Posters, marquees and planet art are vector where possible:
            resolution-independent and sharp at any zoom.</li>
          <li>On a phone, playback adapts to the phone&apos;s screen and
            power — a 2160p source can still play smoothly without
            claiming the phone itself is showing native 4K.</li>
          <li>Data-saver and battery care: pick the saver tier to use the
            least data and power; the marquee glow calms with it.</li>
        </ul>
      </div>

      {/* Walk in */}
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/magic-theater-planet"
          aria-label={`Walk into the mini theater on ${planet.name} and open Magic Theater Planet`}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-fuchsia-600 px-6 py-2 font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">
          🚪 Walk in — Magic Theater Planet
        </Link>
        <Link href="/magic-theater-planet"
          aria-label="Open the Free Networks hub inside Magic Theater Planet"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/10 px-5 py-2 font-semibold text-white hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">
          📡 Free Networks hub (inside)
        </Link>
      </div>

      {/* House rules */}
      <div className="mt-5 rounded-3xl border border-white/10 bg-white/5 p-4">
        <h3 className="font-bold text-white">🎬 House rules</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-200">
          <li><b className="text-white">Watch credits, success-only:</b>{" "}
            browsing and picking are free; a watch session shows its
            credit cost first inside the theater and charges only when
            playback truly starts. Owner James always watches at 0.</li>
          <li><b className="text-white">No refunds</b> on completed
            watches or tickets — failed playback is simply not charged.</li>
          <li><b className="text-white">Moderation &amp; rights first:</b>{" "}
            Originals, legal-free titles and user premieres list only
            after originality, rights and moderation gates pass, with
            age/content labels and report/takedown on premieres.</li>
          <li><b className="text-white">Free Networks are launch-only:</b>{" "}
            genuinely free networks open at their own official sites and
            players, with ads, account and region shown before you tap.
            Their catalogs are never copied, scraped or restreamed here.</li>
          <li><b className="text-white">No piracy, ever:</b> no
            stream-index sources, no unauthorized uploads, no paywall or
            DRM bypass, no ripping third-party streams. Only
            public-domain, open-license, creator-authorized or your own
            media plays.</li>
          <li><b className="text-white">Your screen stays yours:</b>{" "}
            personal screen and seat by default; watch parties only when
            you invite people in.</li>
        </ul>
      </div>
    </section>
  );
}
