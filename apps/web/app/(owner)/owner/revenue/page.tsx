import Card from "@/components/Card";
import { fetchOwnerJson } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import BackendUnavailable from "@/components/BackendUnavailable";
import DataTable from "@/components/DataTable";
import SvgChart from "@/components/SvgChart";
import { finance, money } from "@/lib/mock";

export const metadata = { title: "Revenue" };

function MockRevenue() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Revenue</h1>
        <p className="page-sub">Ledger of every settled & pending transaction</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Available", money(finance.balance), "💰"],
          ["Pending", money(finance.pending), "⏳"],
          ["Lifetime", money(finance.lifetime), "🏆"],
        ].map(([label, value, icon]) => (
          <Card key={label as string} className="!p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
              <span className="text-xl">{icon}</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{value}</p>
          </Card>
        ))}
      </div>

      <Card title="Monthly revenue" sub="Trailing 12 months">
        <SvgChart
          variant="line"
          data={finance.revenueSeries}
          labels={finance.revenueLabels}
          color="#22d3ee"
          yFormat="usd-k"
        />
      </Card>

      <Card title="Ledger" sub={`${finance.revenueRows.length} recent transactions`}>
        <DataTable
          columns={[
            { key: "id", label: "Txn ID", render: (r) => <code className="text-xs text-slate-400">{r.id}</code> },
            { key: "date", label: "Date" },
            { key: "source", label: "Source", render: (r) => <span className="badge">{r.source}</span> },
            { key: "desc", label: "Description" },
            { key: "amount", label: "Amount", className: "text-right", render: (r) => money(r.amount) },
            {
              key: "status",
              label: "Status",
              render: (r) => (
                <span className={`badge ${r.status === "Settled" ? "badge-green" : "badge-amber"}`}>
                  {r.status}
                </span>
              ),
            },
          ]}
          rows={finance.revenueRows}
          rowKey={(r) => r.id}
        />
        <p className="mt-3 text-xs text-slate-500">
          Tax & legal filing is autonomous-deferred: the ledger feeds quarterly reminders instead.
        </p>
      </Card>
    </div>
  );
}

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
