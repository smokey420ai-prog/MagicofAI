import MagicTheaterClient from "@/components/MagicTheaterClient";
import HdPlanetPanel from "@/components/HdPlanetPanel";
import PlanetCoopPanel from "@/components/PlanetCoopPanel";
export const metadata = {
  title: "Magic Theater Planet — Magic of AI Multiverse",
  description: "Watch legally-free movies and TV (public domain + open license, true 4K where the source offers it), Magic Originals by the Agent Studio, creator premieres that auto-list on publish, and your own saved films — on Magic Theater Planet.",
};
export default function Page() {
  return (<div className="space-y-6"><MagicTheaterClient />
    <PlanetCoopPanel planetId="magic-theater-planet" planetName="Magic Theater Planet" />
    <HdPlanetPanel planet={{ id: "magic-theater-planet", name: "Magic Theater Planet", cls: "movie", genre: "Cinema theater", hue: 320 }} />
  </div>);
}
