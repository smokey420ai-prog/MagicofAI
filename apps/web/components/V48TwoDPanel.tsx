"use client";
/* v48 2D redesign panel — lazy chunk on every planet. Layered 2D
 * cinematic world backdrop (parallax skyline/weather/particles) +
 * redesigned cast. Preview free; actions keep credit rules. */
import { useMemo } from "react";
import Card from "@/components/Card";
import TwoDCharacter from "@/components/TwoDCharacter";
import { v48World, v48Missions, v48MicroDetail, V48_HONEST } from "@/lib/v48TwoD";

export default function V48TwoDPanel({ planet }: { planet: { id: string; name: string } }) {
  const w = useMemo(() => v48World(planet.id), [planet.id]);
  const missions = useMemo(() => v48Missions(planet.id), [planet.id]);
  const micro = useMemo(() => v48MicroDetail(planet.id), [planet.id]);
  const labels = ["Villager", "Citizen", "Keeper", "Merchant", "Companion", "Guardian"];
  return (
    <Card>
      <section aria-label={`2D cinematic redesign on ${planet.name}`}>
        <h2 className="text-lg font-semibold">🎨 2D cinematic redesign — {planet.name}</h2>
        <p className="mt-1 text-sm opacity-80">
          Characters and villagers redesigned from scratch in layered 2D: realistic
          detail in faces, hair, clothing, materials and painted lighting, blended
          with expressive animation — living faces, breathing, blinking, subtle
          squash-and-stretch idle and emotes. The VR shell, screens and controls
          stay; the world art is 2D. {V48_HONEST}
        </p>
        <div className="relative mt-3 overflow-hidden rounded-2xl" role="img"
          aria-label={`Painted 2D scene: ${w.skyline}, ${w.weather}, ${w.crowd}`}
          style={{ background: "linear-gradient(180deg,#2a1a5e 0%,#7a3a9a 38%,#c85a9a 62%,#3a6ab0 84%,#1c2a4a 100%)", minHeight: 190 }}>
          <svg viewBox="0 0 800 220" className="block w-full" aria-hidden="true">
            {Array.from({ length: 60 }, (_, i) => (
              <circle key={i} cx={(i * 137) % 800} cy={(i * 53) % 110} r={i % 5 === 0 ? 2 : 1.1} fill="#fff" opacity={0.35 + (i % 4) * 0.15} />
            ))}
            <circle cx="680" cy="46" r="26" fill="#ffe9c9" opacity="0.9" />
            <circle cx="670" cy="40" r="22" fill="#3a2a7a" opacity="0.55" />
            {Array.from({ length: 14 }, (_, i) => {
              const x = i * 60 - 10, h = 60 + ((i * 47) % 80);
              return (
                <g key={i}>
                  <rect x={x} y={200 - h} width="46" height={h} rx="6" fill={i % 2 ? "#241a4e" : "#2e2060"} />
                  <path d={`M${x} ${200 - h} L${x + 23} ${178 - h} L${x + 46} ${200 - h} Z`} fill="#171038" />
                  {Array.from({ length: 6 }, (_, j) => (
                    <rect key={j} x={x + 7 + (j % 3) * 13} y={206 - h + Math.floor(j / 3) * 18} width="7" height="9" fill="#ffd98a" opacity={0.55 + ((i + j) % 3) * 0.2} />
                  ))}
                </g>
              );
            })}
            {[90,300,520,700].map((x,i)=>(<g key={x}><path d={`M${x} ${52+i*14} l34 -12 l30 12 l-14 22 l-36 0 Z`} fill="#4a3a8a" opacity="0.9"/><rect x={x+26} y={70+i*14} width="7" height={64-i*8} fill="#aee6ff" opacity="0.55"/><circle cx={x+30} cy={44+i*14} r="3" fill="#ffe9ff"/></g>))}
            {Array.from({length:36},(_,i)=>(<path key={i} d={`M${(i*211)%800} ${(i*67)%150} l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z`} fill="#fff0fa" opacity={0.5+(i%3)*0.2}/>))}
            <rect x="0" y="198" width="800" height="22" fill="#120e2e" />
            <ellipse cx="400" cy="204" rx="330" ry="7" fill="#8ad8ff" opacity="0.18" />
          </svg>
          <div className="absolute inset-x-0 bottom-1 flex flex-wrap items-end justify-center gap-1 px-2">
            {w.cast.map((c, i) => (
              <TwoDCharacter key={i} c={c} label={labels[i]} size={86} />
            ))}
          </div>
        </div>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-white/5 p-3"><dt className="text-sm font-medium">🌦 Weather & light</dt>
            <dd className="mt-1 text-sm opacity-90">{w.weather}; {w.palette}.</dd></div>
          <div className="rounded-xl bg-white/5 p-3"><dt className="text-sm font-medium">🏙 Skyline & crowd</dt>
            <dd className="mt-1 text-sm opacity-90">{w.skyline}; {w.crowd}.</dd></div>
        </dl>
        <div className="mt-3 rounded-xl bg-white/5 p-3" aria-label="Character sheet depth">
          <p className="text-sm font-medium">🧾 Character-sheet depth (original Magic designs)</p>
          <p className="mt-1 text-sm opacity-90">
            Turnaround views · 16 facial expressions · speech phonemes / lip-sync ·
            action poses idle / walk / run / attack / block / command / kneel ·
            costume &amp; material detail · weapons &amp; gear · color palette —
            movable and functional like a human; villagers and citizens carry the
            same graphics detail. Dreamy cinematic grammar: glowing sparkle skin
            and jewelry, pastel nebula sky, crescent moon, floating islands with
            waterfalls and spires, saturated pink / purple / blue cinematic light.
            Similar quality and detail only — never copied characters, likenesses,
            costumes or gallery art; family-safe clothing.
          </p>
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {["#f6cfae","#c85a9a","#7a3a9a","#3a6ab0","#aee6ff","#ffe9a8"].map((c)=>(
              <span key={c} className="h-5 w-9 rounded" style={{background:c}} />))}
          </div>
        </div>
        <div className="mt-3 rounded-xl bg-white/5 p-3" aria-label="Quests and missions on this planet">
          <p className="text-sm font-medium">🗺 Quests &amp; missions — plenty, every planet</p>
          <p className="mt-1 text-sm opacity-90">A good story mission on each planet, each planet its own story different than the last, plus side quests and missions throughout the whole game. Main chapters, side arcs, citizen mini-quests, faction, exploration, daily, weekly and companion missions with rewards and checkpoints. Costs shown first, charged only on success; owner James 0.</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {missions.map((m) => (
              <li key={m.kind} className="rounded-lg bg-black/20 p-2 text-sm">
                <strong>{m.kind}:</strong> {m.title}<br />
                <span className="opacity-85">{m.story}</span><br />
                <span className="opacity-75">Reward: {m.reward}</span>
              </li>))}
          </ul>
        </div>
        <p className="mt-3 text-sm opacity-90"><strong>🔍 Micro-detail here:</strong> {micro.join(" · ")} — maximal layered detail across planets, characters, buildings, sky, props, clothing, quests and stories, scaled by device LOD/FPS and lazy-loaded so phones stay fast.</p>
        <p className="mt-2 text-xs opacity-70">
          Seeded 2D cast fingerprint {w.fingerprint} — every planet and citizen
          different. Preview free; quests, games, studio and talk actions keep
          shown costs, charged only on success; owner James 0.
        </p>
      </section>
    </Card>
  );
}
