import Link from "next/link";
import MixedUniverseClient from "@/components/MixedUniverseClient";
import StarquestSectionsClient from "@/components/StarquestSectionsClient";
import CreditPackStore from "@/components/CreditPackStore";
import { flagshipScene } from "@/lib/fineDetailV31";

export const metadata = {
  title: "Starquest Nexus — Center Galaxy Game World",
  description:
    "Center galaxy game world inside Magic of AI Multiverse: avatar creator, 64 game planets, 1,250-quest catalog with 184,320 completable quests, 112,000 mini-game variants, 10,240 characters with brains and voices, movie/CGI cutscene studio, open-universe avatar travel with talking avatar + companion, fifty-ship fleet buyable with credits or build your own for less (owner all free), spaceship builder with 1.27 billion combinations, movie-scene custom planets with cast/quests/mini-games on top of usable AI cores, every planet carrying its own quest + mini-game moons, Star Circles and creator marketplace 90/10. Original Magic of AI Multiverse world.",
};

/* v39 Reliability Core — lazy-split (payload): this server page keeps
 * only the mixed-universe opener and the Credit Pack Store in first
 * load. All heavy sections (Nexus, walkable Starquest scene, ships,
 * population, Royale, avatar creator, scene/movie worlds, galaxy
 * engines) plus the four v38 panels queued for Starquest in v38
 * (inside stories, playable mini-games, HD planet, same-planet co-op)
 * stream in as ssr:false chunks via StarquestSectionsClient, each
 * with a labelled placeholder. Scene definition is computed here on
 * the server from lib/fineDetailV31 flagshipScene("starquest"). */
export default function StarquestPage() {
  return (
    <div className="space-y-4">
      <section aria-label="Starlight Immersion portals" className="glass rounded-3xl p-4"
        style={{ boxShadow: "0 0 30px rgba(139,92,246,.3)" }}>
        <h2 className="font-semibold text-white">✨ Starlight Immersion portals</h2>
        <p className="mt-1 text-sm text-slate-300">
          Walk the neon-galaxy Starlight Hub plaza, step through portal districts, and visit the
          new Comet Circuit race flagship and Aurora Drift zero-g club — inside the exact 1,000,153.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/starlight-hub" className="btn-primary min-h-[44px] px-4 py-2 text-sm">✨ Starlight Hub</Link>
          <Link href="/comet-circuit" className="btn-ghost min-h-[44px] px-4 py-2 text-sm">🏁 Comet Circuit</Link>
          <Link href="/aurora-drift-club" className="btn-ghost min-h-[44px] px-4 py-2 text-sm">🪩 Aurora Drift Club</Link>
        </div>
      </section>
      <MixedUniverseClient />
      <StarquestSectionsClient scene={flagshipScene("starquest")} />
      <CreditPackStore worldName="Starquest Nexus & The Three Hidden Moons" returnTo="/starquest" />
    </div>
  );
}
