"use client";
/* Team Magic Avenge (Dec 23, 2026 — James's planet name): featured
 * movie-scene world combining general superhero-team cosmic-battle
 * archetypes from ensemble hero films, ORIGINAL implementation only.
 * No studio/franchise titles, character names/likenesses/costumes,
 * cosmic-gem concepts, dialogue, specific scenes/plot, logos
 * or music in UI. Villain, heroes, Star Shards, zones and quests are
 * Magic of AI Multiverse originals. Family-safe cartoon action, no gore.
 * CORE FIRST: Hero Forge (identity/powers/costume/emblem/team
 * builder) usable immediately; scene quest arc + mini-games on top.
 * Owner all free; credit-paid actions need no owner approval. */
import { useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";
import PlanetPackagePanel from "@/components/PlanetPackagePanel";
import PlanetQuestLayer from "@/components/PlanetQuestLayer";
import FlagshipDepthPanel from "@/components/FlagshipDepthPanel";
import AvatarMovementStage from "@/components/AvatarMovementStage";
import { flagshipScene } from "@/lib/fineDetailV31";

const POWERS = ["Starlight Blasts", "Storm Calling", "Mystic Portals", "Super Strength", "Sky Flight", "Tech Armor", "Nature Binding", "Time Echoes", "Crystal Shields", "Speed Comet"];
const ROLES = ["Captain", "Inventor", "Thunder Guardian", "Mystic", "Archer Scout", "Powerhouse", "Cosmic Traveler", "Young Hero"];
const EMBLEMS = ["⭐ Star", "☄️ Comet", "🛡️ Shield", "🌌 Galaxy", "🔥 Ember", "❄️ Frost", "🌿 Leaf", "⚡ Bolt"];
const CAST = [
  { name: "Captain Aurora Vale", role: "Team captain", power: "Starlight shield & rally call", voice: "bold, warm" },
  { name: "Professor Gizmo Hart", role: "Inventor", power: "Tech armor & gadget drones", voice: "fast, witty" },
  { name: "Tova Thunderpeak", role: "Thunder guardian", power: "Storm hammer of the sky forge", voice: "booming laugh" },
  { name: "Doctor Lumen", role: "Mystic", power: "Portal rings & time echoes", voice: "calm, mysterious" },
  { name: "Wren Arrowood", role: "Archer scout", power: "Trick star-arrows", voice: "dry, loyal" },
  { name: "Bruno Boulderheart", role: "Powerhouse", power: "Gentle giant strength", voice: "soft rumble" },
  { name: "Captain Comet Reyes", role: "Cosmic traveler", power: "Starship + blasters", voice: "cocky, kind" },
  { name: "Pip Starling", role: "Young hero", power: "Web-like star-silk swings", voice: "eager, funny" },
  { name: "The Shard Collector", role: "Villain — cosmic collector", power: "Seeks the Star Shards to unmake galaxies", voice: "velvet menace" },
  { name: "Elder Starforge", role: "Mentor of the Forge of Stars", power: "Forges hero gear from starlight", voice: "ancient warmth" },
];
const QUESTS = [
  { id: "assemble", icon: "📣", title: "Assemble the Team", place: "Hero HQ sky-city", game: "Recruit memory match", reward: "Team emblem + 20 ⭐",
    stages: ["Answer Captain Aurora's rally call at HQ", "Recruit heroes across city, jungle shrine and space dock", "Choose your power and take the team oath"],
    line: "\"One hero is a spark. A team is a sunrise.\"" },
  { id: "city-defense", icon: "🏙️", title: "First City Defense", place: "Sky-city avenues", game: "Shield timing defense", reward: "City Guardian title + 25 ⭐",
    stages: ["Evacuate citizens to star shelters with your companion", "Hold the avenue against collector drones (cartoon sparks, no harm)", "Rebuild the plaza with Bruno and Gizmo"],
    line: "\"We don't just win battles. We protect breakfast, birthdays and bus stops.\"" },
  { id: "shard-race", icon: "💎", title: "Race for the Star Shards", place: "Jungle shrine · ice kingdom · lava forge", game: "Shard puzzle locks", reward: "Shard Keeper badge + 35 ⭐",
    stages: ["Recover the Verdant Shard from the jungle shrine trials", "Protect the Frost Shard in the ice kingdom race", "Hide the Ember Shard where only kindness opens the door"],
    line: "\"The Collector counts shards. We count friends. That's why we win.\"" },
  { id: "forge", icon: "⚒️", title: "Forge of Stars", place: "Forge of Stars", game: "Rhythm hammer timing", reward: "Forged hero gear cosmetic + 30 ⭐",
    stages: ["Gather star-metal from a fallen comet", "Forge your hero gear with Elder Starforge", "Test it in the sparkle-duel arena with Tova"],
    line: "\"Every hero tool should remember the hand that made it.\"" },
  { id: "time-rift", icon: "🌀", title: "Time-Rift Recovery Missions", place: "Time-rift ruins", game: "Memory runes", reward: "Time Echo effect + 40 ⭐",
    stages: ["Step through rifts to earlier zones — changed by the Collector", "Recover lost shard echoes without breaking the timeline", "Choose what to save: a place, a person, or a promise"],
    line: "\"Time is a river. We're just very determined swimmers.\"" },
  { id: "armada", icon: "🚀", title: "Armada Space Battle", place: "Orbit above the sky-city", game: "Spaceship flight race + target defense", reward: "Armada Ace ship trail + 40 ⭐",
    stages: ["Launch your spaceship with Captain Comet's fleet", "Disable collector dreadnoughts' sparkle cannons", "Escort refugee star-boats through the portal lane"],
    line: "\"All ships, all hearts — hold the lane!\"" },
  { id: "final-portal", icon: "🌌", title: "Final Portal Battle", place: "Portal plain", game: "Team boss pattern battle", reward: "Legendary Team title + 60 ⭐",
    stages: ["Every recruited hero arrives through Doctor Lumen's portals", "Break the Collector's shard shield with combined powers", "Scatter the Star Shards back to their guardian planets — no one should hold them all"],
    line: "\"Together. That's the whole plan. That's always been the plan.\"" },
  { id: "aftermath", icon: "🌱", title: "Aftermath: Rebuild & Remember", place: "Memorial garden", game: "Garden building + kindness quests", reward: "Memorial flower aura + 25 ⭐",
    stages: ["Rebuild the sky-city with citizens and heroes", "Plant the memorial garden for brave moments", "Mentor the next young hero who answers the call"],
    line: "\"Heroes are measured by what grows after the battle.\"" },
  { id: "incursion", icon: "👑", title: "Sequel Hook: The Masked Ruler", place: "Collapsing galaxy rift", game: "Incursion defense waves", reward: "Multiverse Defender title + 50 ⭐",
    stages: ["A masked ruler of a collapsing galaxy arrives through the rift", "Defend three galaxies at once with split team squads", "Choose: battle the ruler, or save their people and change the ending"],
    line: "\"Another galaxy is falling. Good thing we brought friends.\"" },
];

export default function TeamMagicAvengeClient() {
  const [heroName, setHeroName] = useState("Nova Guardian");
  const [power, setPower] = useState(POWERS[0]);
  const [role, setRole] = useState(ROLES[0]);
  const [emblem, setEmblem] = useState(EMBLEMS[0]);
  const [suit, setSuit] = useState("#312e81");
  const [cape, setCape] = useState("#f59e0b");
  const [openQuest, setOpenQuest] = useState(QUESTS[0].id);
  const [done, setDone] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  // shield-timing mini-game
  const [shieldPhase, setShieldPhase] = useState<"idle" | "incoming" | "blocked" | "hit">("idle");
  const [shieldScore, setShieldScore] = useState(0);
  const timer = useMemo(() => ({ id: null as ReturnType<typeof setTimeout> | null, at: 0 }), []);

  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem("magic-avenge-quests") || "[]"));
      const hero = localStorage.getItem("magic-avenge-hero");
      if (hero) {
        const h = JSON.parse(hero);
        setHeroName(h.heroName || heroName); setPower(h.power || power);
        setRole(h.role || role); setEmblem(h.emblem || emblem);
        setSuit(h.suit || suit); setCape(h.cape || cape);
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveHero = () => {
    try { localStorage.setItem("magic-avenge-hero", JSON.stringify({ heroName, power, role, emblem, suit, cape })); } catch { /* ignore */ }
    setMsg(`🦸 ${heroName}, ${role} of Team Magic Avenge — ${power}, emblem ${emblem}. Identity saved; your avatar/companion carry it across the multiverse. Sell suit/emblem designs in the creator marketplace at 90/10.`);
  };
  const toggleQuest = (id: string) => {
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    setDone(next);
    try { localStorage.setItem("magic-avenge-quests", JSON.stringify(next)); } catch { /* ignore */ }
  };
  const startShield = () => {
    setShieldPhase("incoming");
    timer.at = Date.now();
    if (timer.id) clearTimeout(timer.id);
    timer.id = setTimeout(() => setShieldPhase("hit"), 1400);
  };
  const block = () => {
    if (shieldPhase !== "incoming") return;
    const ms = Date.now() - timer.at;
    if (timer.id) clearTimeout(timer.id);
    if (ms >= 500 && ms <= 1400) {
      setShieldPhase("blocked"); setShieldScore((s) => s + 1);
    } else setShieldPhase("hit");
  };

  const SEL = "w-full rounded-lg bg-black/40 px-3 py-2.5 text-sm text-slate-100 outline-none ring-1 ring-white/10 focus:ring-amber-400";
  return (
    <Card title="🦸 Team Magic Avenge — hero-team cosmic planet">
      <p className="text-sm text-slate-300">
        Hero headquarters sky-city, cosmic battlefield zones, and an original hero team facing the
        Shard Collector, who seeks the Star Shards to unmake galaxies. Ensemble hero-team spirit,
        rebuilt as Magic of AI Multiverse originals — our heroes, villain, shards, zones and quests.
        Family-safe cartoon action, no gore. Featured among the 250,000 movie-scene worlds.
      </p>

      {/* CORE FIRST: Hero Forge */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(240px,340px)_1fr]">
        <div className="rounded-3xl border border-emerald-300/30 bg-emerald-500/5 p-4">
          <svg viewBox="0 0 260 300" className="w-full" role="img" aria-label={`${heroName} hero suit preview`}>
            <ellipse cx="130" cy="140" rx="120" ry="130" fill={cape} opacity=".22" />
            <path d="M84 150 Q40 250 58 292 L118 250 Z" fill={cape} opacity=".9" />
            <path d="M176 150 Q220 250 202 292 L142 250 Z" fill={cape} opacity=".9" />
            <path d="M82 292 Q90 180 130 172 Q170 180 178 292 Z" fill={suit} />
            <circle cx="130" cy="105" r="44" fill="#f2c9a0" />
            <path d="M86 104 Q88 52 130 50 Q172 52 174 104 Q150 76 130 82 Q110 76 86 104Z" fill="#1f2937" />
            <circle cx="114" cy="108" r="5" fill="#1f2937" /><circle cx="146" cy="108" r="5" fill="#1f2937" />
            <path d="M116 128 Q130 140 144 128" stroke="#1f2937" strokeWidth="4" fill="none" strokeLinecap="round" />
            <circle cx="130" cy="205" r="24" fill={cape} />
            <text x="130" y="214" textAnchor="middle" fontSize="24">{emblem.split(" ")[0]}</text>
            <path d="M88 200 Q50 160 44 112" stroke="#f2c9a0" strokeWidth="16" strokeLinecap="round" fill="none" />
            <path d="M172 200 Q210 240 216 278" stroke="#f2c9a0" strokeWidth="16" strokeLinecap="round" fill="none" />
          </svg>
          <p className="text-center text-base font-black text-white">{heroName}</p>
          <p className="text-center text-xs text-amber-200">{role} · {power} · {emblem}</p>
        </div>
        <section aria-label="Hero Forge core tool" className="rounded-3xl border border-emerald-300/30 bg-emerald-500/5 p-4">
          <p className="text-sm font-black text-white">🦸 Hero Forge — core tool, use it right now</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Design identity, powers, suit and team emblem; build your battle team. Quests below never gate the Forge.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-300">Hero name (original)
              <input aria-label="Hero name" className={`${SEL} mt-1`} value={heroName} onChange={(e) => setHeroName(e.target.value)} /></label>
            <label className="block text-xs font-semibold text-slate-300">Team role
              <select aria-label="Team role" className={`${SEL} mt-1`} value={role} onChange={(e) => setRole(e.target.value)}>
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-300">Power
              <select aria-label="Hero power" className={`${SEL} mt-1`} value={power} onChange={(e) => setPower(e.target.value)}>
                {POWERS.map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-300">Team emblem
              <select aria-label="Team emblem" className={`${SEL} mt-1`} value={emblem} onChange={(e) => setEmblem(e.target.value)}>
                {EMBLEMS.map((e) => <option key={e} value={e}>{e}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-300">Suit color
              <input type="color" aria-label="Suit color" value={suit} onChange={(e) => setSuit(e.target.value)}
                className="mt-1 h-11 w-full cursor-pointer rounded-lg bg-black/40 ring-1 ring-white/10" /></label>
            <label className="block text-xs font-semibold text-slate-300">Cape / glow color
              <input type="color" aria-label="Cape color" value={cape} onChange={(e) => setCape(e.target.value)}
                className="mt-1 h-11 w-full cursor-pointer rounded-lg bg-black/40 ring-1 ring-white/10" /></label>
          </div>
          <button type="button" onClick={saveHero} className="btn-primary mt-3 min-h-[48px] px-4 text-sm font-bold">
            🦸 Save hero identity
          </button>
          <div className="mt-3 rounded-2xl border border-white/10 bg-black/40 p-3">
            <p className="text-sm font-bold text-white">🛡️ Mini-game: Shield Timing Defense · blocks {shieldScore}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">Collector drone spark incoming — raise your shield between 0.5s and 1.4s to block it.</p>
            {shieldPhase === "incoming" ? (
              <button type="button" onClick={block} aria-live="polite"
                className="mt-2 min-h-[56px] w-full rounded-2xl bg-rose-400 text-base font-black text-black">💥 INCOMING — SHIELD NOW!</button>
            ) : (
              <button type="button" onClick={startShield} className="btn-primary mt-2 min-h-[48px] px-4 text-sm font-bold">
                {shieldPhase === "blocked" ? "🛡️ Blocked! Next drone" : shieldPhase === "hit" ? "💫 Sparkled! Try again" : "▶ Start defense"}
              </button>
            )}
          </div>
          {msg && <p className="mt-2 text-xs font-semibold text-amber-100" aria-live="polite">{msg}</p>}
        </section>
      </div>

      {/* CAST */}
      <p className="mt-4 text-sm font-black text-white">🎭 Hero cast — speech-to-speech ready</p>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {CAST.map((c) => (
          <li key={c.name} className="rounded-2xl border border-white/10 bg-black/40 p-3">
            <p className="text-sm font-bold text-white">{c.name}</p>
            <p className="text-[11px] text-slate-300">{c.role} · {c.power} · voice: {c.voice}</p>
          </li>
        ))}
      </ul>

      {/* QUEST ARC */}
      <section aria-label="Team Magic Avenge scene quest arc" className="mt-4 rounded-3xl border border-amber-300/25 bg-black/40 p-4">
        <p className="text-sm font-black text-white">🎬 Scene Quest Arc — two-film-scale saga, original story ({done.length}/{QUESTS.length} complete)</p>
        <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Team quests">
          {QUESTS.map((q, i) => (
            <button key={q.id} type="button" role="tab" aria-selected={openQuest === q.id}
              onClick={() => setOpenQuest(q.id)}
              className={`min-h-[44px] rounded-full px-3 text-xs font-bold ${openQuest === q.id ? "bg-amber-400 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>
              {q.icon} {i + 1}. {q.title}{done.includes(q.id) ? " ✓" : ""}
            </button>
          ))}
        </div>
        {QUESTS.filter((q) => q.id === openQuest).map((q) => (
          <article key={q.id} className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <h3 className="text-lg font-black text-white">{q.icon} {q.title}</h3>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">{q.place} · mini-game: {q.game}</p>
            <p className="mt-2 text-sm italic text-slate-200">{q.line}</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-200">
              {q.stages.map((st) => <li key={st}>{st}</li>)}
            </ol>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => toggleQuest(q.id)} aria-pressed={done.includes(q.id)}
                className={`min-h-[48px] rounded-xl px-4 text-sm font-bold ${done.includes(q.id) ? "bg-emerald-500/25 text-emerald-100" : "btn-primary"}`}>
                {done.includes(q.id) ? "✓ Quest complete — replay anytime" : "▶ Play with my team & mark complete"}
              </button>
              <span className="text-xs font-bold text-amber-200">Reward: {q.reward}</span>
            </div>
          </article>
        ))}
      </section>
      <PlanetPackagePanel cls="featured" featured name="Team Magic Avenge" genre="Superhero" setting="hero headquarters sky-city" coreLabel="Hero Forge" castNames={["Captain Aurora Vale","Tova Thunderpeak","The Shard Collector"]} />
      <PlanetQuestLayer planet="Team Magic Avenge" galaxy="Hero"
        skills={["teamwork", "hero forge", "cosmic defense"]} coreLabel="Hero Forge" />
      <AvatarMovementStage scene={flagshipScene("team-avenge")} />
      <FlagshipDepthPanel id="team-magic-avenge" />
    </Card>
  );
}
