import GenreFlagshipClient from "@/components/GenreFlagshipClient";
import CreditPackStore from "@/components/CreditPackStore";
import { FLAGSHIP_BY_SLUG } from "@/lib/genreFlagshipsV36";

export const metadata = {
  title: "Storybook Crown Kingdom — Original Genre Flagship Planet",
  description: "Musical storybook kingdom flagship planet inside Magic of AI Multiverse: Songbook Musical Maker core, original princess/knight/wizard/animal cast, species citizens, walkable scene, quests and Credit Pack Store. Original designs, broad genre feeling only. Owner free.",
};

export default function StorybookCrownKingdomPage() {
  return (
    <div className="space-y-4">
      <GenreFlagshipClient flagship={FLAGSHIP_BY_SLUG["storybook-crown-kingdom"]} />
      <CreditPackStore worldName="Storybook Crown Kingdom" returnTo="/storybook-crown-kingdom" />
    </div>
  );
}
