import FeaturePage from "@/components/FeaturePage";
import StudioJobRunner from "@/components/StudioJobRunner";

export const metadata = { title: "Audiobook Studio" };

export default function Page() {
  return (
    <FeaturePage
      icon="📚"
      title="Audiobook Studio"
      sub="Narrated books — Creator plan"
      status={{ kind: "demo", detail: "Audiobook generation runs through the demo studio job pipeline (POST /api/studios/jobs) — simulated renders, not real model calls." }}
      tierFeature="audiobook-studio" tierFeatureName="Audiobook Studio"
      
    >
      <StudioJobRunner jobType="audiobook" title="Audiobook Studio" placeholder="Chapter one of your novel…" />
    </FeaturePage>
  );
}
