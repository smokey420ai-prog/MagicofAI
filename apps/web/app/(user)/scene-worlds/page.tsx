import SceneWorldsClient from "@/components/SceneWorldsClient";
import LivingWorldClient from "@/components/LivingWorldClient";
import PopulationMultiplayerClient from "@/components/PopulationMultiplayerClient";
import ThreeStarsClient from "@/components/ThreeStarsClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = {
  title: "500,000 Scene Worlds — Magic of AI Multiverse",
  description:
    "250,000 movie-scene worlds + 250,000 game-scene planets + 250,000 TV worlds (incl. 80,000 original TV Cartoon Planets) with 250,153 app/tool planets = 1,000,153 base planets (plus James-published additions) in one open game universe. Every world: usable AI app/tool core first, original cast, quest and mini-game on top. Similar scene spirit, never copied.",
};

export default function SceneWorldsPage() {
  return (<div className="space-y-4"><ThreeStarsClient /><SceneWorldsClient /><CreditPackStore worldName="Scene Worlds & The Three Hidden Moons" returnTo="/scene-worlds" /></div>);
}
