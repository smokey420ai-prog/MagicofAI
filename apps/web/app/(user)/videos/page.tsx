import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "Video Studio" };

export default function Page() {
  return (
    <FeaturePage
      icon="🎬"
      title="Video Studio"
      sub="Short-form & long-form video — Creator plan · Phase 3"
      status={{ kind: "planned", detail: "Full video generation is deferred to Phase 3 per the launch plan. Generate storyboards in Image Studio and scripts in Story Studio for now." }}
      tierFeature="video-studio" tierFeatureName="Video Studio"
      links={[{ href: "/images", label: "Open Image Studio", primary: true }, { href: "/stories", label: "Open Story Studio" }]}
    >
      
    </FeaturePage>
  );
}
