import MagicRoyaleClient from "@/components/MagicRoyaleClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = {
  title: "Magic Royale AI — Battle Royale Planet",
  description:
    "Original battle royale planet inside Magic of AI Multiverse: drop from your spaceship, loot magic gear, build starlight walls, outrun the Nebula Collapse, last avatar standing. Solo/duo/squad/rumble vs labeled AI bots now, real-time multiplayer roadmap. Casual matches cost 1 credit shown first, charged on drop-in success (owner free), no pay-to-win.",
};

export default function MagicRoyalePage() {
  return (<div className="space-y-4"><MagicRoyaleClient /><CreditPackStore worldName="Magic Royale AI" returnTo="/magic-royale" /></div>);
}
