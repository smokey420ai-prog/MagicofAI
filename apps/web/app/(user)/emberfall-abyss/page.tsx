import GenreFlagshipClient from "@/components/GenreFlagshipClient";
import CreditPackStore from "@/components/CreditPackStore";
import { FLAGSHIP_BY_SLUG } from "@/lib/genreFlagshipsV36";

export const metadata = {
  title: "Emberfall Abyss — Hell Planet (Original Mythology Flagship)",
  description: "Hell Planet flagship inside Magic of AI Multiverse: volcanic obsidian cities, original demon and ghoul citizens, cartoon magic duels, fictional Infernal Sovereign, diplomacy/redemption paths, horror-labelled with reduced scares, Credit Pack Store. Owner free.",
};

export default function EmberfallAbyssPage() {
  return (
    <div className="space-y-4">
      <GenreFlagshipClient flagship={FLAGSHIP_BY_SLUG["emberfall-abyss"]} />
      <CreditPackStore worldName="Emberfall Abyss" returnTo="/emberfall-abyss" />
    </div>
  );
}
