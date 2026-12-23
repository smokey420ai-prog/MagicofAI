import { PublicHeader, PublicFooter } from "@/components/Public";

export const metadata = {
  title: "Creator Commission Terms — 90% creator / 10% Magic of AI Multiverse",
  description:
    "Apps and websites made through Magic of AI Multiverse: creator keeps 90%, Magic of AI Multiverse receives 10% commission on revenue. Fees and tax shown separately.",
  alternates: { canonical: "/legal/creator-commission" },
};

export default function CreatorCommissionTermsPage() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="page-title">Creator Commission Terms</h1>
        <p className="page-sub">Version 2026-12-23 · Plain language, not legal advice</p>
        <div className="glass mt-8 space-y-6 p-6 text-sm leading-relaxed text-slate-300 sm:p-8">
          <section>
            <h2 className="font-semibold text-white">The split: you keep 90%, Magic of AI Multiverse gets 10%</h2>
            <p className="mt-2">
              If you publish or monetize an app or website made through Magic of AI Multiverse,
              Magic of AI Multiverse (James) receives <b className="text-white">10% commission</b> on
              revenue that app/website generates — sales, subscriptions, in-app
              purchases and paid access. You keep <b className="text-white">90%</b> before
              Stripe processing fees and taxes. Fees and tax are shown separately in
              your ledger and are never hidden inside the 10%.
            </p>
            <p className="mt-2">
              Example: a $100 sale through Magic of AI Multiverse checkout = $10 commission to
              Magic of AI Multiverse and a $90 creator share, minus the Stripe fee shown in your
              ledger. Tax collected at checkout is shown separately.
            </p>
          </section>
          <section>
            <h2 className="font-semibold text-white">How commission is collected</h2>
            <p className="mt-2">
              <b className="text-white">Through Magic of AI Multiverse checkout:</b> the 10% is
              recorded/split at transaction time. When Stripe Connect is configured
              and you have a connected account, Stripe splits a 10% application fee to
              Magic of AI Multiverse and sends your net to your connected account. Until Connect
              is set up, checkout gross settles to the Magic of AI Multiverse Stripe account, the
              10% is retained/recorded, and your 90% net is recorded as payable in
              your dashboard — payout status stays honest, no transfer is faked.
            </p>
            <p className="mt-2">
              <b className="text-white">Outside Magic of AI Multiverse payments</b> (your own
              Stripe, PayPal, ads, etc.): that money cannot be auto-taken. You must
              report the revenue period and amount in your creator dashboard, and pay
              the 10% due through Magic of AI Multiverse commission checkout. Not reporting or
              not paying can suspend your publish/monetize privileges.
            </p>
          </section>
          <section>
            <h2 className="font-semibold text-white">Acceptance, existing work, owner</h2>
            <p className="mt-2">
              You accept these terms explicitly before publishing/monetizing. They are
              not retroactive and are never silently imposed on already-published
              work; existing creations are asked to accept at the next
              publish/monetize action. The owner&apos;s own apps/websites are exempt
              (100% owner). Magic of AI Multiverse&apos;s own subscriptions and credit packs are
              platform revenue, not commission items.
            </p>
          </section>
          <section>
            <h2 className="font-semibold text-white">Refunds, tax and your responsibilities</h2>
            <p className="mt-2">
              Magic of AI Multiverse sales are final under the{" "}
              <a className="underline" href="/legal/refunds">No-Refunds Policy</a>.
              Where Stripe Managed Payments applies, Stripe calculates, collects and
              remits sales tax/VAT on platform checkout. You remain responsible for
              your content, your external revenue records and your own taxes beyond
              platform collection. Publishing/monetizing costs credits for non-owner
              accounts (owner free), separate from commission.
            </p>
            <p className="mt-2">
              Manage your creations, ledger, external-revenue reports and payout
              status in the <a className="underline" href="/creator-commission">creator
              commission dashboard</a>. A lawyer review of these terms is recommended
              before scale.
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
