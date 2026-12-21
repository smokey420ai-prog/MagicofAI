import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import Card from "@/components/Card";
import { TIERS, TRIAL } from "@/lib/tiers";

export const metadata = { title: "Pricing", description: "7-day free trial, then Starter $5, Creator $10, Pro $20 or Studio $50/month — Studio includes everything. Cancel anytime.", alternates: { canonical: "/pricing" } };

export default function PricingPage() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <p className="hud-chip mx-auto flex w-fit">Galaxy plans</p>
        <h1 className="page-title mt-3 text-center">Simple pricing</h1>
        <p className="mx-auto mt-2 max-w-xl text-center text-slate-400">
          Start with 7 days of full Creator access — free, no card required. Then pick the
          plan that fits how you create. Everything runs in the cloud network —
          no device needs to be connected to the app.
        </p>

        <div className="mx-auto mt-10 grid max-w-6xl gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <Card title={TRIAL.name} sub="7 days · no card required" className="epic-card">
            <p className="text-4xl font-bold text-white">
              $0
              <span className="text-base font-normal text-slate-400"> · 7 days</span>
            </p>
            <p className="mt-1 text-sm font-semibold text-fuchsia-300">
              {TRIAL.monthlyCredits?.toLocaleString()} free credits included
            </p>
            <ul className="mt-4 space-y-2 text-sm text-slate-300">
              {TRIAL.features.map((f) => (
                <li key={f} className="flex gap-2"><span className="text-fuchsia-300">✦</span> {f}</li>
              ))}
            </ul>
            <Link href="/register?plan=trial" className="btn-ghost mt-6 w-full">Start free trial</Link>
          </Card>

          <Card title={TIERS.starter.name} sub="Partial features · cancel anytime" className="epic-card">
            <p className="text-4xl font-bold text-white">
              ${TIERS.starter.price}
              <span className="text-base font-normal text-slate-400">/mo</span>
            </p>
            <p className="mt-1 text-sm font-semibold text-fuchsia-300">
              {TIERS.starter.monthlyCredits?.toLocaleString()} free credits / month
            </p>
            <ul className="mt-4 space-y-2 text-sm text-slate-300">
              {TIERS.starter.features.map((f) => (
                <li key={f} className="flex gap-2"><span className="text-fuchsia-300">✦</span> {f}</li>
              ))}
            </ul>
            <Link href="/register?plan=starter" className="btn-ghost mt-6 w-full">Choose Starter</Link>
          </Card>

          <div className="relative">
            <div className="absolute -top-3 left-1/2 z-10 -translate-x-1/2">
              <span className="badge badge-violet !bg-fuchsia-600 !text-white">Best value</span>
            </div>
            <Card title={TIERS.creator.name} sub="Creator studios · cancel anytime" className="epic-card !border-fuchsia-500/40 shadow-glow">
              <p className="text-4xl font-bold text-white">
                ${TIERS.creator.price}
                <span className="text-base font-normal text-slate-400">/mo</span>
              </p>
              <p className="mt-1 text-sm font-semibold text-fuchsia-300">
                {TIERS.creator.monthlyCredits?.toLocaleString()} free credits / month
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-300">
                {TIERS.creator.features.map((f) => (
                  <li key={f} className="flex gap-2"><span className="text-fuchsia-300">✦</span> {f}</li>
                ))}
              </ul>
              <Link href="/register?plan=creator" className="btn-primary mt-6 w-full">Choose Creator</Link>
            </Card>
          </div>

          {(["pro", "studio"] as const).map((id) => (
            <Card key={id} title={TIERS[id].name} sub={`${TIERS[id].blurb} · cancel anytime`} className="epic-card">
              <p className="text-4xl font-bold text-white">
                ${TIERS[id].price}
                <span className="text-base font-normal text-slate-400">/mo</span>
              </p>
              <p className="mt-1 text-sm font-semibold text-fuchsia-300">
                {TIERS[id].monthlyCredits?.toLocaleString()} free credits / month
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-300">
                {TIERS[id].features.map((f) => (
                  <li key={f} className="flex gap-2"><span className="text-fuchsia-300">✦</span> {f}</li>
                ))}
              </ul>
              <Link href={`/register?plan=${id}`} className="btn-primary mt-6 w-full">Choose {TIERS[id].name}</Link>
            </Card>
          ))}
        </div>

        <div className="galaxy-panel mx-auto mt-8 max-w-3xl p-5 text-center">
          <p className="text-sm font-semibold text-white">👑 Platform owner — free forever</p>
          <p className="mt-1 text-sm text-slate-400">
            The designated owner account gets everything unlocked with no payment method required. Owner access is provisioned
            through a trusted process — an email address alone never grants owner rights.
          </p>
        </div>

        <p className="mt-8 text-center text-xs text-slate-500">
          Prices in USD, excluding tax — sales tax/VAT is calculated at checkout based on your location and shown before you pay. Marketplace purchases are separate one-time payments.{" "}
          <b className="text-slate-300">No-refunds policy: all sales are final</b> — subscriptions,
          marketplace purchases, credits/packs, themes, and anything else paid in the app are
          not refunded. Cancel anytime to stop future billing; you keep access until the period
          ends. Pay for subscriptions with any card or Cash App Pay (Apple Pay, Google Pay and Link where available) — Stripe shows the methods you're eligible for at checkout. Buy-now-pay-later options such as Klarna, Affirm or Afterpay, when Stripe shows them, are for eligible one-time purchases (like credit packs), not subscriptions (any card: Visa, Mastercard, Amex, Discover and more), all inside the app and website through secure Stripe checkout. No charge is made during your
          7-day free trial with 10,000 free credits (same as Studio). See the <Link href="/legal/refunds" className="underline">No-Refunds Policy</Link>.
        </p>
      </main>
      <PublicFooter />
    </>
  );
}
