import { redirect } from "next/navigation";

/** Billing moved to /subscription (same management UI, canonical route per §54). */
export default function BillingRedirect() {
  redirect("/subscription");
}
