import { fetchOwnerJson, fetchOwnerMany } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import DemoBanner from "@/components/DemoBanner";
import AgentsPageClient from "./Client";

export const metadata = { title: "Agent Operations" };

/**
 * Owner page wired to the real API: when the backend answers,
 * the live records render below; when it does not, the demo UI
 * renders with a DemoBanner — never presented as real data.
 */
export default async function Page() {
  const many = await fetchOwnerMany([
    "/owner/agents",
    "/owner/tasks"
  ]);
  const data = Object.values(many).every((v) => v !== null) ? many : null;
  if (data !== null) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="page-title">Agent Operations</h1>
          <p className="page-sub">One orchestration framework · named agent roles (per launch plan — not 2,000 separate systems)</p>
        </div>
        <LiveDataPanel endpoint="GET /owner/agents, /owner/tasks" title="Agent workforce & task queue" data={data} />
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
      <AgentsPageClient />
    </div>
  );
}
