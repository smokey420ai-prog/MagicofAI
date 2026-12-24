import TeamMagicAvengeClient from "@/components/TeamMagicAvengeClient";
import CreditPackStore from "@/components/CreditPackStore";
import InsideStoriesPanel from "@/components/InsideStoriesPanel";
import PlayableMiniGamesPanel from "@/components/PlayableMiniGamesPanel";
import HdPlanetPanel from "@/components/HdPlanetPanel";
import PlanetCoopPanel from "@/components/PlanetCoopPanel";

export const metadata = {
  title: "Team Magic Avenge — Hero-Team Cosmic Planet",
  description:
    "Featured hero-team movie-scene planet inside Magic of AI Multiverse: Hero Forge core, original hero cast vs the Shard Collector, nine-quest cosmic saga with mini-games on top. Similar spirit, never copied. Owner all free.",
};

export default function TeamMagicAvengePage() {
  return (<div className="space-y-4"><TeamMagicAvengeClient />
      <InsideStoriesPanel planet={{ id: "team-magic-avenge", name: "Team Magic Avenge", cls: "movie", genre: "Cosmic superhero team", hue: 215 }} />
      <PlayableMiniGamesPanel planet={{ id: "team-magic-avenge", name: "Team Magic Avenge", cls: "movie", genre: "Cosmic superhero team", hue: 215 }} />
      <HdPlanetPanel planet={{ id: "team-magic-avenge", name: "Team Magic Avenge", cls: "movie", genre: "Cosmic superhero team", hue: 215 }} />
      <PlanetCoopPanel planetId="team-magic-avenge" planetName="Team Magic Avenge" />
      <CreditPackStore worldName="Team Magic Avenge" returnTo="/team-magic-avenge" /></div>);
}
