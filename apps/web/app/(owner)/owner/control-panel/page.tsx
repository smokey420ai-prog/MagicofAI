import OwnerControlPanelClient from "@/components/OwnerControlPanelClient";

export const metadata = { title: "🎛️ Owner Control Panel — Magic of AI Multiverse" };

/**
 * Owner total command center (Dec 23, 2026). The (owner) layout
 * already redirects non-owners; the client reads the owner-only
 * GET /owner/control-panel aggregate through the signed-in
 * /api/backend proxy (allowlist already covers owner/ + finance/).
 * Money writes stay behind explicit confirms, and withdrawal
 * approval still requires James's passkey — nothing here moves
 * money on load, and there is no auto-withdrawal.
 */
export default function Page() {
  return <OwnerControlPanelClient />;
}
