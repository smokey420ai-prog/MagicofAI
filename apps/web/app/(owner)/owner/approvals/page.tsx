import ApprovalsClient from "./Client";

export const metadata = { title: "Approval Buttons" };

/**
 * Owner controls — approval buttons for agents and AI assistants
 * (James, Dec 19, 2026; upgraded Dec 21, 2026). Every agent action
 * that needs approval lands here with a computed risk tier
 * (low = bulk-eligible, medium, high = hard-bound, blocked),
 * expiry, filters/search and an audit log. Approve executes only
 * that item and triggers the bounded build/update/upgrade pipeline
 * (low-risk follow-ups auto-queue; deploy/publish/spend/credentials/
 * deletion/pricing/money stay gated for explicit approval, with
 * rollback). Bulk approve is low-risk-only — hard bounds never
 * auto/bulk. Reject discards. Stale items expire unexecuted.
 */
export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">✅ Approval Buttons</h1>
        <p className="page-sub">
          Your agents and AI assistants wait here for your word — Idea Agent pitches, bug fixes, promo posts, ads,
          publishing, upgrades and money movements. Approve runs only that item and queues its
          build/verify pipeline; Reject discards it. Low-risk items can be bulk-approved;
          hard-bound items always need your explicit per-item approval, and stale items expire.
        </p>
      </div>
      <ApprovalsClient />
    </div>
  );
}
