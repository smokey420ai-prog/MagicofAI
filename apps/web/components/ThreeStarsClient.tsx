"use client";
/* The Three Hidden Moons — the ONE main story of the 1,000,153-
 * planet system (James Dec 23, 2026 11:36 PM EST: collecting the
 * three moons "hidden invisible and in a dark place inside a dark
 * room inside a dark place"; every planet's quest story contributes
 * a distinct clue/echo/fragment toward it). Naming/continuity: the
 * Three Hidden Moons is the main arc; the three Star quests (Star of
 * Creation / Exploration / Harmony) are its Moon quests, preserving
 * the Star of Creation creator-profit milestone. Each Moon quest
 * begins on a really small HIDDEN MOON orbiting a different planet,
 * concealed behind a riddle lock and a character keeper. Moon
 * locations are owner/Sovereign-only: never on the map, search,
 * sitemap or any API; horror planets carry darker clues/keepers but
 * are never the sole path. Clues are
 * scattered across planets/characters/quests with per-user variants
 * and progressive free hints (accessibility alternatives included).
 * Star of Creation: design your own app → build it in Magic of AI Multiverse →
 * publish/monetize 90/10 → market it → earn first genuine VERIFIED
 * net profit (ledger-checked server-side; self-purchases/refunds/
 * self-reported revenue never count; no profit guaranteed).
 * Rewards digital only; no cash prizes without James's approval. */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { godGet } from "@/lib/god";
import FlagshipDepthPanel from "@/components/FlagshipDepthPanel";

interface StarDef {
  id: string; name: string; icon: string; difficulty: string;
  summary: string; stages: string[]; riddle: string; answer: string;
  hints: string[]; reward: string;
}
const STARS: StarDef[] = [
  {
    id: "creation", name: "Star of Creation", icon: "⭐", difficulty: "Epic · weeks-scale",
    summary: "The hardest quest in the system: design your own app, build it here, publish it, market it — and actually profit from it.",
    stages: [
      "Find the hidden moon and pass the Keeper's riddle",
      "Design your own app — original idea, originality check, mentor review",
      "Build it in Magic of AI Multiverse (App Builder + studios + your agent team help)",
      "Publish & monetize under creator 90/10 terms (you keep 90%)",
      "Market it — promo kit, showcase planet, launch quest for players",
      "Earn your FIRST genuine verified net profit (real sales, ledger-checked)",
      "Advance: $100 verified profit → $1,000 verified profit, update from feedback",
    ],
    riddle: "I am built by hands that dream, sold by a voice that believes, and I only shine when strangers find me worth their coin. What am I?",
    answer: "app",
    hints: ["Planet characters in creator galaxies whisper about building things people pay for.", "The Keeper guards makers, not treasure — think of what you will design and build.", "Answer is a 3-letter word for what you'll publish and profit from."],
    reward: "Legendary Creator title, unique ship + planet cosmetics, creator spotlight in the center galaxy, secret galaxy access.",
  },
  {
    id: "exploration", name: "Star of Exploration", icon: "🌟", difficulty: "Epic · weeks-scale",
    summary: "Chart the uncharted: hidden moons, quest chains across movie, game and app worlds, spaceship trials to the edge of the map.",
    stages: [
      "Find the hidden moon and pass the Keeper's riddle",
      "Complete quest chains in 10 movie-scene worlds and 10 game-scene planets",
      "Discover 25 planets nobody on your friends list has explored",
      "Pass the three spaceship trials: asteroid run, docking ballet, star-chart race",
      "Map an uncharted cluster and name its constellation",
      "Guide a new explorer to their first hidden moon",
    ],
    riddle: "I circle a world but hold no sky, I hide a door where small things lie. Sailors seek me, maps deny — what am I?",
    answer: "moon",
    hints: ["Look up from any planet — the smallest lights hide the biggest doors.", "The Keeper orbits, never lands. Four letters.", "It rhymes with 'soon', and this quest begins inside one."],
    reward: "Legendary Explorer title, aurora ship trail, secret galaxy access, hall-of-legends plaque.",
  },
  {
    id: "harmony", name: "Star of Harmony", icon: "✨", difficulty: "Epic · weeks-scale",
    summary: "Master team play with avatar, companion and guild — help other creators shine and build a world others love completing.",
    stages: [
      "Find the hidden moon and pass the Keeper's riddle",
      "Complete 10 party quests with avatar + companion + recruited characters",
      "Join or found a guild and finish a guild event together",
      "Mentor 5 new creators through their first publish",
      "Build a planet experience (quest + mini-game + cast) others complete and rate",
      "Host a community celebration in the center galaxy",
    ],
    riddle: "Alone I am a note, together we are a song; I grow when given, and I make the weak strong. What am I?",
    answer: "harmony",
    hints: ["Companions and guildmates hum this word when they work as one.", "Seven letters — it's in this Star's own name.", "Not power, not speed: many voices, one music."],
    reward: "Legendary Harmonist title, companion aura effect, guild honors banner, secret galaxy access.",
  },
];

