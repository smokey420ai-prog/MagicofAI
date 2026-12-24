import TvWorldsClient from "@/components/TvWorldsClient";
import MixedUniverseClient from "@/components/MixedUniverseClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = {
  title: "TV-Show Worlds + Mixed Universe — Magic of AI Multiverse",
  description:
    "250,000 original TV-show episodic planets (incl. 80,000 TV Cartoon Planets in 8 original cartoon families) join 250,153 app/tool + 250,000 movie + 250,000 game planets = 1,000,153 base planets plus James-published additions, all mixed together so every jump lands on a different kind of planet. Episode quests, ensemble casts, 500+ citizens, creator cores first. Similar spirit, never copied shows.",
};

export default function TvWorldsPage() {
  return (<div className="space-y-4"><MixedUniverseClient /><TvWorldsClient /><CreditPackStore worldName="TV-Show Worlds" returnTo="/tv-worlds" /></div>);
}
