import type { Metadata } from "next";
import PlanetDetailClient from "@/components/PlanetDetailClient";

export async function generateMetadata(
  { params }: { params: { id: string } },
): Promise<Metadata> {
  return {
    title: `Planet ${params.id}`,
    description:
      "A planet in Magic of AI Multiverse — core app/tool first, featured cast, 500+ citizens each with their own mini-quest and personal AI brain, quests, mini-game, features and skill moons. Public preview free; entry follows planet allowance + credits.",
  };
}

export default function PlanetDetailPage({ params }: { params: { id: string } }) {
  return <PlanetDetailClient id={params.id} />;
}
