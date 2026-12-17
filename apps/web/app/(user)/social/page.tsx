import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "Social Network" };

export default function Page() {
  return (
    <FeaturePage
      icon="🌐"
      title="Social Network"
      sub="Post, react, follow — included on every plan"
      status={{ kind: "demo", detail: "The social pieces exist separately today (Discover feed, Messages, Profile) — there is no dedicated social home route yet, so this page links them together." }}
      
      links={[{ href: "/discover", label: "Discover feed", primary: true }, { href: "/messages", label: "Messages" }, { href: "/profile", label: "Your profile" }]}
    >
      
    </FeaturePage>
  );
}
