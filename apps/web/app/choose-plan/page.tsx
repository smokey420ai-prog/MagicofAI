import Link from "next/link";
import Card from "@/components/Card";
import { TIERS, TRIAL } from "@/lib/tiers";
export const metadata = { title: "Choose your plan" };
export default function ChoosePlanPage() {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h1 className="page-title text-center">Choose trial or subscription</h1>
      <p className="mx-auto mt-2 max-w-xl text-center text-slate-400">
        Your 7-day free trial gets <b className="text-slate-200">everything — same as Universe ($70)</b> with
        15,000 credits. After the trial your account locks until a subscription is paid, then unlocks immediately.
      </p>
      <div className="mx-auto mt-10 grid max-w-6xl gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <Card title="7-day free trial" sub="Everything included" className="epic-card">
          <p className="text-4xl font-bold text-white">$0</p>
          <p className="mt-1 text-sm font-semibold text-fuchsia-300">{TRIAL.monthlyCredits?.toLocaleString()} credits · everything</p>
          <Link href="/home" className="btn-primary mt-6 w-full">Start free trial</Link>
        </Card>
        {(["starter","creator","pro","studio","universe","multiverse"] as const).map((id) => (
          <Card key={id} title={TIERS[id].name} sub={TIERS[id].blurb} className="epic-card">
            <p className="text-4xl font-bold text-white">${TIERS[id].price}<span className="text-base font-normal text-slate-400">/mo</span></p>
            <p className="mt-1 text-sm font-semibold text-fuchsia-300">{TIERS[id].monthlyCredits?.toLocaleString()} credits / month</p>
            <Link href={`/subscription?plan=${id}`} className="btn-ghost mt-6 w-full">Choose {TIERS[id].name}</Link>
          </Card>
        ))}
      </div>
    </main>
  );
}
