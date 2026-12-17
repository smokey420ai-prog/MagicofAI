import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "Cartoon & Anime Maker" };

export default function Page() {
  return (
    <FeaturePage
      icon="🎭"
      title="Cartoon & Anime Maker"
      sub="Animated series & shorts — Creator plan"
      status={{ kind: "planned", detail: "Cartoon & Anime Maker is specified (§54) but not built yet — no animation provider is connected." }}
      tierFeature="cartoon-anime-maker" tierFeatureName="Cartoon & Anime Maker"
      links={[{ href: "/images", label: "Design characters in Image Studio", primary: true }]}
    >
      
    </FeaturePage>
  );
}
