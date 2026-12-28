"use client";
/* Planet Studios District (v45): every planet gets a walk-in studios
 * street — the same Magic studios, housed in buildings whose form is
 * seeded from the planet id + name, so each planet's district looks
 * like its own place while the doors always lead to the real studios.
 * Routes verified in app/(user): /music /videos /images /audiobooks
 * /voice /media-editor /real-tools /workbench /create /studios.
 * Browsing the district and previews are free; generation inside a
 * studio shows its credit cost first and charges only on success.
 * Owner James is always 0. The planet's core tool stays front-center
 * above this district and is never gated behind it. */
import Link from "next/link";
import { useMemo } from "react";

export interface PlanetStudiosDistrictProps {
  planet: { id: string; name: string };
}

interface StudioBuilding {
  name: string;
  form: string;
  icon: string;
  href: string;
  blurb: string;
}

const BUILDINGS: StudioBuilding[] = [
  { name: "Nebula Songforge", form: "song house", icon: "🎵", href: "/music",
    blurb: "Walk in to write lyrics and forge songs and soundtracks." },
  { name: "Starframe Cinema", form: "theater", icon: "🎬", href: "/videos",
    blurb: "Walk in to storyboard and render captioned scenes and videos." },
  { name: "Nebula Canvas", form: "painter's cottage", icon: "🖼️", href: "/images",
    blurb: "Walk in to paint pictures, posters and planet art." },
  { name: "Lunachapter Tales", form: "story tower", icon: "📚", href: "/audiobooks",
    blurb: "Walk in to write chapters and hear them narrated as audiobooks." },
  { name: "Starvoice Studio", form: "voice workshop", icon: "🎙️", href: "/voice",
    blurb: "Walk in to record and shape voices and spoken lines." },
  { name: "Starcut Editor", form: "editor's business building", icon: "🎞️", href: "/media-editor",
    blurb: "Walk in to trim, filter and finish your media." },
  { name: "Wonder Tools", form: "tool hall", icon: "🧰", href: "/real-tools",
    blurb: "Walk in for the everyday wonder tools that run inside." },
  { name: "Inkstar Canvas", form: "writing studio", icon: "✍️", href: "/workbench",
    blurb: "Walk in to draft beside AI — rewrite, shorten, expand, retone." },
  { name: "Create Plaza", form: "maker plaza", icon: "🎨", href: "/create",
    blurb: "Walk in to start something new across the studios." },
  { name: "All Studios", form: "studio arcade", icon: "🏛️", href: "/studios",
    blurb: "Every studio door in one arcade, if you want the full row." },
];

/* Seeded per-planet theme: same planet always builds the same street,
 * different planets get different materials, roofs and glow. */
const MATERIALS = [
  "moonstone brick", "starwood timber", "crystal glass", "nebula marble",
  "comet copper", "aurora stone", "dreamwood planks", "obsidian tile",
] as const;
const ROOFS = [
  "a domed star roof", "a peaked comet roof", "a terraced garden roof",
  "a spired moon roof", "a curved wave roof", "a lantern-lit flat roof",
] as const;
const STREET_TREES = ["🌲", "🌳", "🌴", "🍄", "🌸", "🎋"] as const;

function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export default function PlanetStudiosDistrict({ planet }: PlanetStudiosDistrictProps) {
  const theme = useMemo(() => {
    const seed = seedOf(`${planet.id}::${planet.name}`);
    return {
      seed,
      hue: seed % 360,
      material: MATERIALS[seed % MATERIALS.length],
      roof: ROOFS[Math.floor(seed / 7) % ROOFS.length],
      tree: STREET_TREES[Math.floor(seed / 13) % STREET_TREES.length],
    };
  }, [planet.id, planet.name]);

  return (
    <section aria-label={`Studios district on ${planet.name}`}
      className="glass rounded-3xl p-4 sm:p-6">
      <h2 className="text-xl font-bold text-white">
        🏘️ Studios District — walk-in places on {planet.name}
      </h2>
      <p className="mt-1 text-sm text-slate-300">
        Every planet carries its own studios street. On {planet.name} the
        buildings rise in {theme.material} under {theme.roof}, lit in this
        planet&apos;s own colours — the same real studios inside, dressed
        for this world. Tap a door to walk in.
      </p>
      <p className="mt-2 rounded-2xl bg-white/5 px-3 py-2 text-sm text-slate-200">
        ⭐ This planet&apos;s core tool stays front-center above, first and
        never gated — the district is an extra street to explore, not a
        toll gate in front of the core.
      </p>

      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
        aria-label="Studio buildings you can walk into">
        {BUILDINGS.map((b, i) => {
          const h = theme.hue + ((theme.seed >> (i % 16)) % 70) - 35;
          const floors = 2 + ((theme.seed >> (i % 12)) % 3);
          return (
            <li key={b.name}
              className="flex flex-col rounded-3xl border border-white/10 bg-white/5 p-3">
              {/* Seeded building form: roof, lit windows, door. */}
              <div aria-hidden className="mb-2 flex flex-col items-center">
                <div className="text-lg leading-none">{theme.tree} {b.icon} {theme.tree}</div>
                <div className="mt-1 h-3 w-24 rounded-t-full"
                  style={{ background: `hsl(${h} 75% 55%)` }} />
                <div className="grid w-24 gap-1 rounded-b-lg px-2 py-1.5"
                  style={{ background: `hsl(${h} 45% 22%)` }}>
                  {Array.from({ length: floors }, (_, f) => (
                    <div key={f} className="flex justify-center gap-1.5">
                      {[0, 1, 2].map((w) => (
                        <span key={w} className="h-2.5 w-2.5 rounded-sm"
                          style={{
                            background: ((theme.seed >> ((i + f + w) % 20)) & 1)
                              ? `hsl(${(h + 45) % 360} 90% 72%)`
                              : "rgba(255,255,255,.18)",
                          }} />
                      ))}
                    </div>
                  ))}
                  <div className="mx-auto h-5 w-4 rounded-t-md bg-amber-200/90" />
                </div>
              </div>
              <h3 className="font-semibold text-white">{b.icon} {b.name}</h3>
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {b.form} · {theme.material}
              </p>
              <p className="mt-1 flex-1 text-sm text-slate-300">{b.blurb}</p>
              <Link href={b.href}
                aria-label={`Walk into ${b.name} (${b.form}) on ${planet.name}`}
                className="mt-3 flex min-h-[48px] items-center justify-center rounded-2xl bg-violet-600/80 px-3 py-2 font-semibold text-white hover:bg-violet-500/80">
                🚪 Walk in — {b.name}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 space-y-2 text-sm text-slate-300">
        <p className="rounded-2xl bg-white/5 px-3 py-2">
          🎧 Honest limits, said plainly: music comes out as WAV up to
          60 seconds and does not sing yet — send lyrics to Starvoice
          Studio for spoken delivery. Video is an animated storyboard /
          browser render, not photoreal motion. What a studio can do is
          labelled inside it, never faked.
        </p>
        <p className="rounded-2xl bg-white/5 px-3 py-2">
          💎 Walking the district and previewing are free. Generation
          inside a studio shows its credit cost first and is charged
          only on success — a failed generation costs nothing. Owner
          James is always 0 credits.
        </p>
      </div>
    </section>
  );
}
