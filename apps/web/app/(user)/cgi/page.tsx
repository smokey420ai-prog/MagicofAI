import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "CGI & 3D Studio" };

export default function Page() {
  return (
    <FeaturePage
      icon="🧊"
      title="CGI & 3D Studio"
      sub="3D scenes, rigs & renders — Creator plan"
      status={{ kind: "planned", detail: "CGI & 3D Studio is a later phase per the launch plan. The Avatar Studio covers character building today." }}
      tierFeature="cgi-3d-studio" tierFeatureName="CGI & 3D Studio"
      links={[{ href: "/avatar", label: "Open Avatar Maker", primary: true }]}
    >
      
    </FeaturePage>
  );
}
