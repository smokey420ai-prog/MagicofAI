import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "Social Media Maker" };

export default function Page() {
  return (
    <FeaturePage
      icon="📣"
      title="Social Media Maker"
      sub="Create & publish to your social channels — Creator plan"
      status={{ kind: "not-connected", endpoint: "/social/publish", detail: "no social publishing integration exists yet — publishing requires connected provider credentials, which the free-build rule defers." }}
      tierFeature="social-media-maker" tierFeatureName="Social Media Maker + publishing"
      links={[{ href: "/social", label: "Open Social Network", primary: true }]}
    >
      
    </FeaturePage>
  );
}
