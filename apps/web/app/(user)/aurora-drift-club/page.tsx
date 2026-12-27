import dynamic from "next/dynamic";
import CreditPackStore from "@/components/CreditPackStore";
import { CLUB_FLAGSHIP } from "@/lib/starlightV44";

export const metadata = {
  title: "Aurora Drift Club — Zero-G Dance Flagship",
  description:
    "Aurora Drift Club in Magic of AI Multiverse: a gentle zero-g dance club inside a hollowed comet — aurora ribbons, floating lanterns, cast, quests and Three Hidden Moons clues, inside the exact 1,000,153 base planets. Preview free; actions cost credits success-only, owner free.",
};

const StarlightFlagship = dynamic(() => import("@/components/StarlightFlagship"), {
  ssr: false,
  loading: () => (
    <div role="status" aria-label="Loading Aurora Drift Club"
      className="glass grid place-items-center rounded-3xl p-6 text-sm text-slate-300" style={{ minHeight: 380 }}>
      ✨ Summoning Aurora Drift Club…
    </div>
  ),
});

export default function AuroraDriftClubPage() {
  return (
    <div className="space-y-4">
      <StarlightFlagship kind="club" name={CLUB_FLAGSHIP.name} tagline={CLUB_FLAGSHIP.tagline}
        cast={CLUB_FLAGSHIP.cast} quests={CLUB_FLAGSHIP.quests} />
      <CreditPackStore worldName="Aurora Drift Club" returnTo="/aurora-drift-club" />
    </div>
  );
}
