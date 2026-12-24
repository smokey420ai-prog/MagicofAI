import { Suspense } from "react";
import type { Metadata } from "next";
import PlanetRegistryClient from "@/components/PlanetRegistryClient";

export const metadata: Metadata = {
  title: "Planet Registry — 200,153 base planets + James-published additions",
  description:
    "Browse, search and open every planet in Magic of AI Multiverse: 50,153 app/tool planets + 50,000 movie worlds + 50,000 game worlds + 50,000 TV worlds, mixed together. Public previews free.",
};

export default function PlanetsPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-3xl px-4 py-16 text-center text-slate-300">Charting 200,153 base planets + James-published additions…</main>}>
      <PlanetRegistryClient />
    </Suspense>
  );
}
