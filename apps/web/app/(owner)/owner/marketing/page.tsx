import FeaturePage from "@/components/FeaturePage";
import Card from "@/components/Card";
import { fetchOwnerJson } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import DemoBanner from "@/components/DemoBanner";

export const metadata = { title: "Marketing & Promotions" };

interface CampaignPerf {
  impressions: number;
  clicks: number;
  registrations: number;
  trial_starts: number;
  paid_conversions: number;
  spend_cents: number;
  revenue_cents: number;
  ctr_pct: number;
  conversion_rate_pct: number;
  cost_per_acquisition_cents: number | null;
  has_data: boolean;
  note: string;
}

interface Campaign {
  id: string;
  name: string;
  status: string;
  budget_cents: number;
  spent_cents: number;
  performance: CampaignPerf;
}

function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Marketing and Promotion AI (§47 module 14; spec §52.1–52.2).
 * Wired to the Promoting Assistant's live endpoints (GET /promo/campaigns,
 * GET /promo/performance): when the backend answers, real campaigns and
 * real recorded metrics render; otherwise the honest not-connected state
 * below — metrics are never invented.
 */
export default async function MarketingPage() {
  const campaigns = await fetchOwnerJson<Campaign[]>("/promo/campaigns");
  const performance = await fetchOwnerJson<Record<string, unknown>>("/promo/performance");

  if (campaigns === null) {
    return (
      <div className="space-y-6">
        <DemoBanner />
        <FeaturePage
          icon="📣"
          title="Marketing & Promotions"
          sub="GOD AI campaign manager — approve, schedule, budget & measure"
          status={{
            kind: "not-connected",
            endpoint: "/promo/campaigns",
            detail:
              "the promoting-agent backend isn't reachable right now, so live campaigns can't load. Campaigns are created and controlled via POST/PATCH /promo/campaigns (owner-only); drafts live at /owner/marketing/promoting.",
          }}
        >
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Campaign manager controls (§52.1)" sub="Built — needs the API">
              <ul className="space-y-2 text-sm text-slate-300">
                <li>• Approve, reject, edit, schedule, pause, resume and stop campaigns</li>
                <li>• Set budgets and review results</li>
                <li>• Campaigns must respect platform rules, privacy, anti-spam requirements and advertising disclosures</li>
                <li>• Drafts are made by the Promoting Assistant at /owner/marketing/promoting and wait for owner approval before publishing</li>
              </ul>
            </Card>
            <Card title="Marketing metrics (§52.2)" sub="Specified — recorded only from real analytics">
              <ul className="space-y-2 text-sm text-slate-300">
                <li>• Impressions, reach, clicks, website visitors, registrations</li>
                <li>• Trial starts, paid conversions, cost per acquisition</li>
                <li>• Campaign spend, attributed revenue, conversion rate</li>
                <li>• Metrics only when supplied by real analytics or connected providers — never invented</li>
              </ul>
            </Card>
          </div>
        </FeaturePage>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Marketing &amp; Promotions</h1>
        <p className="page-sub">GOD AI campaign manager — approve, schedule, budget &amp; measure · live from the backend</p>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Campaigns (§52.1)" sub={`${campaigns.length} campaign(s) — owner-only controls`}>
          {campaigns.length === 0 ? (
            <p className="text-sm text-slate-300">
              No campaigns yet. Create one via POST /promo/campaigns (owner-only) or draft promotion copy
              with the Promoting Assistant at /owner/marketing/promoting.
            </p>
          ) : (
            <ul className="space-y-3">
              {campaigns.map((c) => (
                <li key={c.id} className="rounded-lg border border-white/10 p-3">
                  <p className="text-sm font-semibold text-white">
                    {c.name}{" "}
                    <span className={`badge ${c.status === "paused" ? "badge-amber" : "badge-green"}`}>{c.status}</span>
                  </p>
                  <p className="mt-1 text-sm text-slate-300">
                    Budget {money(c.budget_cents)} · spent {money(c.spent_cents)} ·{" "}
                    {c.performance.impressions.toLocaleString()} impressions · {c.performance.clicks.toLocaleString()}{" "}
                    clicks · {c.performance.paid_conversions} paid conversions
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{c.performance.note}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Marketing metrics (§52.2)" sub="Recorded only from real analytics — never invented">
          {performance ? (
            <ul className="space-y-2 text-sm text-slate-300">
              <li>• Impressions: {((performance.impressions as number) ?? 0).toLocaleString()}</li>
              <li>• Clicks: {((performance.clicks as number) ?? 0).toLocaleString()}</li>
              <li>• Registrations: {(performance.registrations as number) ?? 0}</li>
              <li>• Trial starts: {(performance.trial_starts as number) ?? 0}</li>
              <li>• Paid conversions: {(performance.paid_conversions as number) ?? 0}</li>
              <li>• Spend: {money((performance.spend_cents as number) ?? 0)} · attributed revenue: {money((performance.revenue_cents as number) ?? 0)}</li>
              <li>• CTR: {(performance.ctr_pct as number) ?? 0}% · conversion rate: {(performance.conversion_rate_pct as number) ?? 0}%</li>
            </ul>
          ) : (
            <p className="text-sm text-slate-300">No performance data recorded yet.</p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            Approve, pause, resume or stop a campaign via PATCH /promo/campaigns/:id (owner-only). Nothing is
            published publicly without owner approval, and no paid ads are ever bought by the agent.
          </p>
        </Card>
      </div>
      <LiveDataPanel endpoint="GET /promo/campaigns" title="Campaigns (raw)" data={campaigns} />
    </div>
  );
}
