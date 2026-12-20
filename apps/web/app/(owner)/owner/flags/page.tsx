import OwnerRealList from "@/components/OwnerRealList";
export const metadata = { title: "🚩 Feature Flags — Magic of AI" };
export default function Page() {
  return <OwnerRealList endpoint="owner/flags" title="🚩 Feature Flags" />;
}
