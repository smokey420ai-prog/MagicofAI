import GenreFlagshipClient from "@/components/GenreFlagshipClient";
import CreditPackStore from "@/components/CreditPackStore";
import { FLAGSHIP_BY_SLUG } from "@/lib/genreFlagshipsV36";

export const metadata = {
  title: "Moonrise Adventure Isles — Original Genre Flagship Planet",
  description: "Creature-comedy adventure flagship planet inside Magic of AI Multiverse: Cartoon Maker core, original swamp hero, goblin companion and dragon friend, species citizens, walkable scene, quests and Credit Pack Store. Original designs. Owner free.",
};

export default function MoonriseAdventureIslesPage() {
  return (
    <div className="space-y-4">
      <GenreFlagshipClient flagship={FLAGSHIP_BY_SLUG["moonrise-adventure-isles"]} />
      <CreditPackStore worldName="Moonrise Adventure Isles" returnTo="/moonrise-adventure-isles" />
    </div>
  );
}
