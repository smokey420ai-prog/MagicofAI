import StarquestNexusClient from "@/components/StarquestNexusClient";
import StarquestGalaxyClient from "@/components/StarquestGalaxyClient";
import OpenUniverseClient from "@/components/OpenUniverseClient";
import ShipBuilderClient from "@/components/ShipBuilderClient";

export const metadata = {
  title: "Starquest Nexus — Center Galaxy Game World",
  description:
    "Center galaxy game world inside Magic of AI: avatar creator, 64 game planets, 1,250-quest catalog with 184,320 completable quests, 112,000 mini-game variants, 10,240 characters with brains and voices, movie/CGI cutscene studio, open-universe avatar travel with talking avatar + companion, spaceship builder with 1.27 billion combinations, Star Circles and creator marketplace 90/10. Original Magic of AI world.",
};

export default function StarquestPage() {
  return (<div className="space-y-4"><StarquestNexusClient /><OpenUniverseClient /><ShipBuilderClient /><StarquestGalaxyClient /></div>);
}
