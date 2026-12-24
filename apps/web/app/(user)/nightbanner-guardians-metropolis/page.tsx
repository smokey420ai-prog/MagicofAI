import GenreFlagshipClient from "@/components/GenreFlagshipClient";
import CreditPackStore from "@/components/CreditPackStore";
import { FLAGSHIP_BY_SLUG } from "@/lib/genreFlagshipsV36";

export const metadata = {
  title: "Nightbanner Guardians Metropolis — Original Genre Flagship Planet",
  description: "Moody guardian-detective superhero flagship planet inside Magic of AI Multiverse: Detective Story Maker core, original guardian cast, species citizens, walkable scene, quests and Credit Pack Store. Original designs. Owner free.",
};

export default function NightbannerGuardiansMetropolisPage() {
  return (
    <div className="space-y-4">
      <GenreFlagshipClient flagship={FLAGSHIP_BY_SLUG["nightbanner-guardians-metropolis"]} />
      <CreditPackStore worldName="Nightbanner Guardians Metropolis" returnTo="/nightbanner-guardians-metropolis" />
    </div>
  );
}
