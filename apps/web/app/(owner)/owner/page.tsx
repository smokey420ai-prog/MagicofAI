import Link from "next/link";
import Card from "@/components/Card";
import { fetchOwnerJson } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import BackendUnavailable from "@/components/BackendUnavailable";
import SvgChart from "@/components/SvgChart";
import { finance, money } from "@/lib/mock";

export const metadata = { title: "Owner Overview" };

function MockOverview() {
  const kpis = [
    { label: "Available balance", value: money(finance.balance), delta: "+12.4% MoM", icon: "💰" },
    { label: "MRR", value: money(finance.mrr), delta: "+9.1% MoM", icon: "📈" },
    { label: "Pending settlement", value: money(finance.pending), delta: "2 payouts in flight", icon: "⏳" },
    { label: "Churn", value: `${finance.churn}%`, delta: "-0.3pp MoM", icon: "📉" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Control Center</h1>
        <p className="page-sub">Platform health at a glance · lifetime revenue {money(finance.lifetime)}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="!p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{k.label}</p>
              <span className="text-xl">{k.icon}</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{k.value}</p>
            <p className="mt-1 text-xs text-emerald-300">{k.delta}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Revenue — trailing 12 months" sub="Subscriptions + marketplace + ad commissions">
          <SvgChart
            variant="line"
            data={finance.revenueSeries}
            labels={finance.revenueLabels}
            color="#8b5cf6"
            yFormat="usd-k"
          />
        </Card>
        <Card title="Revenue streams" sub="Lifetime mix">
          <SvgChart
            variant="donut"
            segments={finance.streams.map((s) => ({ name: s.name, pct: s.pct, color: s.color }))}
          />
          <ul className="mt-4 space-y-1.5 text-sm">
            {finance.streams.map((s) => (
              <li key={s.name} className="flex justify-between text-slate-300">
                <span>{s.name}</span>
                <span className="font-semibold text-white">{money(s.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {[
          ["💰 Revenue ledger", "/owner/revenue", "Every settled & pending transaction"],
          ["🏦 Withdrawals", "/owner/withdrawals", "Stripe business account & debit card payouts"],
          ["✅ Approval board", "/owner/approvals", `${"4"} items awaiting your sign-off`],
        ].map(([t, href, sub]) => (
          <Link key={href as string} href={href as string}>
            <Card className="transition hover:border-fuchsia-500/40">
              <p className="font-semibold text-white">{t}</p>
              <p className="mt-1 text-sm text-slate-400">{sub}</p>
              <p className="mt-3 text-sm font-medium text-fuchsia-300">Open →</p>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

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
