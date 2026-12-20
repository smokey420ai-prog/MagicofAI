import Link from "next/link";
import Card from "@/components/Card";
import { fetchOwnerMany } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import BackendUnavailable from "@/components/BackendUnavailable";

export const metadata = { title: "Owner Earnings" };

/**
 * Owner Earnings (§47 module 12; spec §49.4–49.6 financial
 * overview + withdrawal center display). Live ledger and
 * withdrawal records render when the backend answers; otherwise an honest unavailable state renders — no invented figures.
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


      {revenue !== null && (
        <LiveDataPanel endpoint="GET /owner/revenue" title="Revenue ledger" data={revenue} />
      )}
      {withdrawals !== null && (
        <LiveDataPanel endpoint="GET /owner/withdrawals" title="Withdrawals" data={withdrawals} />
      )}

      {!live && <BackendUnavailable what="Earnings" />}

      <div className="flex flex-wrap gap-3">
        <Link href="/owner/revenue" className="btn-ghost">Revenue ledger</Link>
        <Link href="/owner/withdrawals" className="btn-ghost">Withdrawal center</Link>
      </div>
    </div>
  );
}
