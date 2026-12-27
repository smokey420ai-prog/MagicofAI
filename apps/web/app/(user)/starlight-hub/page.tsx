import dynamic from "next/dynamic";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = {
  title: "Starlight Hub — Neon-Galaxy Portal Plaza",
  description:
    "Walk the Starlight Hub plaza in Magic of AI Multiverse: glowing portal districts to 1,000,153 planets, flagships, studios and home, avatar glow-trail identity, and the Three Hidden Moons key-ring HUD. Walking and previews free; actions cost credits success-only, owner free.",
};

const StarlightHub = dynamic(() => import("@/components/StarlightHub"), {
  ssr: false,
  loading: () => (
    <div role="status" aria-label="Loading the Starlight Hub plaza"
      className="glass grid place-items-center rounded-3xl p-6 text-sm text-slate-300" style={{ minHeight: 420 }}>
      ✨ Summoning the Starlight Hub…
    </div>
  ),
});

export default function StarlightHubPage() {
  return (
    <div className="space-y-4">
      <StarlightHub />
      <CreditPackStore worldName="Starlight Hub" returnTo="/starlight-hub" />
    </div>
  );
}
