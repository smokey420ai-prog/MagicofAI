import Card from "@/components/Card";
import { fetchOwnerJson } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import BackendUnavailable from "@/components/BackendUnavailable";
import SvgChart from "@/components/SvgChart";
import DataTable from "@/components/DataTable";
import { analytics, finance } from "@/lib/mock";

export const metadata = { title: "Analytics" };

const MONTHS = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"];

function MockAnalytics() {
  const last = (a: number[]) => a[a.length - 1];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Analytics</h1>
        <p className="page-sub">Growth, engagement & top content</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Total users", last(analytics.usersSeries).toLocaleString(), "+13.5% MoM", "👥"],
          ["Engagement score", `${last(analytics.engagementSeries)}/100`, "+3 pts MoM", "💜"],
          ["Trial → Pro conversion", `${last(analytics.convSeries)}%`, "+0.3pp MoM", "🎯"],
        ].map(([label, value, delta, icon]) => (
          <Card key={label as string} className="!p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
              <span className="text-xl">{icon}</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{value}</p>
            <p className="mt-1 text-xs text-emerald-300">{delta}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="User growth" sub="Registered creators, trailing 12 months">
          <SvgChart variant="line" data={analytics.usersSeries} labels={MONTHS} color="#8b5cf6" />
        </Card>
        <Card title="Engagement" sub="Composite score, trailing 12 months">
          <SvgChart variant="line" data={analytics.engagementSeries} labels={MONTHS} color="#22d3ee" />
        </Card>
        <Card title="Daily active users" sub="Last 14 days (Sep 12–25)">
          <SvgChart variant="bar" data={analytics.dau} labels={analytics.dauLabels} color="#e879f9" />
        </Card>
        <Card title="Conversion" sub="Trial → Pro %, trailing 12 months">
          <SvgChart
            variant="line"
            data={analytics.convSeries}
            labels={MONTHS}
            color="#fbbf24"
            yFormat="pct"
          />
        </Card>
      </div>

      <Card title="Top content" sub="Best-selling marketplace assets">
        <DataTable
          columns={[
            { key: "name", label: "Asset" },
            { key: "sales", label: "Sales" },
            { key: "rev", label: "Revenue", className: "text-right" },
          ]}
          rows={analytics.topContent}
          rowKey={(r) => r.name}
        />
      </Card>

      <p className="text-xs text-slate-500">
        Revenue labels: {finance.revenueLabels.join(", ")} · Mock analytics; production reads from the warehouse.
      </p>
    </div>
  );
}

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
