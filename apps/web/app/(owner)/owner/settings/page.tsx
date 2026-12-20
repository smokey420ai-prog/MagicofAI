import { fetchOwnerJson, fetchOwnerMany } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import DemoBanner from "@/components/DemoBanner";
import Link from "next/link";
import Card from "@/components/Card";
import OwnerSettingsPageClient from "./Client";

export const metadata = { title: "Platform Settings" };

/**
 * Owner page wired to the real API: when the backend answers,
 * the live records render below; when it does not, the demo UI
 * renders with a DemoBanner — never presented as real data.
 */
export default async function Page() {
  const data = await fetchOwnerJson("/owner/settings");
  if (data !== null) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="page-title">Platform Settings</h1>
          <p className="page-sub">Brand, billing policy, integrations & danger zone</p>
        </div>
        <LiveDataPanel endpoint="GET /owner/settings" title="Platform settings" data={data} />
        <Card title="Danger zone" className="!border-red-400/20">
          <div className="flex flex-wrap gap-3">
            <button disabled aria-disabled="true" title="No render-cache purge endpoint exists yet"
              className="btn-ghost btn-sm cursor-not-allowed !border-red-400/30 !text-red-300 opacity-50">
              Purge render cache (not available yet)
            </button>
            <Link href="/owner/keyforge" className="btn-ghost btn-sm !border-red-400/30 !text-red-300">
              Rotate API keys in KeyForge →
            </Link>
          </div>
        </Card>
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
      <OwnerSettingsPageClient />
    </div>
  );
}
