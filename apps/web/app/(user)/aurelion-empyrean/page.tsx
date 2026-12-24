import GenreFlagshipClient from "@/components/GenreFlagshipClient";
import CreditPackStore from "@/components/CreditPackStore";
import { FLAGSHIP_BY_SLUG } from "@/lib/genreFlagshipsV36";

export const metadata = {
  title: "Aurelion Empyrean — Heaven Planet (Original Mythology Flagship)",
  description: "Heaven Planet flagship inside Magic of AI Multiverse: radiant cloud cities, original angel citizens, kindness/healing/rescue quests for angels and the fictional Radiant Sovereign, walkable scene, loot, checkpoints and Credit Pack Store. Respectful fictional treatment, owner free.",
};

export default function AurelionEmpyreanPage() {
  return (
    <div className="space-y-4">
      <GenreFlagshipClient flagship={FLAGSHIP_BY_SLUG["aurelion-empyrean"]} />
      <CreditPackStore worldName="Aurelion Empyrean" returnTo="/aurelion-empyrean" />
    </div>
  );
}
