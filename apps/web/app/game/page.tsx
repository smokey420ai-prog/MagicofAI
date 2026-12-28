import type { Metadata } from "next";
import Link from "next/link";
import { v50Planet, V50_CATALOG_TOTAL } from "@/lib/v50ThreeHundred";
import GameLightingControls from "@/components/GameLightingControls";
export const metadata: Metadata = {
  title: "Magic of AI Multiverse Game — 300 Planets × 20 Worlds",
  description: "Separate VR game app: 300 planets, 6,000 worlds, avatar assistant and companion, shared Magic of AI Multiverse account and earnings.",
  manifest: "/game-manifest.webmanifest",
};
export default function GamePage() {
  const featured = [1, 42, 75, 120, 180, 225, 260, 300].map(v50Planet);
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <p className="text-sm uppercase tracking-widest opacity-70">Separate game app · shared account &amp; earnings</p>
      <h1 className="mt-2 text-4xl font-black">🎮 Magic of AI Multiverse Game</h1>
      <p className="mt-4 text-lg opacity-90">
        The VR game: 300 bigger planets × 20 walk-in worlds = 6,000 worlds,{" "}
        {V50_CATALOG_TOTAL.toLocaleString()} app/tool/skill catalog entries inside the worlds,
        your AI assistant avatar and companion agent, phone controls and first-person view.
        Install this page to your home screen as its own app — same sign-in, subscriptions,
        credit packs, owner account and earnings as Magic of AI Multiverse, nothing split.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className="btn-primary px-5 py-3" href="/starlight-hub">▶ Enter Starlight Hub</Link>
        <Link className="btn-ghost px-5 py-3" href="/planets">🪐 300 Planets</Link>
        <Link className="btn-ghost px-5 py-3" href="/magic-royale">👑 Magic Royale</Link>
        <Link className="btn-ghost px-5 py-3" href="/avatar-creator">🧑‍🎨 Avatar Creator</Link>
        <Link className="btn-ghost px-5 py-3" href="/">← Magic of AI Multiverse app</Link>
      </div>
      <GameLightingControls />
      <h2 className="mt-10 text-2xl font-bold">Featured planets</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {featured.map((p) => (
          <li key={p.id} className="card p-4">
            <Link href={`/planets/${p.id}`} className="font-bold">{p.name}</Link>
            <span className="block text-sm opacity-80">Planet {p.n}/300 · {p.genre} · 20 worlds{p.battleRoyale ? " · Battle Royale planet" : ""}</span>
            <span className="mt-1 block text-sm opacity-70">{p.story}</span>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm opacity-70">
        Servers, databases and AI systems run in the cloud — up to 5 TB logical
        full-game memory target (generated/streamed/sharded, honest free quota today, light phone install).
        AI assistant avatar and AI agent companion fully customizable. Lots of maps and towns on each planet,
        one battle royale planet, very few labelled AI citizens per planet — the rest is real users in the open
        universe, opt-in presence, no fake users. First-person phone + PC, all VR platforms design.
        A dreamy animated-film feeling with CGI and AI combined — lifelike characters, hyper-real worlds and cinematic effects, original Magic art. Install: browser menu → Install app / Add to Home Screen while on this page.
        Browser CPU VR-feeling on phone/computer, adaptive HD/4K where measured.
      </p>
    </main>
  );
}
