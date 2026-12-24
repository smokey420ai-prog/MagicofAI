import dynamic from "next/dynamic";
import MagicRoyaleClient from "@/components/MagicRoyaleClient";
import CreditPackStore from "@/components/CreditPackStore";
import PlanetCoopPanel from "@/components/PlanetCoopPanel";

/* v40 human lobby: dynamic-imported so the arena first load does
 * not carry the lobby chunk until it streams in. */
const RoyaleLobbyPanel = dynamic(
  () => import("@/components/RoyaleLobbyPanel"),
  { loading: () => (
    <p role="status" className="glass rounded-3xl p-6 text-sm text-slate-300">
      👥 Summoning the human lobby…
    </p>) });

export const metadata = {
  title: "Magic Royale AI — Battle Royale Planet",
  description:
    "Original battle royale planet inside Magic of AI Multiverse: drop from your spaceship, loot magic gear, build starlight walls, outrun the Nebula Collapse, last avatar standing. Human lobby with synchronized drop and results (movement runs on your device), labelled AI bots fill empty seats, solo AI-bot mode unchanged. Casual matches cost 1 credit shown first, charged on drop-in success (owner free), no pay-to-win.",
};

export default function MagicRoyalePage() {
  return (
    <div className="space-y-4">
      <RoyaleLobbyPanel />
      <div id="magic-royale-arena">
        <MagicRoyaleClient />
      </div>
      <PlanetCoopPanel planetId="magic-royale" planetName="Magic Royale AI" />
      <CreditPackStore worldName="Magic Royale AI" returnTo="/magic-royale" />
    </div>
  );
}
