import type { Metadata } from "next";
import SearchPlanetClient from "@/components/SearchPlanetClient";

export const metadata: Metadata = {
  title: "Oracle Lantern — Search Engine Planet",
  description:
    "Search anything on the internet through Oracle Lantern: web + news with cited AI answers, unified search across all 200,153 base Multiverse planets plus James-published additions, voice search, saved collections and private history.",
};

export default function SearchPlanetPage() {
  return <SearchPlanetClient />;
}
