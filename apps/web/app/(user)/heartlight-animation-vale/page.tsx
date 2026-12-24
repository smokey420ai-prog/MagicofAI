import GenreFlagshipClient from "@/components/GenreFlagshipClient";
import CreditPackStore from "@/components/CreditPackStore";
import { FLAGSHIP_BY_SLUG } from "@/lib/genreFlagshipsV36";

export const metadata = {
  title: "Heartlight Animation Vale — Original Genre Flagship Planet",
  description: "Heartfelt family-animation flagship planet inside Magic of AI Multiverse: Family Film Maker core, original robot, gentle monster and slime cast, species citizens, walkable scene, quests and Credit Pack Store. Original designs. Owner free.",
};

export default function HeartlightAnimationValePage() {
  return (
    <div className="space-y-4">
      <GenreFlagshipClient flagship={FLAGSHIP_BY_SLUG["heartlight-animation-vale"]} />
      <CreditPackStore worldName="Heartlight Animation Vale" returnTo="/heartlight-animation-vale" />
    </div>
  );
}
