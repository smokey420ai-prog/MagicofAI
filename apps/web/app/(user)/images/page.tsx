import FeaturePage from "@/components/FeaturePage";
import StudioJobRunner from "@/components/StudioJobRunner";

export const metadata = { title: "Image Studio" };

export default function Page() {
  return (
    <FeaturePage
      icon="🖼️"
      title="Image Studio"
      sub="Art & illustration — Starter: capped generations, Creator: uncapped (fair use)"
      status={{ kind: "demo", detail: "Generations run through the demo studio job pipeline (POST /api/studios/jobs) — simulated renders, not real model calls. No paid provider is called." }}
      
      
    >
      <StudioJobRunner jobType="image" title="Image Studio" placeholder="Neon harbor at midnight, cinematic…"  />
      
    </FeaturePage>
  );
}
