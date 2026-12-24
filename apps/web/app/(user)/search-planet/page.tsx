import type { Metadata } from "next";
import SearchPlanetClient from "@/components/SearchPlanetClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata: Metadata = {
  title: "Oracle Lantern — Search Engine Planet",
  description:
    "Search anything on the internet through Oracle Lantern: web + news with cited AI answers, unified search across all 1,000,153 base Multiverse planets plus James-published additions, voice search, saved collections and private history.",
};

export default function SearchPlanetPage() {
  return (<div className="space-y-4"><SearchPlanetClient /><CreditPackStore worldName="Oracle Lantern" returnTo="/search-planet" /></div>);
}
