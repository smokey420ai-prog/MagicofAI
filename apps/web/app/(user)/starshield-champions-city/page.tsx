import GenreFlagshipClient from "@/components/GenreFlagshipClient";
import CreditPackStore from "@/components/CreditPackStore";
import { FLAGSHIP_BY_SLUG } from "@/lib/genreFlagshipsV36";

export const metadata = {
  title: "Starshield Champions City — Original Genre Flagship Planet",
  description: "Bright cosmic superhero flagship planet inside Magic of AI Multiverse: Champions Comic and Movie Maker core, original hero team, species citizens, walkable scene, quests and Credit Pack Store. Original designs, no pay-to-win. Owner free.",
};

export default function StarshieldChampionsCityPage() {
  return (
    <div className="space-y-4">
      <GenreFlagshipClient flagship={FLAGSHIP_BY_SLUG["starshield-champions-city"]} />
      <CreditPackStore worldName="Starshield Champions City" returnTo="/starshield-champions-city" />
    </div>
  );
}
