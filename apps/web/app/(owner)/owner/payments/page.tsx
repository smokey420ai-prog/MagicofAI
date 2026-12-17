import Link from "next/link";
import Card from "@/components/Card";
import { fetchOwnerJson } from "@/lib/ownerApi";
import LiveDataPanel from "@/components/LiveDataPanel";
import DemoBanner, { NotConnected } from "@/components/DemoBanner";

export const metadata = { title: "Payment Management" };

/**
 * Owner Payment Management (§47 module 11).
 * The revenue ledger (GET /owner/revenue) is the live source
 * when the backend answers. Payment-method, refund and
 * settlement management have no endpoints yet — stated here.
 */
export default async function OwnerPaymentsPage() {
  const revenue = await fetchOwnerJson("/owner/revenue");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Payment Management</h1>
        <p className="page-sub">Charges, refunds, settlements & provider fees</p>
      </div>

      {revenue === null && <DemoBanner what="the payment figures on this page" />}

      {revenue !== null ? (
        <LiveDataPanel endpoint="GET /owner/revenue" title="Revenue ledger" data={revenue} />
      ) : (
        <NotConnected
          endpoint="/owner/revenue"
          what="the revenue ledger — no payment records can be shown until the backend answers."
        />
      )}

      <Card title="Not wired yet" sub="Payment operations with no backend endpoint">
        <ul className="space-y-2 text-sm text-slate-300">
          <li>• <b className="text-white">Refunds</b> — no refund endpoint; refunds must be issued through the payment provider (Stripe, stubbed) once keys are supplied.</li>
          <li>• <b className="text-white">Failed payments & retries</b> — §34.4 requires notices, configured retries and a disclosed grace period; no endpoint tracks these yet.</li>
          <li>• <b className="text-white">Settlements & provider fees</b> — reconciled to payment-provider settlements per §49.4; no settlement records exist yet.</li>
          <li>• <b className="text-white">Payments are a stub</b> — checkout creates mock sessions (cs_mock_…) and no real charge is ever made in this build.</li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/owner/revenue" className="btn-ghost">Open revenue ledger</Link>
          <Link href="/owner/withdrawals" className="btn-ghost">Open withdrawals</Link>
        </div>
      </Card>
    </div>
  );
}
