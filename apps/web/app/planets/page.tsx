import { Suspense } from "react";
import type { Metadata } from "next";
import PlanetRegistryClient from "@/components/PlanetRegistryClient";

export const metadata: Metadata = {
  title: "Planet Registry — 1,000,153 base planets + James-published additions",
  description:
    "Browse, search and open every planet in Magic of AI Multiverse: 250,153 app/tool planets + 250,000 movie worlds + 250,000 game worlds + 250,000 TV worlds (incl. 80,000 original TV Cartoon Planets), mixed together. Public previews free.",
};

export default function PlanetsPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-3xl px-4 py-16 text-center text-slate-300">Charting 1,000,153 base planets + James-published additions…</main>}>
      <PlanetRegistryClient />
    </Suspense>
  );
}
