import GenreFlagshipClient from "@/components/GenreFlagshipClient";
import CreditPackStore from "@/components/CreditPackStore";
import { FLAGSHIP_BY_SLUG } from "@/lib/genreFlagshipsV36";

export const metadata = {
  title: "Valstorm Reach — Northern Gods Planet (Original Mythology Flagship)",
  description: "Northern Gods Planet flagship inside Magic of AI Multiverse: aurora fjords, rune halls, original storm sage, thunder prince, trickster, bloomshield guardian and fate-weavers, walkable scene, quests and Credit Pack Store. Original counterparts, owner free.",
};

export default function ValstormReachPage() {
  return (
    <div className="space-y-4">
      <GenreFlagshipClient flagship={FLAGSHIP_BY_SLUG["valstorm-reach"]} />
      <CreditPackStore worldName="Valstorm Reach" returnTo="/valstorm-reach" />
    </div>
  );
}
