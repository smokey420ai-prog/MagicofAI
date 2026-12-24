import MoviePlanetsClient from "@/components/MoviePlanetsClient";
import ShipFleetClient from "@/components/ShipFleetClient";
import SceneWorldsClient from "@/components/SceneWorldsClient";
import MagicPotWorldClient from "@/components/MagicPotWorldClient";
import TeamMagicAvengeClient from "@/components/TeamMagicAvengeClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = {
  title: "Movie-Scene Planets — Magic of AI Multiverse",
  description:
    "Custom movie-scene planets inside Magic of AI Multiverse: original worlds inspired by beloved scene archetypes, each with a usable AI app core front and center, its own character cast, scene quest and mini-game on top. Plus the Fifty Ships fleet — buy with credits or build your own for less, owner all free.",
};

export default function MoviePlanetsPage() {
  return (<div className="space-y-4"><TeamMagicAvengeClient /><MagicPotWorldClient /><MoviePlanetsClient /><SceneWorldsClient /><ShipFleetClient /><CreditPackStore worldName="Movie-Scene Planets" returnTo="/movie-planets" /></div>);
}
