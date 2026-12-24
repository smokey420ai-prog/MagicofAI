import RoyalePanelsClient from "@/components/RoyalePanelsClient";

/* v41 payload trim: lobby/arena/co-op/store are ssr:false lazy
 * chunks behind labelled placeholders (see RoyalePanelsClient) —
 * /magic-royale First Load was 200 kB in v40. Same components and
 * credit rules; only the loading split changed. */
export const metadata = {
  title: "Magic Royale AI — Battle Royale Planet",
  description:
    "Original battle royale planet inside Magic of AI Multiverse: drop from your spaceship, loot magic gear, build starlight walls, outrun the Nebula Collapse, last avatar standing. Human lobby with synchronized drop and results (movement runs on your device), labelled AI bots fill empty seats, solo AI-bot mode unchanged. Casual matches cost 1 credit shown first, charged on drop-in success (owner free), no pay-to-win.",
};

export default function MagicRoyalePage() {
  return (
    <div className="space-y-4">
      <RoyalePanelsClient />
    </div>
  );
}
