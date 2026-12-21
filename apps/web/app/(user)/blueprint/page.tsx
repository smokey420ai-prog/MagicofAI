import BlueprintClient from "@/components/BlueprintClient";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Blueprint — Magic of AI" };

/** Blueprint page — internals (brain cores, ledger, canonical rules)
 *  are owner-only; see components/BlueprintClient.tsx. */
export default function BlueprintPage() {
  return <BlueprintClient isOwner={getSession().role === "owner"} />;
}
