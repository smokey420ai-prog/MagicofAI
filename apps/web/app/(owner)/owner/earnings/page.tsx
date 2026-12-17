import Link from "next/link";
import Card from "@/components/Card";
import { fetchOwnerMany } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import DemoBanner from "@/components/DemoBanner";
import { finance, money } from "@/lib/mock";

export const metadata = { title: "Owner Earnings" };

/**
 * Owner Earnings (§47 module 12; spec §49.4–49.6 financial
 * overview + withdrawal center display). Live ledger and
 * withdrawal records render when the backend answers; otherwise
 * the demo figures below are shown with a DemoBanner — a
 * displayed balance is not a withdrawable balance.
 */
export default async function OwnerEarningsPage() {
  const data = await fetchOwnerMany(["/owner/revenue", "/owner/withdrawals"]);
  const revenue = data["/owner/revenue"];
  const withdrawals = data["/owner/withdrawals"];
  const live = revenue !== null || withdrawals !== null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Owner Earnings</h1>
        <p className="page-sub">
          Financial overview (§49.4) & withdrawal center display (§49.5) — revenue today, this
          week, this month, this year; gross, fees, refunds, net earnings
        </p>
      </div>

      {!live && <DemoBanner what="the earnings figures on this page" />}

      {revenue !== null && (
        <LiveDataPanel endpoint="GET /owner/revenue" title="Revenue ledger" data={revenue} />
      )}
      {withdrawals !== null && (
        <LiveDataPanel endpoint="GET /owner/withdrawals" title="Withdrawals" data={withdrawals} />
      )}

      {!live && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ["Available balance", money(finance.balance), "💰"],
              ["Pending settlement", money(finance.pending), "⏳"],
              ["Lifetime revenue", money(finance.lifetime), "🏆"],
            ].map(([label, value, icon]) => (
              <Card key={label} className="!p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {label} <span className="text-amber-300 normal-case">(demo)</span>
                  </p>
                  <span className="text-xl">{icon}</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-white">{value}</p>
              </Card>
            ))}
          </div>
          <Card title="Financial overview (§49.4)" sub="Demo figures — not reconciled to any payment provider">
            <ul className="space-y-2 text-sm text-slate-300">
              <li>• Gross revenue, processing fees, refunds, chargebacks, operating costs and net platform earnings are shown here only once the ledger is live and reconciled to provider settlements.</li>
              <li>• Pending provider settlements and the available payout balance must exclude customer funds and pending funds — the demo figures above do not.</li>
              <li>• Payouts are Stripe-only: earnings settle daily into the Stripe business account and the business debit card ending 8365 spends from it; debit-card withdrawals use Stripe Instant Payouts.</li>
            </ul>
          </Card>
        </>
      )}

      <div className="flex flex-wrap gap-3">
        <Link href="/owner/revenue" className="btn-ghost">Revenue ledger</Link>
        <Link href="/owner/withdrawals" className="btn-ghost">Withdrawal center</Link>
      </div>
    </div>
  );
}
