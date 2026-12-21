import Link from "next/link";
import Card from "@/components/Card";
import { fetchOwnerJson } from "@/lib/ownerApi";
import { serverBackendGet } from "@/lib/backend";
import LiveDataPanel from "@/components/LiveDataPanel";
import DemoBanner, { NotConnected } from "@/components/DemoBanner";
import { TIERS, TRIAL } from "@/lib/tiers";

export const metadata = { title: "Subscription Management" };

/**
 * Owner Subscription Management (§47 module 10; spec §34.6).
 * Plans come from GET /subscriptions/plans when the backend
 * answers, else the canonical tier constants. Subscriber
 * counts come from GET /owner/overview when it answers.
 * There is no owner subscription-list endpoint yet — that gap
 * is stated, not papered over.
 */
export default async function OwnerSubscriptionsPage() {
  const [plans, overview] = await Promise.all([
    serverBackendGet<unknown[]>("/subscriptions/plans"),
    fetchOwnerJson<Record<string, unknown>>("/owner/overview"),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Subscription Management</h1>
        <p className="page-sub">
          Plans, trials, paid subscribers, renewals & revenue — owner controls per §34.6
        </p>
      </div>

      {overview === null && plans === null && <DemoBanner what="the subscription figures on this page" />}

      {overview !== null && (
        <LiveDataPanel endpoint="GET /owner/overview" title="Subscriber counts" data={overview} />
      )}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Card title={TRIAL.name} sub={`${TRIAL.priceLabel} · EVERYTHING (same as Universe $70)`}>
          <ul className="space-y-2 text-sm text-slate-300">
            {TRIAL.features.map((f) => (
              <li key={f} className="flex gap-2"><span className="text-fuchsia-300">✦</span> {f}</li>
            ))}
          </ul>
        </Card>
        {(["starter", "creator", "pro", "studio", "universe"] as const).map((id) => (
          <Card key={id} title={TIERS[id].name} sub={TIERS[id].priceLabel}>
            <ul className="space-y-2 text-sm text-slate-300">
              {TIERS[id].features.slice(0, 5).map((f) => (
                <li key={f} className="flex gap-2"><span className="text-fuchsia-300">✦</span> {f}</li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      {plans !== null ? (
        <LiveDataPanel endpoint="GET /subscriptions/plans" title="Plans (backend)" data={plans} />
      ) : (
        <NotConnected
          endpoint="/subscriptions/plans"
          what="Live plan records — the plan cards above are the canonical tier constants from the Dec 7 override, not records read from the backend."
        />
      )}

      <Card title="Owner controls (§34.6)" sub="What the owner can do — and what is wired">
        <ul className="space-y-2 text-sm text-slate-300">
          <li>✅ <b className="text-white">View</b> active trials, paid subscribers, cancellations, failed payments, revenue, conversion & retention — via /owner/overview when the backend answers.</li>
          <li>⚠️ <b className="text-white">Per-subscriber list, renewals & refunds</b> — no owner subscription-list endpoint exists yet; the user list at /owner/users is the nearest live data.</li>
          <li>⚠️ <b className="text-white">Configure plans, trial duration, price & billing policy</b> — the plan values above are constants in code; there is no plan-admin endpoint yet. Pricing changes must be communicated in advance per §34.6.</li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/owner/users" className="btn-ghost">Open user list</Link>
          <Link href="/pricing" className="btn-ghost">View public pricing</Link>
        </div>
      </Card>
    </div>
  );
}
