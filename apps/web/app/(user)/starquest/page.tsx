import StarquestNexusClient from "@/components/StarquestNexusClient";
import StarquestGalaxyClient from "@/components/StarquestGalaxyClient";
import OpenUniverseClient from "@/components/OpenUniverseClient";
import ShipBuilderClient from "@/components/ShipBuilderClient";
import ShipFleetClient from "@/components/ShipFleetClient";
import MoviePlanetsClient from "@/components/MoviePlanetsClient";
import ThreeStarsClient from "@/components/ThreeStarsClient";
import SceneWorldsClient from "@/components/SceneWorldsClient";
import AvatarCompanionCreatorClient from "@/components/AvatarCompanionCreatorClient";
import MagicRoyaleClient from "@/components/MagicRoyaleClient";
import LivingWorldClient from "@/components/LivingWorldClient";
import PopulationMultiplayerClient from "@/components/PopulationMultiplayerClient";
import MixedUniverseClient from "@/components/MixedUniverseClient";
import ShipAiCrewClient from "@/components/ShipAiCrewClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = {
  title: "Starquest Nexus — Center Galaxy Game World",
  description:
    "Center galaxy game world inside Magic of AI Multiverse: avatar creator, 64 game planets, 1,250-quest catalog with 184,320 completable quests, 112,000 mini-game variants, 10,240 characters with brains and voices, movie/CGI cutscene studio, open-universe avatar travel with talking avatar + companion, fifty-ship fleet buyable with credits or build your own for less (owner all free), spaceship builder with 1.27 billion combinations, movie-scene custom planets with cast/quests/mini-games on top of usable AI cores, every planet carrying its own quest + mini-game moons, Star Circles and creator marketplace 90/10. Original Magic of AI Multiverse world.",
};

export default function StarquestPage() {
  return (<div className="space-y-4"><MixedUniverseClient /><StarquestNexusClient /><OpenUniverseClient /><ShipFleetClient /><ShipAiCrewClient /><div id="shipyard"><ShipBuilderClient /></div><PopulationMultiplayerClient planet="Starquest Nexus" population={50000} /><LivingWorldClient planet="Starquest Nexus" galaxy="Center" /><MagicRoyaleClient /><AvatarCompanionCreatorClient /><ThreeStarsClient /><SceneWorldsClient /><MoviePlanetsClient /><StarquestGalaxyClient /><CreditPackStore worldName="Starquest Nexus & The Three Hidden Moons" returnTo="/starquest" /></div>);
}
