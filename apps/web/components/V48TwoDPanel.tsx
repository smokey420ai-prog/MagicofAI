"use client";
/* v48 2D redesign panel — lazy chunk on every planet. Layered 2D
 * cinematic world backdrop (parallax skyline/weather/particles) +
 * redesigned cast. Preview free; actions keep credit rules. */
import { useMemo } from "react";
import Card from "@/components/Card";
import TwoDCharacter from "@/components/TwoDCharacter";
import { v48World, V48_HONEST } from "@/lib/v48TwoD";

export default function V48TwoDPanel({ planet }: { planet: { id: string; name: string } }) {
  const w = useMemo(() => v48World(planet.id), [planet.id]);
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
          style={{ background: "linear-gradient(180deg,#1b1440 0%,#3a2a7a 45%,#7a4a9a 72%,#1c2a4a 100%)", minHeight: 190 }}>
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
        <p className="mt-2 text-xs opacity-70">
          Seeded 2D cast fingerprint {w.fingerprint} — every planet and citizen
          different. Preview free; quests, games, studio and talk actions keep
          shown costs, charged only on success; owner James 0.
        </p>
      </section>
    </Card>
  );
}
