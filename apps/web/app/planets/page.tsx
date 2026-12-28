import { Suspense } from "react";
import type { Metadata } from "next";
import PlanetRegistryClient from "@/components/PlanetRegistryClient";

export const metadata: Metadata = {
  title: "Planet Registry — 300 planets × 20 worlds (6,000 worlds)",
  description:
    "Browse, search and open 300 bigger planets in Magic of AI Multiverse, each with 20 walk-in worlds (6,000 worlds), 200,000 app/tool/skill catalog entries inside. Public previews free.",
};

export default function PlanetsPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-3xl px-4 py-16 text-center text-slate-300">Charting 300 planets × 20 worlds…</main>}>
      <PlanetRegistryClient />
    </Suspense>
  );
}
