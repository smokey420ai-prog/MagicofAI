import Card from "@/components/Card";
import { fetchOwnerJson } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import DemoBanner from "@/components/DemoBanner";
import FinanceAsk from "./FinanceAsk";
import type { FinanceSummary } from "@/lib/promoFinance";

export const metadata = { title: "Finance" };

function money(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100).toLocaleString()}.${String(abs % 100).padStart(2, "0")}`;
}

/**
 * Owner-only finance surface (V9.2 §§49.4–49.6) — the Financial Agent's
 * dashboard. Wired to the real API: when the backend answers, live
 * reconciled numbers render; otherwise an honest not-connected state,
 * never demo numbers presented as real. The control panel links here
 * and embeds the read-only GET /finance/summary.
 */
export default async function Page() {
  const data = await fetchOwnerJson<FinanceSummary>("/finance/summary");
  if (data === null) {
    return (
      <div className="space-y-6">
        <DemoBanner />
        <div>
          <h1 className="page-title">Finance</h1>
          <p className="page-sub">Owner-only · the Financial Agent&apos;s dashboard</p>
        </div>
        <Card title="Finance backend not connected" sub="Honest fallback — no demo numbers">
          <p className="text-sm text-slate-300">
            The finance summary needs the API running and an owner sign-in. When it connects you&apos;ll
            see settled revenue reconciled to the ledger, AI costs, MRR, net and available-to-withdraw,
            open problem flags, plain-language Q&amp;A, and a tax-ready CSV export. Money never moves
            without your explicit approval, and payments run live through Stripe; withdrawals still need your approval + passkey, and keys are
            supplied.
          </p>
        </Card>
        <Card title="Ask the Financial Agent" sub="Needs the API + owner sign-in">
          <FinanceAsk />
        </Card>
      </div>
    );
  }

  const statCards: [string, string, string][] = [
    ["Settled revenue", money(data.revenue.gross_settled_cents), "💰"],
    ["MRR", money(data.subscriptions.mrr_cents), "📈"],
    ["AI cost (total)", money(data.costs.ai_cost_total_cents), "🤖"],
    ["Net", money(data.net.net_cents), "📊"],
    ["Available to withdraw", money(data.net.available_to_withdraw_cents), "🏦"],
    ["Pending revenue", money(data.revenue.pending_revenue_cents), "⏳"],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Finance</h1>
        <p className="page-sub">
          Owner-only · live from the ledger · as of {new Date(data.as_of).toLocaleString()} · provider:{" "}
          {data.provider.provider}
          {data.provider.stub ? " (stubbed — no real money moves)" : " (live)"}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map(([label, value, icon]) => (
          <Card key={label} className="!p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
              <span className="text-xl">{icon}</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{value}</p>
          </Card>
        ))}
      </div>

      <Card title="Reconciliation" sub="Every total shows its parts — re-add it from the ledger">
        <p className="text-sm text-slate-300">{data.revenue.reconciliation}</p>
        <p className="mt-2 text-sm text-slate-300">{data.costs.reconciliation}</p>
        <p className="mt-2 text-sm text-slate-300">{data.net.reconciliation}</p>
        <p className="mt-2 text-xs text-slate-500">
          {data.costs.real_cost_note} {data.subscriptions.mrr_note}
        </p>
      </Card>

      <Card title="Ask the Financial Agent" sub="Plain-language answers from the live ledger">
        <FinanceAsk />
      </Card>

      <Card
        title={`Problem flags (${data.flag_count})`}
        sub="Failed payments, unusual spend, budget thresholds, payout problems"
      >
        {data.flags.length === 0 ? (
          <p className="text-sm text-slate-300">
            No financial problems flagged right now — no failed payments, no budget breaches, no stuck payouts.
          </p>
        ) : (
          <ul className="space-y-3">
            {data.flags.map((f) => (
              <li key={f.code} className="rounded-lg border border-white/10 p-3">
                <p className="text-sm font-semibold text-white">
                  <span className={`badge ${f.severity === "high" ? "badge-red" : "badge-amber"}`}>{f.severity}</span>{" "}
                  {f.title}
                </p>
                <p className="mt-1 text-sm text-slate-300">{f.explanation}</p>
                <p className="mt-1 text-sm text-slate-400">Fix: {f.suggested_fix}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Subscriptions" sub="MRR = Starter × $5 + Creator × $10">
        <p className="text-sm text-slate-300">
          {data.subscriptions.starter_active} Starter · {data.subscriptions.creator_active} Creator ·{" "}
          {data.subscriptions.trialing} trialing · {data.subscriptions.total_users} total users · MRR{" "}
          {data.subscriptions.mrr}
        </p>
      </Card>

      <Card title="Tax-ready export" sub="Income / expenses / refunds / AI cost as CSV for your accountant">
        <p className="text-sm text-slate-300">
          Download the year&apos;s ledger from the API:{" "}
          <code className="text-xs text-slate-400">GET /finance/export.csv?year={new Date().getFullYear()}</code>{" "}
          (owner-only) or the tax summary at <code className="text-xs text-slate-400">GET /finance/tax-summary</code>.
          This is a summary, not tax advice.
        </p>
      </Card>

      <LiveDataPanel endpoint="GET /finance/summary" title="Finance summary (raw)" data={data} />
    </div>
  );
}
