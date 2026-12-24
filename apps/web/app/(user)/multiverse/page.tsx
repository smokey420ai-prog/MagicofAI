"use client";
/* Multiverse Map (Dec 23, 2026): every studio/tool type is its own
 * world inside the ONE Magic of AI Multiverse app+website. Map view (planet
 * cards) + accessible list view, toggle persisted on device.
 * Search/list in /tools remain the fast path; this is the step-in
 * galaxy view. Reduced-motion safe (existing CSS rules). */
import { useEffect, useState } from "react";
import Link from "next/link";
import { PlanetVisual, STUDIO_WORLDS } from "@/components/Worlds";
import CreditPackStore from "@/components/CreditPackStore";

const CLUSTERS: { name: string; blurb: string; href: string; seed: string }[] = [
  { name: "Image & Design Cluster", blurb: "Art, logos, avatars, palettes — directory worlds + Nebula Canvas", href: "/tools", seed: "image-design-cluster" },
  { name: "Video & Animation Cluster", blurb: "Video generators, editors, captions — plus Starframe Cinema inside", href: "/tools", seed: "video-cluster" },
  { name: "Music & Voice Cluster", blurb: "Song, voice, podcast and audio worlds — Nebula Songforge + Echo Orbit inside", href: "/tools", seed: "music-voice-cluster" },
  { name: "Writing & Language Cluster", blurb: "Writing, translation, grammar — Inkstar Canvas inside", href: "/tools", seed: "writing-cluster" },
  { name: "Code & App Cluster", blurb: "Code assistants, app builders, dev tools — Spellcode inside", href: "/tools", seed: "code-cluster" },
  { name: "Agents & Automation Cluster", blurb: "Agent frameworks and workflows — Familiar Forge + My Realm inside", href: "/tools", seed: "agents-cluster" },
  { name: "Data & Research Cluster", blurb: "Search, data, charts, ML — Comet Charts + cited search inside", href: "/tools", seed: "data-cluster" },
  { name: "Business & Marketing Cluster", blurb: "Marketing, social, productivity — Starbrand Kit inside", href: "/tools", seed: "business-cluster" },
  { name: "Learning & Life Cluster", blurb: "Tutoring, study, health — Memory Orbit inside", href: "/tools", seed: "learning-cluster" },
  { name: "3D & Games Cluster", blurb: "3D generation, rigs, game makers — CGI studio + Game Maker inside", href: "/tools", seed: "3d-games-cluster" },
];

