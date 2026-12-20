import Card from "@/components/Card";
import { fetchOwnerJson } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import BackendUnavailable from "@/components/BackendUnavailable";
import SvgChart from "@/components/SvgChart";

export const metadata = { title: "Owner Overview" };

/**
 * Wired to the real API: when the backend answers, live records
 * render; otherwise an honest unavailable state renders (no invented figures).
 */
export default async function Page() {
  const data = await fetchOwnerJson("/owner/overview");
  if (data !== null) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="page-title">Control Center</h1>
          <p className="page-sub">Platform health at a glance — live from the backend</p>
        </div>
        <LiveDataPanel endpoint="GET /owner/overview" title="Owner overview" data={data} />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <BackendUnavailable what="owner" />
    </div>
  );
}
