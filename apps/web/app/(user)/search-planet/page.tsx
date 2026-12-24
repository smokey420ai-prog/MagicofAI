import type { Metadata } from "next";
import SearchPlanetClient from "@/components/SearchPlanetClient";
import CreditPackStore from "@/components/CreditPackStore";
import HdPlanetPanel from "@/components/HdPlanetPanel";
import PlanetCoopPanel from "@/components/PlanetCoopPanel";

export const metadata: Metadata = {
  title: "Oracle Lantern — Search Engine Planet",
  description:
    "Search anything on the internet through Oracle Lantern: web + news with cited AI answers, unified search across all 1,000,153 base Multiverse planets plus James-published additions, voice search, saved collections and private history.",
};

export default function SearchPlanetPage() {
  return (<div className="space-y-4"><SearchPlanetClient /><PlanetCoopPanel planetId="search-planet" planetName="Oracle Lantern" /><HdPlanetPanel planet={{ id: "search-planet", name: "Oracle Lantern", cls: "app-tool", genre: "Search engine library", hue: 45 }} /><CreditPackStore worldName="Oracle Lantern" returnTo="/search-planet" /></div>);
}
