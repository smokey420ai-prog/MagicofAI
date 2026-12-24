import StarwirePrimeClient from "@/components/StarwirePrimeClient";
import CreditPackStore from "@/components/CreditPackStore";
import HdPlanetPanel from "@/components/HdPlanetPanel";
import PlanetCoopPanel from "@/components/PlanetCoopPanel";

export const metadata = {
  title: "Starwire Prime — Biggest News Planet in the Multiverse",
  description:
    "The giant news/report capital planet of Magic of AI Multiverse: screens everywhere showing what's going on across 1,000,153 base mixed planets plus James-published additions and what top users are doing. Anything published in the Multiverse is findable here. Published items buyable one-of-one with credits straight to the publisher; app/website sales 90/10. News Studio core first.",
};

export default function StarwirePage() {
  return (<div className="space-y-4"><StarwirePrimeClient /><PlanetCoopPanel planetId="starwire" planetName="Starwire Prime" /><HdPlanetPanel planet={{ id: "starwire", name: "Starwire Prime", cls: "app-tool", genre: "News capital", hue: 200 }} /><CreditPackStore worldName="Starwire Prime" returnTo="/starwire" /></div>);
}
