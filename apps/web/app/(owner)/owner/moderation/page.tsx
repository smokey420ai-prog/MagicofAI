import { fetchOwnerJson, fetchOwnerMany } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import DemoBanner from "@/components/DemoBanner";
import ModerationPageClient from "./Client";

export const metadata = { title: "Moderation Queue" };

/**
 * Owner page wired to the real API: when the backend answers,
 * the live records render below; when it does not, the demo UI
 * renders with a DemoBanner — never presented as real data.
 */
export default async function Page() {
  const data = await fetchOwnerJson("/owner/moderation");
  if (data !== null) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="page-title">Moderation Queue</h1>
          <p className="page-sub">AI-flagged + user-reported content awaiting review</p>
        </div>
        <LiveDataPanel endpoint="GET /owner/moderation" title="Moderation reports" data={data} />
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
      <ModerationPageClient />
    </div>
  );
}
