import GameMakerClient from "@/components/GameMakerClient";
import TierGate from "@/components/TierGate";

export const metadata = { title: "Game Maker — Magic of AI Multiverse" };

/** Game Maker — playable prototype + building-games doctrine (Grok skill cluster). */
export default function GamesPage() {
  return (
    <TierGate feature="game-maker" featureName="Game Maker">
      <div className="space-y-6">
        <div>
          <h1 className="page-title">🎮 Game Maker</h1>
          <p className="page-sub">Playable prototypes &amp; games — Creator plan</p>
        </div>
        <GameMakerClient />
      </div>
    </TierGate>
  );
}
