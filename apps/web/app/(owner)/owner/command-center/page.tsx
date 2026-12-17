import CommandCenterClient from "@/components/CommandCenterClient";

export const metadata = { title: "Owner Control Panel" };

/**
 * Owner Control Panel (§47 module 2 + Dec 7 control-panel build) — the
 * owner home screen: system status, pre-approval window, financials
 * (read-only summary + links), approval queue, research & upgrades,
 * change log, and upgrade controls (migrations, rebuilds).
 *
 * Owner-only: the (owner) layout redirects non-owners, the proxy
 * (/api/backend/*) requires the owner session, and every backend
 * endpoint requires the owner role server-side.
 */
export default function CommandCenterPage() {
  return <CommandCenterClient />;
}
