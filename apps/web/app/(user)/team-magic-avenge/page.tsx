import TeamMagicAvengeClient from "@/components/TeamMagicAvengeClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = {
  title: "Team Magic Avenge — Hero-Team Cosmic Planet",
  description:
    "Featured hero-team movie-scene planet inside Magic of AI Multiverse: Hero Forge core, original hero cast vs the Shard Collector, nine-quest cosmic saga with mini-games on top. Similar spirit, never copied. Owner all free.",
};

export default function TeamMagicAvengePage() {
  return (<div className="space-y-4"><TeamMagicAvengeClient /><CreditPackStore worldName="Team Magic Avenge" returnTo="/team-magic-avenge" /></div>);
}
