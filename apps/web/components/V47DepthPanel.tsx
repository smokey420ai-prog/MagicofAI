"use client";
/* v47 depth panel — lazy chunk, preview free. Seeded per planet+day
 * so revisits feel alive; actions elsewhere keep credit rules. */
import { useMemo } from "react";
import Card from "@/components/Card";
import { v47DepthFor } from "@/lib/v47Depth";

export default function V47DepthPanel({ planet }: { planet: { id: string; name: string } }) {
  const d = useMemo(() => v47DepthFor(planet.id), [planet.id]);
  const rows: [string, string][] = [
    ["🎬 Cinematic ambience today", d.ambience],
    ["🎧 Soundscape", d.soundscape],
    ["🧑 Citizen moment", `A citizen ${d.citizenRoutine}.`],
    ["🏠 Studio building here", d.studioForm],
    ["🍿 Mini theater here", d.theaterForm],
    ["📖 Story beat", d.storyBeat],
    ["🌀 Quest twist (spoiler-light)", d.questTwist],
    ["🎮 Mini-game variant", d.gameVariant],
  ];
  return (
    <Card>
      <section aria-label={`Living detail on ${planet.name}`}>
        <h2 className="text-lg font-semibold">✨ Living detail — {planet.name}</h2>
        <p className="mt-1 text-sm opacity-80">
          Realistic-cinematic seeded depth for today — rim/bloom-style lighting, depth parallax, material/skin/hair/clothing detail, weather and crowds at device LOD; adaptive HD/4K-where-measured, stylized-realistic CPU render, not photoreal film CGI. Seeded depth (fingerprint {d.fingerprint}); preview free.
          Quests, games and studio actions keep their shown costs, charged only on success; owner James 0.
        </p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k} className="rounded-xl bg-white/5 p-3">
              <dt className="text-sm font-medium">{k}</dt>
              <dd className="mt-1 text-sm opacity-90">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Card>
  );
}
