import { redirect } from "next/navigation";
import BlueprintClient from "@/components/BlueprintClient";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Blueprint — Magic of AI Multiverse" };

/** Blueprint page — internals (brain cores, ledger, canonical rules)
 *  are owner-only; see components/BlueprintClient.tsx. */
export default function BlueprintPage() {
  // Owner internals (brain cores/ledger/canonical rules) are invisible
  // to non-owners; the API also enforces require_owner server-side.
  if (getSession().role !== "owner") redirect("/home");
  return <BlueprintClient isOwner />;
}
