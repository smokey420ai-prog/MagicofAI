import OwnerRealList from "@/components/OwnerRealList";
export const metadata = { title: "🛡️ Moderation — Magic of AI" };
export default function Page() {
  return <OwnerRealList endpoint="owner/moderation" title="🛡️ Moderation" />;
}
