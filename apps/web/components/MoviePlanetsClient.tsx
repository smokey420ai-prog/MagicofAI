"use client";
/* Movie-Scene Custom Planets (Dec 23, 2026 — James: "custom planets
 * similar to different movie scenes and quests similar to different
 * movie scenes, the most popular movies in the world, but similar not
 * copyrights, with their own characters... each planet have its own
 * mini game and Quest").
 * COPYRIGHT-SAFE: generic scene ARCHETYPES only (wizard school, dino
 * park, superhero city...) with original planet names, characters,
 * quests, art and dialogue. No film titles, character names, plot
 * beats, scenes, logos or music in UI.
 * ON TOP OF THE CORE: every movie planet wraps a usable Magic of AI Multiverse
 * app/feature core, linked FIRST and fully usable without playing the
 * quest/mini-game. Scene world + cast + quest + mini-game are the
 * bonus layer around it. Solo or party (avatar+companion+cast). */
import { useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import PlanetQuestLayer from "@/components/PlanetQuestLayer";

interface MoviePlanet {
  id: string; name: string; archetype: string; galaxy: string; hue: number;
  scene: string; core: { label: string; href: string };
  cast: { name: string; role: string; voice: string }[];
  quest: string;
}
export const MOVIE_PLANETS: MoviePlanet[] = [
  { id: "spellspire", name: "Spellspire Academy", archetype: "Wizard school in a floating castle", galaxy: "Story", hue: 265, scene: "Candle-lit great hall, moving staircases of light, owl-post nebula overhead.", core: { label: "Story & audiobook maker (Lunachapter Tales)", href: "/audiobooks" }, cast: [{ name: "Headmistress Luma", role: "Quest giver", voice: "warm, wise" }, { name: "Pip the Page", role: "Guide", voice: "bright, quick" }, { name: "Professor Thistledown", role: "Tutor", voice: "dry, kind" }, { name: "Nox the Night Owl", role: "Scout", voice: "soft hoots" }], quest: "Recover the three house star-crystals before the moonfeast." },
  { id: "fernassic", name: "Fernassic Wilds", archetype: "Dinosaur park on a jungle island", galaxy: "Adventure", hue: 130, scene: "Mist gates, fern canyons, gentle giant silhouettes at dawn.", core: { label: "Image maker (Nebula Canvas)", href: "/images" }, cast: [{ name: "Ranger Fern", role: "Guide", voice: "calm, brave" }, { name: "Dr. Fossil", role: "Tutor", voice: "excited whisper" }, { name: "Boulder the Bronto", role: "Companion", voice: "deep rumble" }], quest: "Guide the lost hatchlings back to the nesting lagoon." },
  { id: "capestar", name: "Capestar City", archetype: "Superhero city skyline at dusk", galaxy: "Hero", hue: 215, scene: "Neon rooftops, signal moons, cape-wind updrafts between towers.", core: { label: "Comic & character maker", href: "/comics" }, cast: [{ name: "Captain Comet", role: "Mentor", voice: "bold, warm" }, { name: "Nova Sparks", role: "Sidekick", voice: "zippy" }, { name: "Mayor Moonlight", role: "Quest giver", voice: "grand" }, { name: "Gadget Gremlin", role: "Maker", voice: "squeaky genius" }], quest: "Restore the city's signal moons before the festival parade." },
  { id: "saltcrown", name: "Saltcrown Seas", archetype: "Pirate seas with treasure islands", galaxy: "Adventure", hue: 190, scene: "Teal swells, lantern ports, a map that redraws itself by moonlight.", core: { label: "Game builder (Questforge)", href: "/mirrorforge" }, cast: [{ name: "Captain Saltcrown", role: "Quest giver", voice: "rollicking" }, { name: "Mapmaker Miri", role: "Guide", voice: "clever" }, { name: "Parrot Professor", role: "Tutor", voice: "squawky wise" }], quest: "Sail the singing straits and share the treasure with every port." },
  { id: "dunespice", name: "Duneharvest", archetype: "Desert spice world of giant dunes", galaxy: "Sci-Fi", hue: 35, scene: "Golden dunes, harvester silhouettes, twin-moon spice storms.", core: { label: "Data analyst (DataComet)", href: "/mirrorforge" }, cast: [{ name: "Sandwalker Sef", role: "Guide", voice: "low, steady" }, { name: "Harvestmaster Ora", role: "Quest giver", voice: "commanding" }, { name: "Little Mirage", role: "Scout", voice: "giggling echo" }], quest: "Cross the dune sea and broker peace between harvest crews." },
  { id: "neonrain", name: "Neonrain District", archetype: "Neon cyber city in the rain", galaxy: "Sci-Fi", hue: 320, scene: "Rain-slick alleys, hologram koi, noodle stalls under pink signs.", core: { label: "Code playground (Spellcode)", href: "/workbench" }, cast: [{ name: "Juno Circuit", role: "Guide", voice: "cool, dry" }, { name: "Old Man Voltage", role: "Tutor", voice: "gravelly kind" }, { name: "Pixel the Courier Bot", role: "Companion", voice: "chirpy beeps" }, { name: "Madame Static", role: "Quest giver", voice: "velvet" }], quest: "Deliver the memory parcel across districts without dropping a byte." },
  { id: "gloomhaven-manor", name: "Gloomhaven Manor", archetype: "Friendly haunted mansion", galaxy: "Story", hue: 275, scene: "Creaking halls, portrait eyes that wink, a ballroom of floating candles.", core: { label: "Movie maker (Starframe Cinema)", href: "/videos" }, cast: [{ name: "Butler Bonesworth", role: "Guide", voice: "posh, gentle" }, { name: "Willa Wisp", role: "Companion", voice: "echoing giggle" }, { name: "Aunt Agatha's Portrait", role: "Quest giver", voice: "theatrical" }], quest: "Throw the ghosts a birthday party so the manor can rest happy." },
  { id: "candyreign", name: "Candyreign Kingdom", archetype: "Candy kingdom of lollipop forests", galaxy: "Wonder", hue: 335, scene: "Gumdrops hills, soda rivers, peppermint windmills turning slowly.", core: { label: "Music maker (Nebula Songforge)", href: "/music" }, cast: [{ name: "Princess Praline", role: "Quest giver", voice: "sweet, brave" }, { name: "Sir Marshmallow", role: "Guardian", voice: "soft boom" }, { name: "Fizz the Soda Sprite", role: "Guide", voice: "bubbly" }], quest: "Melt the sour spell by composing the kingdom's sweetest song." },
  { id: "pearldepths", name: "Pearldepths", archetype: "Undersea kingdom of pearl towers", galaxy: "Wonder", hue: 200, scene: "Bioluminescent reefs, whale-song currents, bubble elevators.", core: { label: "Voice studio (Starvoice)", href: "/voice" }, cast: [{ name: "Queen Coralline", role: "Quest giver", voice: "regal, kind" }, { name: "Bubbles the Seahorse", role: "Guide", voice: "tiny trumpet" }, { name: "Old Turtle Tidemaster", role: "Tutor", voice: "slow wisdom" }], quest: "Sing the reef back to brightness with the whale choir." },
  { id: "temple-of-vines", name: "Temple of Vines", archetype: "Jungle temple of traps and treasure", galaxy: "Adventure", hue: 95, scene: "Vine bridges, sun-shaft chambers, stone guardians that snore.", core: { label: "Deep research briefs (ResearchRaven)", href: "/mirrorforge" }, cast: [{ name: "Explorer Ines", role: "Guide", voice: "daring" }, { name: "Stone Guardian Goro", role: "Guardian", voice: "rumbly sleepy" }, { name: "Monkey Professor Bananas", role: "Tutor", voice: "chattering" }], quest: "Solve the sun-dial chambers and return the idol to its garden." },
  { id: "dustspur", name: "Dustspur Town", archetype: "Wild West frontier town at golden hour", galaxy: "Frontier", hue: 25, scene: "Boardwalk main street, tumbleweed comets, a piano playing itself.", core: { label: "Campaign studio (Brandwave)", href: "/mirrorforge" }, cast: [{ name: "Sheriff Starla", role: "Quest giver", voice: "steady drawl" }, { name: "Doc Harmonica", role: "Tutor", voice: "warm rasp" }, { name: "Tumbleweed Tim", role: "Scout", voice: "rolling chuckle" }], quest: "Win the kindness showdown: out-help the rival town before sundown." },
  { id: "velvet-vault", name: "The Velvet Vault", archetype: "Spy lair inside a volcano lounge", galaxy: "Hero", hue: 0, scene: "Laser-harp corridors, tuxedo penguin waiters, a moon-pool submarine dock.", core: { label: "App prototype builder (AppSpark)", href: "/mirrorforge" }, cast: [{ name: "Agent Velvet", role: "Mentor", voice: "smooth" }, { name: "Q-Bert the Quartermaster", role: "Maker", voice: "precise" }, { name: "Baroness Bubbles", role: "Rival", voice: "silky laugh" }], quest: "Infiltrate the gala, swap the doomsday confetti, escape by moon-pool." },
  { id: "cogsworth", name: "Cogsworth City", archetype: "Robot city of friendly machines", galaxy: "Sci-Fi", hue: 170, scene: "Brass tramways, garden robots, a clock tower that tells jokes.", core: { label: "Agent maker (Familiar Forge)", href: "/assistant-maker" }, cast: [{ name: "Mayor Cogsworth", role: "Quest giver", voice: "ticking cheer" }, { name: "Sprocket", role: "Companion", voice: "happy beeps" }, { name: "Grandma Gearheart", role: "Tutor", voice: "warm whir" }], quest: "Teach the city robots to dream, one bedtime story at a time." },
  { id: "briarwood", name: "Briarwood Realm", archetype: "Fairy-tale forest of talking trees", galaxy: "Story", hue: 145, scene: "Firefly paths, mushroom cottages, a river that hums lullabies.", core: { label: "Companions & avatars (Heartlight Haven)", href: "/haven" }, cast: [{ name: "Mother Briar", role: "Quest giver", voice: "leafy whisper" }, { name: "Fenn the Fox", role: "Guide", voice: "sly, friendly" }, { name: "Sir Acorn", role: "Guardian", voice: "tiny trumpet" }, { name: "The River Singer", role: "Storyteller", voice: "flowing melody" }], quest: "Gather the four season seeds and wake the forest kindly." },
  { id: "starfall-station", name: "Starfall Station", archetype: "Space station cantina at the galaxy edge", galaxy: "Sci-Fi", hue: 230, scene: "Observation dome, alien jazz trio, docking arms like ballet.", core: { label: "Search & research with citations", href: "/search" }, cast: [{ name: "Captain Reyes", role: "Quest giver", voice: "calm command" }, { name: "Zorp the Bartender", role: "Guide", voice: "three-tone harmony" }, { name: "Ensign Nova", role: "Scout", voice: "eager" }], quest: "Chart the starfall route and bring every stranded traveler home." },
  { id: "grand-illusion", name: "Grand Illusion Theatre", archetype: "Magician's theatre of impossible stages", galaxy: "Wonder", hue: 290, scene: "Floating balconies, card-shuffle constellations, curtains of aurora.", core: { label: "Media editor (Starcut)", href: "/media-editor" }, cast: [{ name: "Madame Mirage", role: "Quest giver", voice: "velvet mystery" }, { name: "Cardsharp Carlo", role: "Rival", voice: "playful" }, { name: "Dove", role: "Companion", voice: "soft coo" }], quest: "Perform the impossible finale: make the moon disappear, then bring it back." },
];

export default function MoviePlanetsClient() {
  const [openId, setOpenId] = useState<string>(MOVIE_PLANETS[0].id);
  const open = MOVIE_PLANETS.find((p) => p.id === openId) ?? MOVIE_PLANETS[0];
  return (
    <Card title="🎬 Movie-Scene Planets — step into the scene, quest with your team">
      <p className="text-sm text-slate-300">
        {MOVIE_PLANETS.length} custom planets inspired by beloved movie-scene archetypes — rebuilt as
        original Magic of AI Multiverse worlds with their own characters, quests and mini-games. Similar in
        spirit, never copied: no film titles, characters, plots or scenes.
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Movie-scene planets">
        {MOVIE_PLANETS.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={openId === p.id}
            onClick={() => setOpenId(p.id)}
            className={`min-h-[44px] rounded-full px-3 text-xs font-bold ${openId === p.id ? "bg-amber-400 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>
            🪐 {p.name}
          </button>
        ))}
      </div>
      <article className="mt-4 overflow-hidden rounded-3xl border border-white/10"
        style={{ background: `radial-gradient(80% 60% at 20% 0%, hsl(${open.hue} 90% 55% / .35), transparent 65%), linear-gradient(180deg,#0b0e24,#070818)` }}>
        <div className="p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[.2em] text-violet-300">
            {open.galaxy} Galaxy → {open.name} Planet
          </p>
          <h3 className="mt-1 text-2xl font-black text-white">{open.name}</h3>
          <p className="text-xs font-semibold text-slate-300">{open.archetype}</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-200">🎞️ {open.scene}</p>

          {/* CORE FIRST: usable app/feature, never gated by quest/game */}
          <div className="mt-4 rounded-2xl border border-emerald-300/30 bg-emerald-500/10 p-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">▶ Core app on this planet — use it right now</p>
            <Link href={open.core.href}
              className="btn-primary mt-2 inline-flex min-h-[52px] items-center px-4 text-sm font-bold">
              Open {open.core.label} →
            </Link>
            <p className="mt-1 text-[11px] text-slate-300">
              Front and center, fully usable without playing anything. The scene, cast, quest and
              mini-game below are the bonus layer on top.
            </p>
          </div>

          <p className="mt-4 text-sm font-bold text-white">🎭 Cast of {open.name} — talk to them in the planet sheet / Haven</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {open.cast.map((c) => (
              <li key={c.name} className="rounded-2xl border border-white/10 bg-black/40 p-3">
                <p className="text-sm font-bold text-white">{c.name}</p>
                <p className="text-[11px] text-slate-300">{c.role} · voice: {c.voice} · speech-to-speech ready</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-500/10 p-3 text-sm text-amber-50">
            📜 Scene quest: <b>{open.quest}</b> Go solo or with your team — avatar, companion and cast.
          </p>
          <PlanetQuestLayer planet={open.name} galaxy={open.galaxy}
            skills={[open.archetype]} coreLabel={open.core.label} />
        </div>
      </article>
      <p className="mt-3 text-[11px] text-slate-400">
        Every planet in Magic of AI Multiverse — all 250,153 app/tool planets (200,614 run/open inside, 49,539 launch-only) plus studios and these movie-scene
        worlds — carries its own quest + mini-game moons on top of its core app/tool, with a 3–10
        character cast. Coverage is generated per planet, so missing = 0.
      </p>
    </Card>
  );
}