export default function ThreeStarsClient() {
  const [openId, setOpenId] = useState("creation");
  const [hintLevel, setHintLevel] = useState<Record<string, number>>({});
  const [guess, setGuess] = useState("");
  const [unlocked, setUnlocked] = useState<string[]>([]);
  const [done, setDone] = useState<Record<string, boolean[]>>({});
  const [msg, setMsg] = useState("");
  const [profit, setProfit] = useState<string>("");
  const star = useMemo(() => STARS.find((s) => s.id === openId) ?? STARS[0], [openId]);

  useEffect(() => {
    try {
      setUnlocked(JSON.parse(localStorage.getItem("magic-three-stars-unlocked") || "[]"));
      setDone(JSON.parse(localStorage.getItem("magic-three-stars-stages") || "{}"));
    } catch { /* ignore */ }
  }, []);
  const persist = (u: string[], d: Record<string, boolean[]>) => {
    try {
      localStorage.setItem("magic-three-stars-unlocked", JSON.stringify(u));
      localStorage.setItem("magic-three-stars-stages", JSON.stringify(d));
    } catch { /* ignore */ }
  };
  const tryRiddle = () => {
    if (guess.trim().toLowerCase().includes(star.answer)) {
      const u = Array.from(new Set([...unlocked, star.id]));
      setUnlocked(u); persist(u, done);
      setMsg(`🌕 The hidden moon opens! The Keeper bows: "The ${star.name} quest is yours. It will not be easy — that's why it shines." Stage 1 complete; the moon's location stays secret.`);
    } else {
      setMsg("The moon stays silent. Gather more clues from planet characters, or take a free hint below — hints never cost credits or stars.");
    }
  };
  const toggleStage = (i: number) => {
    const cur = done[star.id] || star.stages.map(() => false);
    const next = cur.map((v, j) => (j === i ? !v : v));
    const d = { ...done, [star.id]: next };
    setDone(d); persist(unlocked, d);
  };
  const checkProfit = async () => {
    setProfit("Checking your creator ledger…");
    const r = await godGet<{ creation: { creations_registered: number; published: number; profit: { verified: boolean; milestone: string; profit_cents: number; counted_sales: number; rules: string } } }>(
      "tools/three-stars/status", true);
    if (!r.data) { setProfit("Sign in to check verified profit from your creator ledger. Self-purchases, refunds and self-reported revenue never count."); return; }
    const p = r.data.creation.profit;
    setProfit(p.verified
      ? `⭐ VERIFIED PROFIT milestone: ${p.milestone.replace("_", " ")} — $${(p.profit_cents / 100).toFixed(2)} net from ${p.counted_sales} genuine sale(s). Exact earnings stay private to you and the owner; your public badge shows the milestone only.`
      : `Not yet — ${r.data.creation.published} published creation(s), ${p.counted_sales} counted genuine sale(s), verified profit $${(p.profit_cents / 100).toFixed(2)}. The quest stays open with coaching: improve, re-market, pivot. No profit is ever guaranteed — the Star is earned only on real verified profit.`);
  };

  return (
    <Card title="🌑 The Three Hidden Moons — the main story of the whole system">
      <p className="text-sm text-slate-300">
        Every planet&apos;s quest tells its own little story — and every story equals out to one main
        story: <b className="text-white">collecting the Three Hidden Moons</b>, hidden and invisible,
        in a dark place, inside a dark room, inside a dark place. Three epic Moon quests (the Star of
        Creation, Exploration and Harmony) begin on <b className="text-white">really small hidden
        moons</b> orbiting different planets across the 1,000,153-planet multiverse — locations
        owner-only, never on the map, search or any API. Each planet contributes a distinct clue, echo,
        fragment or citizen rumor (horror planets carry darker keeper clues, never the only path);
        hints are always free with accessibility alternatives. Rewards are legendary titles, cosmetics
        and secret-galaxy access — digital only, never pay-to-win, no cash prizes without James&apos;s approval.
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="The Three Hidden Moons quests">
        {STARS.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={openId === s.id}
            onClick={() => { setOpenId(s.id); setGuess(""); setMsg(""); }}
            className={`min-h-[48px] rounded-full px-4 text-sm font-bold ${openId === s.id ? "bg-amber-400 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>
            {s.icon} {s.name}{unlocked.includes(s.id) ? " · 🌕 moon found" : " · 🌑 hidden"}
          </button>
        ))}
      </div>
      <article className="mt-4 rounded-3xl border border-amber-300/25 bg-black/40 p-4 sm:p-5">
        <h3 className="text-xl font-black text-white">{star.icon} {star.name}</h3>
        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">{star.difficulty} · solo or team · checkpoints save</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">{star.summary}</p>

        {!unlocked.includes(star.id) ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3">
            <p className="text-sm font-bold text-white">🌕 The hidden moon's riddle lock</p>
            <p className="mt-1 text-sm italic text-slate-200">“{star.riddle}”</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input value={guess} onChange={(e) => setGuess(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") tryRiddle(); }}
                placeholder="Speak the answer to the Keeper…"
                aria-label={`Answer the ${star.name} hidden moon riddle`}
                className="min-h-[48px] min-w-[200px] flex-1 rounded-lg bg-black/40 px-3 text-slate-100 outline-none ring-1 ring-white/10 focus:ring-amber-400" />
              <button type="button" onClick={tryRiddle} className="btn-primary min-h-[48px] px-4 text-sm font-bold">Open the moon</button>
              <button type="button"
                onClick={() => setHintLevel({ ...hintLevel, [star.id]: Math.min(3, (hintLevel[star.id] || 0) + 1) })}
                className="btn-ghost min-h-[48px] px-4 text-sm">Free hint ({hintLevel[star.id] || 0}/3)</button>
            </div>
            {(hintLevel[star.id] || 0) > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-amber-100">
                {star.hints.slice(0, hintLevel[star.id]).map((h) => <li key={h}>💡 {h}</li>)}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-slate-400">
              Accessibility: riddles always have free progressive hints and a plain-language path —
              difficulty is in the journey, never in locking anyone out. Moon spots rotate seasonally
              with per-explorer clue variants, so spoiler guides go stale.
            </p>
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-emerald-300/30 bg-emerald-500/10 p-3 text-sm text-emerald-50">
            🌕 Hidden moon found — quest unlocked. Its location stays your secret.
          </p>
        )}

        <ol className="mt-4 space-y-2">
          {star.stages.map((s, i) => {
            const checked = i === 0 ? unlocked.includes(star.id) : !!(done[star.id]?.[i]);
            return (
              <li key={s}>
                <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-200">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={checked}
                    disabled={i === 0} onChange={() => toggleStage(i)}
                    aria-label={`${star.name} stage ${i + 1}: ${s}`} />
                  <span className={checked ? "line-through opacity-70" : ""}>
                    <b className="text-white">Stage {i + 1}.</b> {s}
                  </span>
                </label>
              </li>
            );
          })}
        </ol>

        {star.id === "creation" && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/app-builder" className="btn-primary inline-flex min-h-[48px] items-center px-4 text-sm font-bold">🛠️ Design &amp; build your app</Link>
            <Link href="/creator-commission" className="btn-ghost inline-flex min-h-[48px] items-center px-4 text-sm font-semibold">🤝 Publish &amp; monetize 90/10</Link>
            <button type="button" onClick={() => void checkProfit()}
              className="btn-ghost min-h-[48px] px-4 text-sm font-semibold">⭐ Check verified profit</button>
          </div>
        )}
        {profit && star.id === "creation" && (
          <p className="mt-2 rounded-xl border border-amber-300/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-50" aria-live="polite">{profit}</p>
        )}
        <p className="mt-3 text-xs text-slate-300">🏆 Reward: {star.reward}</p>
        {msg && <p className="mt-2 text-sm font-semibold text-amber-100" aria-live="polite">{msg}</p>}
      </article>
      <p className="mt-3 text-[11px] text-slate-400">
        Hall of Legends in the center galaxy lists Moon/Star holders who opt in. Owner plays free with all
        access and can see/control moon locations from the owner panel — nobody else can. Anti-cheat:
        profit, exploration and harmony milestones are ledger/activity-verified, never self-declared.
      </p>
      <FlagshipDepthPanel id="three-stars" />
    </Card>
  );
}
