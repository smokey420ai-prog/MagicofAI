import FeaturePage from "@/components/FeaturePage";
import StudioJobRunner from "@/components/StudioJobRunner";

export const metadata = { title: "Voice Studio" };

export default function Page() {
  return (
    <FeaturePage
      icon="🎙️"
      title="Voice Studio"
      sub="Basic text-to-speech on Starter — voice cloning is Creator-only and consent-gated"
      status={{ kind: "demo", detail: "Generations run through the demo studio job pipeline (POST /api/studios/jobs) — simulated renders, not real model calls. No paid provider is called." }}
      
      
    >
      <StudioJobRunner jobType="voice" title="Voice Studio" placeholder="Paste the script to narrate…" note="⚠️ Voice cloning is consent-gated and audit-trailed — ownership is verified before any clone. Cloning is not available on the Starter plan." />
      
    </FeaturePage>
  );
}
