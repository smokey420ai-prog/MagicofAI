import dynamic from "next/dynamic";
import CreditPackStore from "@/components/CreditPackStore";
import { RACE_FLAGSHIP } from "@/lib/starlightV44";

export const metadata = {
  title: "Comet Circuit — Anti-Grav Race Flagship",
  description:
    "Comet Circuit in Magic of AI Multiverse: original anti-grav comet racing through ring gates and nebula straights, with cast, quests and Three Hidden Moons clues — inside the exact 1,000,153 base planets. Preview free; actions cost credits success-only, owner free.",
};

const StarlightFlagship = dynamic(() => import("@/components/StarlightFlagship"), {
  ssr: false,
  loading: () => (
    <div role="status" aria-label="Loading Comet Circuit"
      className="glass grid place-items-center rounded-3xl p-6 text-sm text-slate-300" style={{ minHeight: 380 }}>
      ✨ Summoning Comet Circuit…
    </div>
  ),
});

export default function CometCircuitPage() {
  return (
    <div className="space-y-4">
      <StarlightFlagship kind="race" name={RACE_FLAGSHIP.name} tagline={RACE_FLAGSHIP.tagline}
        cast={RACE_FLAGSHIP.cast} quests={RACE_FLAGSHIP.quests} />
      <CreditPackStore worldName="Comet Circuit" returnTo="/comet-circuit" />
    </div>
  );
}
