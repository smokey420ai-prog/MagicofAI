import { Suspense } from "react";
import type { Metadata } from "next";
import MultiverseNetworkClient from "@/components/MultiverseNetworkClient";

export const metadata: Metadata = {
  title: "Multiverse Network",
  description:
    "The unifying network for Magic of AI Multiverse: 1,000,153 base planets plus James-published additions, citizen referrals, friends, creators, agents, tools/skills, events and ship routes — plus creation rights and the multi-database architecture.",
};

export default function NetworkPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-3xl px-4 py-16 text-center text-slate-300">Connecting to the Multiverse Network…</main>}>
      <MultiverseNetworkClient />
    </Suspense>
  );
}
