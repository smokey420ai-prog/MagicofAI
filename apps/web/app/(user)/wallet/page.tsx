import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "Wallet" };

export default function Page() {
  return (
    <FeaturePage
      icon="👛"
      title="Wallet"
      sub="Your balances, payouts & rewards"
      status={{ kind: "not-connected", endpoint: "/wallet", detail: "no wallet endpoint exists yet — billing lives at /subscription." }}
      
      links={[{ href: "/subscription", label: "Manage subscription", primary: true }, { href: "/marketplace", label: "Marketplace" }]}
    >
      
    </FeaturePage>
  );
}
