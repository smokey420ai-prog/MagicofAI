import Card from "@/components/Card";
import { fetchOwnerJson } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import BackendUnavailable from "@/components/BackendUnavailable";
import DataTable from "@/components/DataTable";
import SvgChart from "@/components/SvgChart";

export const metadata = { title: "Revenue" };

/**
 * Wired to the real API: when the backend answers, live records
 * render; otherwise an honest unavailable state renders (no invented figures).
 */
export default async function Page() {
  const data = await fetchOwnerJson("/owner/revenue");
  if (data !== null) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="page-title">Revenue</h1>
          <p className="page-sub">Ledger of every settled & pending transaction — live from the backend</p>
        </div>
        <LiveDataPanel endpoint="GET /owner/revenue" title="Revenue ledger" data={data} />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <BackendUnavailable what="owner/revenue" />
    </div>
  );
}
