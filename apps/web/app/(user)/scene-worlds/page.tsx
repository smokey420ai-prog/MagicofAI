import SceneWorldsClient from "@/components/SceneWorldsClient";
import LivingWorldClient from "@/components/LivingWorldClient";
import PopulationMultiplayerClient from "@/components/PopulationMultiplayerClient";
import ThreeStarsClient from "@/components/ThreeStarsClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = {
  title: "100,000 Scene Worlds — Magic of AI Multiverse",
  description:
    "50,000 movie-scene worlds + 50,000 game-scene planets + 50,000 TV worlds on top of 50,153 app/tool planets = 200,153 base planets (plus James-published additions) in one open game universe. Every world: usable AI app/tool core first, original cast, quest and mini-game on top. Similar scene spirit, never copied.",
};

export default function SceneWorldsPage() {
  return (<div className="space-y-4"><ThreeStarsClient /><SceneWorldsClient /><CreditPackStore worldName="Scene Worlds & The Three Stars" returnTo="/scene-worlds" /></div>);
}
