import MagicPotWorldClient from "@/components/MagicPotWorldClient";
import CreditPackStore from "@/components/CreditPackStore";
import InsideStoriesPanel from "@/components/InsideStoriesPanel";
import PlayableMiniGamesPanel from "@/components/PlayableMiniGamesPanel";
import HdPlanetPanel from "@/components/HdPlanetPanel";
import PlanetCoopPanel from "@/components/PlanetCoopPanel";

export const metadata = {
  title: "Magic Pot World — Wizard Academy Planet",
  description:
    "Featured wizard-academy movie-scene planet inside Magic of AI Multiverse: Potion Lab and Spellbook creator core, original houses/cast/classes, quest chain and potion mini-games on top. Similar spirit, never copied. Owner all free.",
};

export default function MagicPotWorldPage() {
  return (<div className="space-y-4"><MagicPotWorldClient />
      <InsideStoriesPanel planet={{ id: "magic-pot-world", name: "Magic Pot World", cls: "movie", genre: "Fantasy wizard academy", hue: 275 }} />
      <PlayableMiniGamesPanel planet={{ id: "magic-pot-world", name: "Magic Pot World", cls: "movie", genre: "Fantasy wizard academy", hue: 275 }} />
      <HdPlanetPanel planet={{ id: "magic-pot-world", name: "Magic Pot World", cls: "movie", genre: "Fantasy wizard academy", hue: 275 }} />
      <PlanetCoopPanel planetId="magic-pot-world" planetName="Magic Pot World" />
      <CreditPackStore worldName="Magic Pot World" returnTo="/magic-pot-world" /></div>);
}
