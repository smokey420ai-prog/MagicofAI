"use client";
/* Three Hidden Moons key-ring HUD (v44 Starlight Immersion).
 * Glowing key-ring progress for the main arc: three moon keys light
 * up as story echoes gather across planets. Echoes derive from real
 * on-device story checkpoints — locations are never revealed, clues
 * only, no pay-to-win. Viewing is free. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { loadProgress } from "@/lib/storyProgressV36";

const MOONS = [
  { name: "Moon of Creation", icon: "🌙", need: 1, hint: "Echoes gather where makers create and publish." },
  { name: "Moon of Exploration", icon: "🌙", need: 12, hint: "Echoes gather on far planets and first landings." },
  { name: "Moon of Harmony", icon: "🌙", need: 40, hint: "Echoes gather where friends quest together kindly." },
];

export default function HiddenMoonsKeyRing({ compact = false }: { compact?: boolean }) {
  const [echoes, setEchoes] = useState(0);
  const [planets, setPlanets] = useState(0);
  useEffect(() => {
    const p = loadProgress();
    const vals = Object.values(p.checkpoints || {});
    setPlanets(vals.length);
    setEchoes(vals.reduce((a, b) => a + (Number(b) || 0), 0));
  }, []);
  return (
    <section aria-label="Three Hidden Moons key-ring progress"
      className="glass rounded-3xl p-4" style={{ boxShadow: "0 0 32px rgba(167,139,250,.25)" }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-white">🔑 Three Hidden Moons — key ring</h2>
        <span className="text-xs text-slate-300">{echoes} story echoes · {planets} planets in your journal</span>
      </div>
      <div className="mt-3 flex items-start justify-center gap-4 sm:gap-8" role="list">
        {MOONS.map((m) => {
          const lit = echoes >= m.need;
          const pct = Math.min(100, Math.round((echoes / m.need) * 100));
          return (
            <div key={m.name} role="listitem" className="w-24 text-center">
              <div aria-hidden className="mx-auto grid h-16 w-16 place-items-center rounded-full border text-3xl"
                style={{
                  borderColor: lit ? "#fbbf24" : "rgba(255,255,255,.18)",
                  background: lit ? "radial-gradient(circle at 35% 35%, #fef3c7, #f59e0b 70%)" : "rgba(255,255,255,.05)",
                  boxShadow: lit ? "0 0 26px rgba(251,191,36,.75)" : "none",
                  filter: lit ? "none" : "grayscale(.7) opacity(.65)",
                }}>{m.icon}</div>
              <p className="mt-1 text-xs font-semibold text-white">{m.name}</p>
              <p className="text-[11px] text-slate-400">{lit ? "Key echo lit ✨" : `${pct}% of echoes`}</p>
              {!compact && <p className="mt-1 text-[11px] leading-snug text-slate-500">{m.hint}</p>}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-center text-xs text-slate-400">
        Clues and echoes only — the Hidden Moons&apos; locations are never sold or revealed.{" "}
        <Link href="/planets" className="text-cyan-200 underline">Gather echoes on planets</Link>{" "}
        · <Link href="/starlight-hub" className="text-cyan-200 underline">Starlight Hub</Link>
      </p>
    </section>
  );
}
