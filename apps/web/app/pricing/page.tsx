import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import Card from "@/components/Card";
import { TIERS, TRIAL, CREDIT_PACKS, PLANET_CREDIT_POLICY, planetAllowanceLabel } from "@/lib/tiers";

export const metadata = { title: "Pricing", description: "7-day free trial (45,000 planets + 15,000 credits, same as Universe), then Starter $5 (1,000 planets/mo + 500 credits), Creator $10 (5,000 + 1,500), Pro $20 (15,000 + 4,000), Studio $50 (30,000 + 10,000), Universe $70 (45,000 + 15,000, all features) or Multiverse $100/month (ALL planets unlimited + 30,000 credits, lowest costs, highest caps). Ten credit packs add credits only, never planets. Cancel anytime.", alternates: { canonical: "/pricing" } };

export default function PricingPage() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <p className="hud-chip mx-auto flex w-fit">Galaxy plans</p>
        <h1 className="page-title mt-3 text-center">Simple pricing</h1>
        <p className="mx-auto mt-2 max-w-xl text-center text-slate-400">
          Start with 7 days of EVERYTHING (same as Universe $70) — free, no card required. Then pick the
          plan that fits how you create: <b className="text-slate-200">more money, more you get</b> —
          designs, features and skills split by tier. Universe ($70/mo) gets
          <b className="text-slate-200"> all features</b>; Multiverse ($100/mo) gets all features plus
          <b className="text-slate-200"> 30,000 credits, the lowest credit costs and the highest caps</b>.
          Every plan also includes a monthly <b className="text-slate-200">planet allowance</b> —
          new planets you can step into and explore: Starter 1,000/mo, Creator 5,000, Pro 15,000,
          Studio 30,000, Universe 45,000, and Multiverse <b className="text-slate-200">ALL planets,
          unlimited</b> (trial = Universe: 45,000 planets + 15,000 credits). Revisits and favorites
          never count again. Everything inside Magic of AI costs credits (browsing free; launcher handoff 1 credit —
          external tools stay free at their official sites). Everything runs in the cloud network —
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
            <p className="mt-0.5 text-sm font-semibold text-cyan-300">
              🪐 {planetAllowanceLabel(TRIAL)} to explore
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
            <p className="mt-0.5 text-sm font-semibold text-cyan-300">
              🪐 {planetAllowanceLabel(TIERS.starter)} to explore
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
              <p className="mt-0.5 text-sm font-semibold text-cyan-300">
                🪐 {planetAllowanceLabel(TIERS.creator)} to explore
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-300">
                {TIERS.creator.features.map((f) => (
                  <li key={f} className="flex gap-2"><span className="text-fuchsia-300">✦</span> {f}</li>
                ))}
              </ul>
              <Link href="/register?plan=creator" className="btn-primary mt-6 w-full">Choose Creator</Link>
            </Card>
          </div>

          {(["pro", "studio", "universe", "multiverse"] as const).map((id) => (
            <Card key={id} title={TIERS[id].name} sub={`${TIERS[id].blurb} · cancel anytime`} className={id === "multiverse" ? "epic-card !border-cyan-300/60 shadow-glow" : id === "universe" ? "epic-card !border-amber-400/50 shadow-glow" : "epic-card"}>
              <p className="text-4xl font-bold text-white">
                ${TIERS[id].price}
                <span className="text-base font-normal text-slate-400">/mo</span>
              </p>
              <p className="mt-1 text-sm font-semibold text-fuchsia-300">
                {TIERS[id].monthlyCredits?.toLocaleString()} free credits / month
              </p>
              <p className="mt-0.5 text-sm font-semibold text-cyan-300">
                🪐 {planetAllowanceLabel(TIERS[id])} to explore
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

        <div className="galaxy-panel mx-auto mt-10 max-w-6xl overflow-x-auto p-5">
          <h2 className="text-center text-xl font-bold text-white">The tier ladder — more money, more you get</h2>
          <p className="mt-1 text-center text-sm text-slate-400">
            Each plan keeps everything below it and adds its own designs, features and skills.
            Universe ($70/mo) gets all features + 45,000 planets/mo; Multiverse ($100/mo) gets all
            features + ALL planets unlimited, most credits, lowest per-action costs and highest caps
            (Agent/Companion Forge 1,000 each). Planets = new worlds you step into each month;
            revisits and favorites never count again.
          </p>
          <table className="mt-4 w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-slate-300">
                <th className="py-2 pr-3">Plan</th>
                <th className="py-2 pr-3">Designs</th>
                <th className="py-2 pr-3">Features</th>
                <th className="py-2 pr-3">Skills</th>
                <th className="py-2 pr-3">Planets/mo</th>
                <th className="py-2 pr-3">Credits/mo</th>
                <th className="py-2">You pay</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-fuchsia-400/30 bg-fuchsia-500/5 text-slate-300">
                <td className="py-2 pr-3 font-semibold text-white">Free trial<br /><span className="font-normal text-slate-400">$0 · 7 days (= Universe)</span></td>
                <td className="py-2 pr-3">{TRIAL.ladder.designs}</td>
                <td className="py-2 pr-3">{TRIAL.ladder.features}</td>
                <td className="py-2 pr-3">{TRIAL.ladder.skills}</td>
                <td className="py-2 pr-3 font-semibold text-cyan-200">{planetAllowanceLabel(TRIAL)}</td>
                <td className="py-2 pr-3 font-semibold">{TRIAL.monthlyCredits?.toLocaleString()}</td>
                <td className="py-2 font-semibold">{TRIAL.creditCostPct}% of base</td>
              </tr>
              {(["starter", "creator", "pro", "studio", "universe", "multiverse"] as const).map((id) => (
                <tr key={id} className={id === "multiverse" ? "border-b border-cyan-300/40 bg-cyan-400/5 text-cyan-50" : id === "universe" ? "border-b border-amber-400/30 bg-amber-400/5 text-amber-100" : "border-b border-white/5 text-slate-300"}>
                  <td className="py-2 pr-3 font-semibold text-white">{TIERS[id].name}<br /><span className="font-normal text-slate-400">{TIERS[id].priceLabel}</span></td>
                  <td className="py-2 pr-3">{TIERS[id].ladder.designs}</td>
                  <td className="py-2 pr-3">{TIERS[id].ladder.features}</td>
                  <td className="py-2 pr-3">{TIERS[id].ladder.skills}</td>
                  <td className="py-2 pr-3 font-semibold text-cyan-200">{planetAllowanceLabel(TIERS[id])}</td>
                  <td className="py-2 pr-3 font-semibold">{TIERS[id].monthlyCredits?.toLocaleString()}</td>
                  <td className="py-2 font-semibold">{TIERS[id].creditCostPct}% of base</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="galaxy-panel mx-auto mt-8 max-w-3xl p-5 text-center">
          <h2 className="text-xl font-bold text-white">What credits are worth</h2>
          <p className="mt-2 text-sm text-slate-400">
            Everything inside Magic of AI costs credits: browsing/searching cards is free;
            open-inside/launch/download handoff 1, Wonder Tool run 1, workflow plan 2,
            chat/text 1, voice 2, image 5, music 10, video 25, TV/movie 50 (base costs).
            The launcher credit pays for the Magic of AI launcher/inside experience — the
            external tool itself is free at its official site and you may go there directly.
            Higher plans pay fewer credits per action — Starter 100% of base, Creator 90%, Pro 75%,
            Studio 50%, Universe (and trial) 25%, Multiverse only 15% — always minimum 1 credit,
            charged only on success. {PLANET_CREDIT_POLICY.rollover}
            The owner gets unlimited planets and unlimited credits, free forever (everything costs 0).
          </p>
          <p className="mt-3 rounded-xl border border-cyan-400/25 bg-cyan-500/5 p-3 text-sm text-slate-200">
            ✅ <b className="text-white">No waiting on approval for credit actions.</b>{" "}
            {PLANET_CREDIT_POLICY.approval}
          </p>
          <p className="mt-3 text-sm text-slate-400">{PLANET_CREDIT_POLICY.revisits}</p>
          <p className="mt-3 text-sm text-slate-300">
            <b className="text-white">Make an app/website here and sell it?</b> You keep 90% —
            Magic of AI receives 10% commission on revenue from apps/websites published/
            monetized through Magic of AI (Stripe fees/tax shown separately; owner exempt).
            External revenue must be reported and the 10% paid in-app.{" "}
            <Link href="/legal/creator-commission" className="underline">Creator Commission Terms</Link>
          </p>
        </div>

        <div className="galaxy-panel mx-auto mt-8 max-w-3xl p-5 text-center">
          <h2 className="text-xl font-bold text-white">Credit packs — more credits, same planets</h2>
          <p className="mt-2 text-sm text-slate-400">
            Ten packs, bigger packs better value.{" "}
            <b className="text-slate-200">Packs ≠ planets:</b> {PLANET_CREDIT_POLICY.packs}
          </p>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
            {CREDIT_PACKS.map((pack) => (
              <li key={pack.price} className="rounded-xl border border-white/10 bg-black/30 px-2 py-3">
                <span className="block font-bold text-white">{pack.credits.toLocaleString("en-US")} credits</span>
                <span className="text-fuchsia-300">${pack.price}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            Credits roll over with no expiry. Locked after your trial? Subscribe first — a locked
            account can't buy or spend credits until a plan is active.
          </p>
        </div>

        <div className="galaxy-panel mx-auto mt-8 max-w-3xl p-5 text-center">
          <p className="text-sm font-semibold text-white">👑 Platform owner — free forever</p>
          <p className="mt-1 text-sm text-slate-400">
            The designated owner account (James) gets unlimited planets and everything unlocked free
            forever — every action costs 0 credits — with no payment method required. Owner access is provisioned
            through a trusted process — an email address alone never grants owner rights.
          </p>
        </div>

        <p className="mt-8 text-center text-xs text-slate-500">
          Prices in USD, excluding tax — sales tax/VAT is calculated at checkout based on your location and shown before you pay. Marketplace purchases are separate one-time payments.{" "}
          <b className="text-slate-300">No-refunds policy: all sales are final</b> — subscriptions,
          marketplace purchases, credits/packs, themes, and anything else paid in the app are
          not refunded. Cancel anytime to stop future billing; you keep access until the period
          ends. Pay for subscriptions with any card or Cash App Pay (Apple Pay, Google Pay and Link where available) — Stripe shows the methods you're eligible for at checkout. Buy-now-pay-later options such as Klarna, Affirm or Afterpay, when Stripe shows them, are for eligible one-time purchases (like credit packs), not subscriptions (any card: Visa, Mastercard, Amex, Discover and more), all inside the app and website through secure Stripe checkout. No charge is made during your
          7-day free trial with 45,000 planets to explore + 15,000 free credits (same as Universe $70);
          when the trial ends the account locks until you subscribe, and a locked account can't buy
          or spend credits. See the <Link href="/legal/refunds" className="underline">No-Refunds Policy</Link>.
        </p>
      </main>
      <PublicFooter />
    </>
  );
}
