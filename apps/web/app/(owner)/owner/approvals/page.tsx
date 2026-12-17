import { fetchOwnerJson, fetchOwnerMany } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import DemoBanner from "@/components/DemoBanner";
import ApprovalsPageClient from "./Client";

export const metadata = { title: "Approval Board" };

/**
 * Owner page wired to the real API: when the backend answers,
 * the live records render below; when it does not, the demo UI
 * renders with a DemoBanner — never presented as real data.
 */
export default async function Page() {
  const data = await fetchOwnerJson("/owner/approvals");
  if (data !== null) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="page-title">Approval Board</h1>
          <p className="page-sub">Nothing destructive or external ships without your sign-off</p>
        </div>
        <LiveDataPanel endpoint="GET /owner/approvals" title="Approval items" data={data} />
        <p className="text-xs text-slate-500">
          Read-only live view — interactive actions against the live API (approve, pause,
          toggle) are not wired yet; they work only in the demo UI when the backend is unavailable.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <DemoBanner />
      <ApprovalsPageClient />
    </div>
  );
}
