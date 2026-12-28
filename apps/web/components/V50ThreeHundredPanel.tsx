"use client";
/* v50: 300 planets x 20 worlds panel on every planet. Preview free;
   actions keep existing credit rules success-only, owner James 0. */
import { V50_CATALOG_INSIDE, V50_CATALOG_LAUNCH_ONLY, V50_CATALOG_TOTAL, V50_GRAPHICS, V50_PLANETS, V50_WORLDS, legacyToV50, v50Worlds } from "@/lib/v50ThreeHundred";
export default function V50ThreeHundredPanel({ planet }: { planet: { id: string; name: string } }) {
  const mapped = legacyToV50(planet.id);
  const p = mapped?.planet; const worlds = p ? v50Worlds(p.n) : [];
  return (
    <section aria-label="v50 three hundred planets" className="card p-5">
      <h2 className="text-xl font-bold">🌌 v50 — 300 Planets × 20 Worlds</h2>
      <p className="mt-2 text-sm opacity-90">
        The Multiverse is now {V50_PLANETS} bigger planets, each with 20 walk-in worlds
        ({V50_WORLDS.toLocaleString()} worlds). App/tool/skill catalog capped at exactly{" "}
        {V50_CATALOG_TOTAL.toLocaleString()} entries: {V50_CATALOG_INSIDE.toLocaleString()} run/open
        inside + {V50_CATALOG_LAUNCH_ONLY.toLocaleString()} launch-only official handoffs, paid tools out.
        Studios, mini theaters, apps, tools and skills live inside the worlds; avatar + companion,
        VR shell and controls unchanged. Preview free, actions credits success-only, owner James 0.
      </p>
      {p && (
        <>
          <p className="mt-3 text-sm">
            {mapped?.legacy ? <>This legacy planet now lives on </> : <>You are on </>}
            <strong>{p.name}</strong> (planet {p.n}/300, {p.genre})
            {mapped?.legacy ? <>, world {mapped.world}/20 — old links, favorites and history map here.</> : "."}{" "}
            {p.story} {p.battleRoyale ? "This is the Battle Royale planet." : ""}
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {worlds.map((w) => (
              <li key={w.n} className="rounded-lg border border-white/10 p-3 text-sm">
                <span aria-hidden style={{ color: `hsl(${w.hue} 90% 75%)` }}>●</span>{" "}
                <strong>{w.n}. {w.kind}</strong>
                <span className="block opacity-80">{w.story} Catalog entries here: {w.catalogEntries}.</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="mt-4 font-semibold">Quest-quality graphics detail (original Magic, similar-not-exact)</h3>
      <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
        {V50_GRAPHICS.map((g) => <li key={g}>✦ {g}</li>)}
      </ul>
      <p className="mt-3 text-xs opacity-70">
        Browser CPU VR-feeling on phone/computer, adaptive HD/4K where measured — not headset
        photoreal CGI. Seeded generated worlds + handcrafted flagships, honest labels.
      </p>
    </section>
  );
}
