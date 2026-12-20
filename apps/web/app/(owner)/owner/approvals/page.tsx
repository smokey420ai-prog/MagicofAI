import ApprovalQueue from "@/components/ApprovalQueue";

export const metadata = { title: "Approval Buttons" };

/**
 * Owner controls — approval buttons for agents and AI assistants
 * (James, Dec 19, 2026). Every agent/assistant action that needs
 * approval lands here: promo posts, ads, publishing, upgrades within
 * bounds, money movements. Each item shows what / who / where with a
 * big Approve button and a Reject button. Approve executes only that
 * item (promo/ads then publish from the Promo page or autopilot to
 * linked accounts); Reject discards it. Every decision is audit-logged.
 */
export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">✅ Approval Buttons</h1>
        <p className="page-sub">
          Your agents and AI assistants wait here for your word — Idea Agent pitches, bug fixes, promo posts, ads,
          publishing, upgrades and money movements. Approve runs only that item;
          Reject discards it. Nothing external or destructive ships without you.
        </p>
      </div>
      <ApprovalQueue />
    </div>
  );
}