export default function MultiversePage() {
  const [view, setView] = useState<"map" | "list">("map");
  useEffect(() => {
    try {
      const v = localStorage.getItem("moa-multiverse-view");
      if (v === "list" || v === "map") setView(v);
    } catch { /* default map */ }
  }, []);
  function choose(v: "map" | "list") {
    setView(v);
    try { localStorage.setItem("moa-multiverse-view", v); } catch { /* noop */ }
  }
  return (
    <div className="space-y-8">
      <section className="text-center">
        <p className="hud-chip">🗺️ Multiverse Map · One Magic of AI Multiverse, many worlds</p>
        <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="text-white">Step into a</span>{" "}
          <span className="galaxy-heading">world</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-400">
          Every studio and all 1,000,153 base planets live as their own worlds inside the one
          Magic of AI Multiverse app and website — our version of each kind of app, working
          together through portals. 614 worlds run inside; the rest open clearly
          labeled launch portals to their free official homes.
        </p>
        <div className="relative mx-auto mt-6 h-44 w-44" aria-hidden="true">
          <div className="dreamy-orbit absolute inset-0" />
          <div className="dreamy-orbit absolute -inset-6" style={{ animationDirection: "reverse" }} />
          <div className="dreamy-sun absolute inset-6 flex items-center justify-center overflow-hidden">
            <PlanetVisual seed="Magic of AI Multiverse core sun Gody" size={150} label="" />
          </div>
          <span className="dreamy-sparkle absolute -left-2 top-6">✦</span>
          <span className="dreamy-sparkle absolute -right-1 bottom-8">✦</span>
        </div>
        <p className="mt-2 text-xs uppercase tracking-[.3em] text-amber-200/80">Starquest Nexus center galaxy · all worlds in orbit around it</p>
        <Link href="/starquest" className="mx-auto mt-5 block max-w-2xl rounded-3xl border border-amber-300/40 bg-gradient-to-br from-violet-900/70 via-black/50 to-amber-900/40 p-5 text-left shadow-glow">
          <span className="text-xs uppercase tracking-[.3em] text-amber-200">🌌 Center Galaxy · flagship game world</span>
          <span className="mt-1 block text-2xl font-black text-white">Starquest Nexus</span>
          <span className="mt-1 block text-sm text-slate-200">64 game planets · 184,320 quests · 112,000 mini-game variants · 10,240 characters with brains & voices · movie/CGI studio. Every other galaxy orbits this one — tap to step in and play.</span>
        </Link>
        <div className="mt-5 inline-flex rounded-full bg-white/10 p-1" role="group" aria-label="Map or list view">
          {(["map", "list"] as const).map((v) => (
            <button key={v} onClick={() => choose(v)} aria-pressed={view === v}
              className={`rounded-full px-5 py-2 text-sm font-bold capitalize ${view === v ? "bg-violet-600 text-white" : "text-slate-300"}`}>
              {v === "map" ? "🪐 Map" : "☰ List"}
            </button>
          ))}
        </div>
      </section>

      {view === "map" ? (
        <>
          <section aria-label="Studio worlds">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">Studio worlds — step in</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {STUDIO_WORLDS.map((w) => (
                <Link key={w.name} href={w.href}
                  className="group relative overflow-hidden rounded-3xl border border-violet-400/20 bg-gradient-to-br from-violet-950/70 via-black/50 to-fuchsia-950/40 p-5 transition hover:border-fuchsia-400/50">
                  <div className="flex items-start gap-4">
                    <PlanetVisual seed={w.name} size={104} />
                    <div className="min-w-0">
                      <p className="text-lg font-black text-white">{w.icon} {w.name}</p>
                      <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">{w.descriptor}</p>
                      <p className="mt-2 text-sm text-slate-300">{w.guide}</p>
                      <p className="mt-3 text-sm font-bold text-fuchsia-300">Step in →</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
          <section aria-label="Tool world clusters">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
              Tool-world clusters — inside the exact 1,000,153 base planets, each with its own world
            </h2>
            <div className="flex snap-x gap-4 overflow-x-auto pb-3 lg:grid lg:grid-cols-5 lg:overflow-visible">
              {CLUSTERS.map((c) => (
                <Link key={c.name} href={c.href}
                  className="w-56 shrink-0 snap-start rounded-3xl border border-white/10 bg-black/40 p-4 text-center transition hover:border-violet-400/50 lg:w-auto">
                  <div className="flex justify-center"><PlanetVisual seed={c.seed} size={96} /></div>
                  <p className="mt-2 font-bold text-white">{c.name}</p>
                  <p className="mt-1 text-xs text-slate-400">{c.blurb}</p>
                  <p className="mt-2 text-sm font-bold text-violet-300">Explore worlds →</p>
                </Link>
              ))}
            </div>
          </section>
        </>
      ) : (
        <section aria-label="All worlds list">
          <ul className="divide-y divide-white/10 rounded-3xl border border-white/10 bg-black/30">
            {STUDIO_WORLDS.map((w) => (
              <li key={w.name}>
                <Link href={w.href} className="flex items-center gap-4 px-5 py-4 hover:bg-white/5">
                  <PlanetVisual seed={w.name} size={44} />
                  <span className="flex-1">
                    <span className="font-bold text-white">{w.icon} {w.name}</span>
                    <span className="block text-sm text-slate-400">{w.descriptor} — {w.guide}</span>
                  </span>
                  <span className="font-bold text-fuchsia-300">Step in →</span>
                </Link>
              </li>
            ))}
            {CLUSTERS.map((c) => (
              <li key={c.name}>
                <Link href={c.href} className="flex items-center gap-4 px-5 py-4 hover:bg-white/5">
                  <PlanetVisual seed={c.seed} size={44} />
                  <span className="flex-1">
                    <span className="font-bold text-white">{c.name}</span>
                    <span className="block text-sm text-slate-400">{c.blurb}</span>
                  </span>
                  <span className="font-bold text-violet-300">Explore →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-center text-sm text-slate-400">
        Prefer searching? <Link href="/tools" className="text-violet-300 underline">All 1,000,153 planets with skill filters</Link>
        {" · "}<Link href="/search" className="text-violet-300 underline">Cited search</Link>
        {" · "}<Link href="/create" className="text-violet-300 underline">Dreamweave Router</Link>
      </p>
      <section className="glass epic-card p-5">
        <h2 className="text-xl font-bold text-white">📱 Your personal map lives on your Starphone</h2>
        <p className="mt-1 text-sm text-slate-200">
          Planets you reach unlock on your personal Multiverse map — teleport
          back through the map instead of flying. New planets must be flown to
          by spaceship first. Call friends voice-to-voice across the
          Multiverse through your avatar Starphone; on the same planet, meet
          in person for quests and mini-games together. Teleport/flight/scan/
          calls cost credits shown first, success-only; owner James free/all unlocked.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/starphone?tab=map" className="rounded-full bg-fuchsia-600 px-4 py-2 font-semibold text-white">🗺️ Open my map & teleport</Link>
          <Link href="/starphone?tab=flight" className="rounded-full bg-slate-700 px-4 py-2 font-semibold text-white">🚀 Fly to a new planet</Link>
          <Link href="/starphone" className="rounded-full bg-slate-700 px-4 py-2 font-semibold text-white">📱 Starphone friends & calls</Link>
        </div>
      </section>

      <CreditPackStore worldName="the Multiverse Map" returnTo="/multiverse" />
    </div>
  );
}
