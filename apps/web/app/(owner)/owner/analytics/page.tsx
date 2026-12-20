import Card from "@/components/Card";
import { fetchOwnerJson } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import BackendUnavailable from "@/components/BackendUnavailable";
import SvgChart from "@/components/SvgChart";
import DataTable from "@/components/DataTable";

export const metadata = { title: "Analytics" };

/**
 * Wired to the real API: when the backend answers, live records
 * render; otherwise an honest unavailable state renders (no invented figures).
 */
export default async function Page() {
  const data = await fetchOwnerJson("/owner/analytics");
  if (data !== null) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-sub">Growth, engagement & top content — live from the backend</p>
        </div>
        <LiveDataPanel endpoint="GET /owner/analytics" title="Analytics" data={data} />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <BackendUnavailable what="owner/analytics" />
    </div>
  );
}
