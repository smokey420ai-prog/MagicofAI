import FeaturePage from "@/components/FeaturePage";
import StudioJobRunner from "@/components/StudioJobRunner";

export const metadata = { title: "Music Studio" };

export default function Page() {
  return (
    <FeaturePage
      icon="🎵"
      title="Music Studio"
      sub="Songs & soundtracks — Starter: capped generations"
      status={{ kind: "demo", detail: "Generations run through the demo studio job pipeline (POST /api/studios/jobs) — simulated renders, not real model calls. No paid provider is called." }}
      
      
    >
      <StudioJobRunner jobType="music" title="Music Studio" placeholder="Lo-fi beat, 92 BPM, rainy mood…"  />
      
    </FeaturePage>
  );
}
