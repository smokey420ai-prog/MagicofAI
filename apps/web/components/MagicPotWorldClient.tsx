"use client";
/* Magic Pot World (Dec 23, 2026 — James's name): featured handcrafted
 * wizard-academy movie-scene planet, one of the 250,000 movie-scene
 * worlds. Generic wizard-school archetypes only, everything original:
 * no film/book titles, school/house/spell/character names, likenesses,
 * wand/crest designs, plot, scenes or music in UI.
 * CORE FIRST: Potion Lab + Spellbook creator usable immediately;
 * castle world, cast, classes/quests and mini-games orbit on top,
 * never gate the core. Owner all free; credit-paid actions need no
 * owner approval. */
import { useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";
import PlanetPackagePanel from "@/components/PlanetPackagePanel";
import PlanetQuestLayer from "@/components/PlanetQuestLayer";
import FlagshipDepthPanel from "@/components/FlagshipDepthPanel";
import AvatarMovementStage from "@/components/AvatarMovementStage";
import { flagshipScene } from "@/lib/fineDetailV31";

const INGREDIENTS = [
  { name: "Moonberry", color: "#8b5cf6", trait: "dreamy" },
  { name: "Ember Pepper", color: "#ef4444", trait: "brave" },
  { name: "Frost Mint", color: "#38bdf8", trait: "calm" },
  { name: "Golden Honeydrop", color: "#f59e0b", trait: "joyful" },
  { name: "Shadow Plum", color: "#312e81", trait: "mysterious" },
  { name: "Singing Seaweed", color: "#14b8a6", trait: "musical" },
  { name: "Starlight Dust", color: "#fde68a", trait: "lucky" },
  { name: "Dragonfruit Spark", color: "#ec4899", trait: "energetic" },
  { name: "Cloud Cotton", color: "#e0f2fe", trait: "gentle" },
  { name: "Thunder Thyme", color: "#a3e635", trait: "quick" },
];
const HOUSES = [
  { name: "House Comet", virtue: "Courage to explore", color: "#f59e0b" },
  { name: "House Nebula", virtue: "Curiosity and wonder", color: "#8b5cf6" },
  { name: "House Tidepool", virtue: "Kindness and patience", color: "#14b8a6" },
  { name: "House Emberwood", virtue: "Creativity and craft", color: "#ef4444" },
];
const CAST = [
  { name: "Headmistress Luma Starwell", role: "Head of academy · quest giver", voice: "warm, wise" },
  { name: "Professor Thistledown", role: "Potion master · tutor", voice: "dry, kind" },
  { name: "Madame Quillfeather", role: "Enchanted librarian", voice: "hushed, theatrical" },
  { name: "Keeper Bramble", role: "Creature garden keeper", voice: "gentle rumble" },
  { name: "Rival Rowan", role: "Friendly rival student", voice: "cocky, good-hearted" },
  { name: "Willa the Wisp", role: "Friendly spirit guide", voice: "echoing giggle" },
  { name: "Shopkeeper Sorrel", role: "Village market potions & robes", voice: "cheerful haggle" },
  { name: "Groundskeeper Gulliver", role: "Sky-race coach · ship dock master", voice: "booming laugh" },
];
const CLASSES = [
  "🧪 Potion Brewing I — first fizz, color-change brews, safe stirring",
  "✨ Spellcraft Basics — original sparkle spells, pattern tracing",
  "🐉 Creature Care — feed, brush and befriend garden creatures",
  "📚 Library Mysteries — riddles in the enchanted stacks",
  "🛸 Sky-Scooter Racing — laps around the castle spires",
  "🏆 Star-Virtue Tournament — house points for kindness + craft",
];
const SPELLS = ["Lumora (soft lantern light)", "Bubblina (harmless bubble shield)", "Featherfall (slow float)", "Echochime (find lost things by song)", "Bloomara (instant flower trail)", "Snugwarm (cozy warmth aura)"];


const SCENE_QUESTS = [
  { id: "arrival", icon: "⛵", title: "Arrival by Sky-Boat", place: "Nebula Docks → Great Hall", cast: "Headmistress Luma Starwell", game: "Star-catch reaction", reward: "House scarf cosmetic + 20 ⭐",
    stages: ["Sail the sky-boat through lantern buoys", "Dorm constellation ceremony — the stars choose with you", "Meet your house mates and companion bunk"],
    line: "\"Welcome to Magic Pot World. Your constellation has been expecting you.\"" },
  { id: "focus-tool", icon: "🪄", title: "Choosing Your Star-Rod", place: "Village market wandwright", cast: "Shopkeeper Sorrel", game: "Pattern tracing", reward: "Original star-rod skin + 15 ⭐",
    stages: ["Try three star-rods — each sparks a different color", "Trace the sparkle pattern your rod loves", "Name your rod and inscribe it in your spellbook"],
    line: "\"The rod chooses the wizard, dear — mostly by showing off.\"" },
  { id: "potion-mishap", icon: "🧪", title: "First Potion Class Mishap", place: "Potion towers", cast: "Professor Thistledown", game: "Potion mixing memory", reward: "Golden ladle badge + 20 ⭐",
    stages: ["Brew a color-change potion in the Potion Lab core", "A classmate's cauldron bubbles over — clean the sparkle spill", "Re-brew together and earn Thistledown's rare nod"],
    line: "\"Five points to whoever mops with magic AND manners.\"" },
  { id: "flying-lesson", icon: "🛸", title: "Flying Lesson & Sky-Sport Match", place: "Sky-race course", cast: "Groundskeeper Gulliver", game: "Sky-scooter race", reward: "Comet trail + 25 ⭐",
    stages: ["First hover lesson over the creature gardens", "Slalom the spire rings against Rival Rowan", "House sky-sport match — score through the moon hoops"],
    line: "\"Lean with the wind, laugh at the wobbles, and never race a goose.\"" },
  { id: "library-mystery", icon: "📚", title: "Enchanted Library After Hours", place: "Library stacks", cast: "Madame Quillfeather", game: "Hidden-object hunt", reward: "Secret passage map + 25 ⭐",
    stages: ["Earn a moonlight library pass by solving the riddle shelf", "Find three whispering books before the candles dim", "Decode the margin note — a Three Hidden Moons clue fragment"],
    line: "\"The books whisper only to readers who whisper back politely.\"" },
  { id: "moonshade-woods", icon: "🌲", title: "Moonshade Woods Creature Rescue", place: "Creature gardens → woods", cast: "Keeper Bramble", game: "Creature feeding rhythm", reward: "Moon-fox companion skin + 30 ⭐",
    stages: ["Follow glowing pawprints beyond the garden gate", "Calm the startled moon-fox with snacks and song", "Lead the herd home by lantern light with your team"],
    line: "\"Creatures trust gentle hands and patient snacks. In that order.\"" },
  { id: "great-hall-feast", icon: "🕯️", title: "Great Hall Feast of Floating Candles", place: "Great hall", cast: "Willa the Wisp", game: "Candle-lighting timing", reward: "Feast crown cosmetic + 20 ⭐",
    stages: ["Light 100 floating candles with sparkle spells", "Seat the spirit guests by their favorite centuries", "Lead the house toast — kindness points for every table"],
    line: "\"I died centuries ago and still never miss pudding night.\"" },
  { id: "secret-passages", icon: "🗺️", title: "Secret Passages Map Hunt", place: "Castle passages", cast: "Rival Rowan", game: "Maze memory", reward: "Passage shortcut unlock + 30 ⭐",
    stages: ["Find the portrait that winks twice", "Map three passages behind tapestries and statues", "Race Rowan through the shortcuts — winner buys butter-fizz"],
    line: "\"I know a shortcut. I also know three wrong turns. Choose wisely.\"" },
  { id: "exams", icon: "🎓", title: "Potion Exam & Spell Trials", place: "Exam hall + duel arena", cast: "Professor Thistledown", game: "Spell pattern tracing", reward: "Star-virtue certificate + 35 ⭐",
    stages: ["Brew the exam potion from memory in the Lab", "Sparkle-duel trials — shield, bubble, featherfall (family-safe)", "Present your invented spell to the examiners"],
    line: "\"Exams measure courage as much as correctness. Breathe, then brew.\"" },
  { id: "tournament", icon: "🏆", title: "Academy Tournament of Three Trials", place: "Arena + lake + maze garden", cast: "Headmistress Luma Starwell", game: "Tri-trial mini-game gauntlet", reward: "Tournament laurel + 50 ⭐",
    stages: ["Trial of Water — pearl dive with the lake choir", "Trial of Air — sky-scooter relay around the spires", "Trial of Heart — maze garden where helping rivals wins"],
    line: "\"Champions are crowned here for heart first, speed second.\"" },
  { id: "village-festival", icon: "🎪", title: "Village Festival Errands", place: "Village market", cast: "Shopkeeper Sorrel", game: "Market memory + rhythm dance", reward: "Festival robe cosmetic + 20 ⭐",
    stages: ["Deliver potion orders to five market stalls", "Win the butter-fizz tasting (hiccup bubbles included)", "Dance the lantern reel with your companion"],
    line: "\"Festival rule one: everybody eats. Rule two: see rule one.\"" },
  { id: "tower-spirit", icon: "👻", title: "Spirit of the Towers", place: "North tower", cast: "Willa the Wisp", game: "Echochime listening", reward: "Spirit friend + aura effect + 30 ⭐",
    stages: ["Follow Willa's giggles up the turning stairs", "Hear her story and find her lost locket star", "Throw her a tower-top birthday with the whole house"],
    line: "\"Being a spirit is lovely, but birthdays need friends.\"" },
  { id: "celebration", icon: "🎆", title: "Final Academy Celebration", place: "Great hall → observatory", cast: "Whole cast", game: "Firework rhythm finale", reward: "Graduation star + Three Hidden Moons clue + 60 ⭐",
    stages: ["House points ceremony — every virtue honored", "Firework spell finale over the nebula clouds", "Headmistress reveals a hidden-moon clue for the Three Hidden Moons"],
    line: "\"You arrived by sky-boat. You leave by starlight. Come back soon.\"" },
];

export default function MagicPotWorldClient() {
  const [picked, setPicked] = useState<string[]>([]);
  const [brewMsg, setBrewMsg] = useState("");
  const [spell, setSpell] = useState(SPELLS[0]);
  const [spellName, setSpellName] = useState("");
  const [house, setHouse] = useState(HOUSES[0].name);
  const [classesDone, setClassesDone] = useState<boolean[]>(CLASSES.map(() => false));
  const [mixSeq, setMixSeq] = useState<string[]>([]);
  const [mixGuess, setMixGuess] = useState<string[]>([]);
  const [mixPhase, setMixPhase] = useState<"idle" | "show" | "input" | "won" | "lost">("idle");
  const [openQuest, setOpenQuest] = useState(SCENE_QUESTS[0].id);
  const [questDone, setQuestDone] = useState<string[]>([]);

  const potion = useMemo(() => {
    const ings = INGREDIENTS.filter((i) => picked.includes(i.name));
    if (ings.length < 2) return null;
    const traits = ings.map((i) => i.trait);
    return {
      name: `Potion of ${traits[0][0].toUpperCase() + traits[0].slice(1)} ${traits[1][0].toUpperCase() + traits[1].slice(1)}`,
      color: ings[0].color,
      effect: `A ${traits.join(", ")} brew: sip for a storybook boost of ${traits[0]} energy with a ${traits[traits.length - 1]} afterglow. Cosmetic/story effect only — no real-world claims.`,
      recipe: ings.map((i) => i.name).join(" + "),
    };
  }, [picked]);

  useEffect(() => {
    try { setQuestDone(JSON.parse(localStorage.getItem("magic-pot-quests") || "[]")); } catch { /* ignore */ }
  }, []);
  const toggleQuest = (id: string) => {
    const next = questDone.includes(id) ? questDone.filter((x) => x !== id) : [...questDone, id];
    setQuestDone(next);
    try { localStorage.setItem("magic-pot-quests", JSON.stringify(next)); } catch { /* ignore */ }
  };
  const toggleIng = (name: string) =>
    setPicked((p) => p.includes(name) ? p.filter((x) => x !== name) : [...p.slice(-3), name]);

  const brew = () => {
    if (!potion) { setBrewMsg("Pick at least 2 ingredients first — nothing charged, brewing practice is free."); return; }
    setBrewMsg(`🧪 Brewed ${potion.name}! Professor Thistledown nods: "Fine fizz, fine color." Save it to your spellbook or share the recipe card.`);
    try {
      const saved = JSON.parse(localStorage.getItem("magic-pot-potions") || "[]");
      localStorage.setItem("magic-pot-potions", JSON.stringify([...saved, potion].slice(-30)));
    } catch { /* ignore */ }
  };
  const exportRecipe = () => {
    if (!potion) return;
    const blob = new Blob([`${potion.name}\nRecipe: ${potion.recipe}\nEffect: ${potion.effect}\nBrewed at Magic Pot World, Magic of AI Multiverse.`], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "magic-pot-recipe.txt"; a.click();
    URL.revokeObjectURL(a.href);
  };
  const startMix = () => {
    const seq = Array.from({ length: 4 }, () => INGREDIENTS[Math.floor(Math.random() * INGREDIENTS.length)].name);
    setMixSeq(seq); setMixGuess([]); setMixPhase("show");
    setTimeout(() => setMixPhase("input"), 2800);
  };
  const tapMix = (name: string) => {
    if (mixPhase !== "input") return;
    const next = [...mixGuess, name]; setMixGuess(next);
    if (mixSeq[next.length - 1] !== name) { setMixPhase("lost"); return; }
    if (next.length === mixSeq.length) setMixPhase("won");
  };

  return (
    <Card title="🪄 Magic Pot World — wizard academy planet">
      <p className="text-sm text-slate-300">
        A floating castle academy above nebula clouds: potion towers, enchanted library, creature
        gardens, sky-race course, sparkle-duel arena, dorm constellations, great-hall feasts,
        secret passages and a village market — spaceship dock at the castle spire. Featured flagship
        among the 250,000 movie-scene worlds, all original: our houses, spells, cast and quests.
      </p>

      {/* CORE FIRST */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section aria-label="Potion Lab core tool" className="rounded-3xl border border-emerald-300/30 bg-emerald-500/5 p-4">
          <p className="text-sm font-black text-white">🧪 Potion Lab — core tool, use it right now</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Pick 2–4 ingredients, brew an original potion, export the recipe. Quests and classes below never gate the lab.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {INGREDIENTS.map((i) => (
              <button key={i.name} type="button" aria-pressed={picked.includes(i.name)}
                onClick={() => toggleIng(i.name)}
                className={`min-h-[44px] rounded-full px-3 text-xs font-bold ${picked.includes(i.name) ? "text-black" : "bg-white/10 text-white hover:bg-white/20"}`}
                style={picked.includes(i.name) ? { background: i.color } : undefined}>
                {i.name}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-4">
            <svg viewBox="0 0 100 130" className="h-28 shrink-0" role="img" aria-label={potion ? `${potion.name} bottle` : "Empty potion bottle"}>
              <rect x="40" y="6" width="20" height="22" rx="4" fill="#92400e" />
              <path d="M38 28 L62 28 L78 66 Q88 118 50 122 Q12 118 22 66 Z" fill={potion ? potion.color : "#334155"} opacity=".9" />
              <circle cx="42" cy="88" r="6" fill="#fff" opacity=".55" /><circle cx="60" cy="102" r="4" fill="#fff" opacity=".45" />
              <circle cx="54" cy="72" r="3" fill="#fff" opacity=".6" />
            </svg>
            <div className="min-w-0">
              <p className="text-base font-black text-white">{potion ? potion.name : "Your potion awaits…"}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{potion ? potion.effect : "Combine ingredients to discover original brews — dreamy, brave, calm, joyful and more."}</p>
              {potion && <p className="mt-1 text-[11px] text-slate-400">Recipe: {potion.recipe}</p>}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={brew} className="btn-primary min-h-[48px] px-4 text-sm font-bold">🧪 Brew it</button>
            <button type="button" onClick={exportRecipe} disabled={!potion}
              className="btn-ghost min-h-[48px] px-4 text-sm disabled:opacity-40">📇 Export recipe card</button>
          </div>
          {brewMsg && <p className="mt-2 text-xs font-semibold text-amber-100" aria-live="polite">{brewMsg}</p>}
        </section>

        <section aria-label="Spellbook creator" className="rounded-3xl border border-violet-300/25 bg-violet-500/5 p-4">
          <p className="text-sm font-black text-white">📖 Spellbook Creator + Houses</p>
          <label className="mt-2 block text-xs font-semibold text-slate-300">Learn an original spell
            <select aria-label="Original spell" value={spell} onChange={(e) => setSpell(e.target.value)}
              className="mt-1 w-full rounded-lg bg-black/40 px-3 py-2.5 text-sm text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500">
              {SPELLS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="mt-2 block text-xs font-semibold text-slate-300">Invent your own spell name
            <input aria-label="Your original spell name" value={spellName}
              onChange={(e) => setSpellName(e.target.value)} placeholder="e.g. Starwhisper"
              className="mt-1 w-full rounded-lg bg-black/40 px-3 py-2.5 text-sm text-slate-100 outline-none ring-1 ring-white/10 focus:ring-violet-500" />
          </label>
          <p className="mt-2 text-xs text-slate-300">
            {spellName.trim()
              ? `✨ "${spellName.trim()}" inscribed in your spellbook beside ${spell.split(" ")[0]}. Original spells only — famous spell names stay in their own worlds.`
              : `Currently studying ${spell}. Name your own spell to inscribe it.`}
          </p>
          <p className="mt-3 text-xs font-bold text-white">🏰 Dorm constellations — pick your house</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {HOUSES.map((h) => (
              <button key={h.name} type="button" aria-pressed={house === h.name} onClick={() => setHouse(h.name)}
                className={`min-h-[44px] rounded-full px-3 text-xs font-bold ${house === h.name ? "text-black" : "bg-white/10 text-white hover:bg-white/20"}`}
                style={house === h.name ? { background: h.color } : undefined}>
                {h.name} · {h.virtue}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">Avatar/companion robes + hats adapt to {house} colors on this planet; identity stays yours everywhere.</p>
        </section>
      </div>

      {/* WORLD LAYER ON TOP */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section aria-label="Classes and quests" className="rounded-3xl border border-white/10 bg-black/40 p-4">
          <p className="text-sm font-black text-white">🎓 Classes &amp; quest chain</p>
          <ol className="mt-2 space-y-2">
            {CLASSES.map((c, i) => (
              <li key={c}>
                <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-200">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={classesDone[i]}
                    onChange={() => setClassesDone(classesDone.map((v, j) => (j === i ? !v : v)))}
                    aria-label={`Class ${i + 1}: ${c}`} />
                  <span className={classesDone[i] ? "line-through opacity-70" : ""}>{c}</span>
                </label>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-slate-300">
            {classesDone.every(Boolean)
              ? "🏆 Term complete! Headmistress Luma awards house points and whispers a Three Hidden Moons clue…"
              : "Finish the term solo or with your team (avatar + companion + cast). A Three Hidden Moons clue hides somewhere in the library stacks."}
          </p>
          <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <p className="text-sm font-bold text-white">🎮 Mini-game: Potion Mixing Memory</p>
            <p className="mt-0.5 text-[11px] text-slate-400">Memorize Professor Thistledown&apos;s 4-ingredient order, then tap it back.</p>
            {mixPhase === "show" && <p className="mt-2 text-sm font-bold text-amber-200" aria-live="polite">{mixSeq.join(" → ")}</p>}
            {(mixPhase === "idle" || mixPhase === "lost" || mixPhase === "won") && (
              <button type="button" onClick={startMix} className="btn-primary mt-2 min-h-[44px] px-4 text-sm font-bold">
                {mixPhase === "won" ? "🏆 Perfect brew! Play again" : mixPhase === "lost" ? "💨 Fizzled — try again" : "▶ Watch the recipe"}
              </button>
            )}
            {mixPhase === "input" && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {INGREDIENTS.map((i) => (
                  <button key={i.name} type="button" onClick={() => tapMix(i.name)}
                    className="min-h-[44px] rounded-full bg-white/10 px-2.5 text-[11px] font-bold text-white hover:bg-white/20">{i.name}</button>
                ))}
                <span className="self-center text-xs text-slate-400">{mixGuess.length}/4</span>
              </div>
            )}
          </div>
        </section>
        <section aria-label="Magic Pot World cast" className="rounded-3xl border border-white/10 bg-black/40 p-4">
          <p className="text-sm font-black text-white">🎭 Academy cast — speech-to-speech ready</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {CAST.map((c) => (
              <li key={c.name} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                <p className="text-sm font-bold text-white">{c.name}</p>
                <p className="text-[11px] text-slate-300">{c.role} · voice: {c.voice}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-slate-400">
            Storybook cinematic style family. Talk with cast in the planet sheet / Haven;
            they give class hints, creature-care tips and hidden-moon clues.
          </p>
        </section>
      </div>

      <section aria-label="Magic Pot World scene quest arc" className="mt-4 rounded-3xl border border-amber-300/25 bg-black/40 p-4">
        <p className="text-sm font-black text-white">🎬 Scene Quest Arc — a school year of adventures ({questDone.length}/{SCENE_QUESTS.length} complete)</p>
        <p className="mt-0.5 text-[11px] text-slate-400">
          Original wizard-school moments with Magic Pot World cast and places — solo or with your
          team (avatar + companion), checkpoints save, hints free, CGI movie-mode moments at each
          finale. The Potion Lab and Spellbook above stay usable without quest gating.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Scene quests">
          {SCENE_QUESTS.map((q, i) => (
            <button key={q.id} type="button" role="tab" aria-selected={openQuest === q.id}
              onClick={() => setOpenQuest(q.id)}
              className={`min-h-[44px] rounded-full px-3 text-xs font-bold ${openQuest === q.id ? "bg-amber-400 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>
              {q.icon} {i + 1}. {q.title}{questDone.includes(q.id) ? " ✓" : ""}
            </button>
          ))}
        </div>
        {SCENE_QUESTS.filter((q) => q.id === openQuest).map((q) => (
          <article key={q.id} className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <h3 className="text-lg font-black text-white">{q.icon} {q.title}</h3>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">{q.place} · with {q.cast} · mini-game: {q.game}</p>
            <p className="mt-2 text-sm italic text-slate-200">{q.line}</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-200">
              {q.stages.map((st) => <li key={st}>{st}</li>)}
            </ol>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => toggleQuest(q.id)} aria-pressed={questDone.includes(q.id)}
                className={`min-h-[48px] rounded-xl px-4 text-sm font-bold ${questDone.includes(q.id) ? "bg-emerald-500/25 text-emerald-100" : "btn-primary"}`}>
                {questDone.includes(q.id) ? "✓ Quest complete — replay anytime" : "▶ Play stages & mark complete"}
              </button>
              <span className="text-xs font-bold text-amber-200">Reward: {q.reward}</span>
            </div>
          </article>
        ))}
      </section>
      <PlanetPackagePanel cls="featured" featured name="Magic Pot World" genre="Wizard Fantasy" setting="floating castle academy above nebula clouds" coreLabel="Potion Lab + Spellbook" castNames={["Headmistress Luma Starwell","Professor Thistledown","Rival Rowan"]} />
      <PlanetQuestLayer planet="Magic Pot World" galaxy="Story"
        skills={["potion brewing", "spellcraft", "creature care"]} coreLabel="Potion Lab + Spellbook" />
      <AvatarMovementStage scene={flagshipScene("magic-pot")} />
      <FlagshipDepthPanel id="magic-pot-world" />
    </Card>
  );
}
