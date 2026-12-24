import PersonalGalaxyClient from "@/components/PersonalGalaxyClient";
import CreditPackStore from "@/components/CreditPackStore";
import PlanetCoopPanel from "@/components/PlanetCoopPanel";

export const metadata = {
  title: "My Home Galaxy (15 Planets) — Magic of AI Multiverse",
  description:
    "Your private invite-only home galaxy: up to 15 planets — you make 3, each invited co-builder friend adds 2 with your approval. Full planet customization + quest builder; everything costs credits, owner free. The main 1,000,153-base-planet Multiverse is created by James alone; propose planets for his approval.",
};

export default function MyGalaxyPage() {
  return (<div className="space-y-4"><PersonalGalaxyClient /><PlanetCoopPanel planetId="my-galaxy" planetName="your home galaxy" /><CreditPackStore worldName="your home galaxy" returnTo="/my-galaxy" /></div>);
}
