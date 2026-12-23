import { PublicHeader, PublicFooter } from "@/components/Public";

export const metadata = { title: "No-Refunds Policy", alternates: { canonical: "/legal/refunds" } };

export default function RefundsPage() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="page-title">No-Refunds Policy</h1>
        <p className="page-sub">Last updated: December 23, 2026</p>
        <div className="glass mt-8 space-y-6 p-6 text-sm leading-relaxed text-slate-300 sm:p-8">
          <section>
            <h2 className="font-semibold text-white">All sales are final</h2>
            <p className="mt-2">
              Magic of AI Multiverse has a no-refunds policy for everything paid in the app and on the
              website: subscriptions on every plan (Starter $5/mo, Creator $10/mo, Pro $20/mo,
              Studio $50/mo, Universe $70/mo, Multiverse $100/mo), marketplace purchases, all ten credit packs, themes, and any other
              one-time or recurring payment. There is no refund-request flow, and payments are
              not refunded for unused time, unused credits, or a change of mind. Credits spent on a completed generation or action are final and are never credited back; a generation that fails is not charged in the first place.
            </p>
          </section>
          <section>
            <h2 className="font-semibold text-white">Taxes</h2>
            <p className="mt-2">
              Prices shown exclude tax. Sales tax/VAT is calculated at checkout based on your
              location, added to the total, and shown before you pay; it appears on your
              invoice/receipt. Tax amounts are part of the final sale and are covered by this
              no-refunds policy, except where applicable law requires otherwise.
            </p>
          </section>
          <section>
            <h2 className="font-semibold text-white">Try before you pay</h2>
            <p className="mt-2">
              Every new account starts with a 7-day free trial with EVERYTHING (same as Universe $70) and no
              card required, so you can evaluate Magic of AI Multiverse before any charge. No charge is
              made during the free trial.
            </p>
          </section>
          <section>
            <h2 className="font-semibold text-white">Cancelling a subscription</h2>
            <p className="mt-2">
              You can cancel a subscription at any time to stop future billing. Cancellation
              takes effect at the end of the current billing period, and you keep access until
              that period ends. Cancelling does not refund the current or any past period.
            </p>
          </section>
          <section>
            <h2 className="font-semibold text-white">Subscription lapse, lockout and credits</h2>
            <p className="mt-2">
              Paid access runs through the end of your paid period. If your
              month ends and your subscription has not renewed successfully
              (cancelled, unpaid, or past due beyond a 3-day grace period),
              your account automatically locks until you renew: you cannot
              explore planets or take credit actions, but you can still sign
              in to renew, manage your payment method, view pricing and legal
              pages, export or delete your data, and contact support. Your
              creations, home galaxy, explored planets and credit balance are
              preserved frozen during a lapse — nothing is deleted — and
              unlock immediately when a renewal payment succeeds. The 7-day
              trial locks the same way when it ends. If you run out of
              credits mid-month, credit actions pause until you buy a credit
              pack (active subscribers) or your next monthly credit grant at
              renewal; previews, pricing, account, checkout and support stay
              free. Monthly credits refresh at renewal; purchased pack
              credits remain on your balance while subscribed and freeze
              during a lapse until renewal. Unused credits and planet
              allowance have no cash value and are not refunded on lapse or
              cancellation. This covers everything paid in the app and on the
              website: subscriptions, credit packs, ships, cosmetics,
              marketplace/creator purchases, and planet, quest, agent and
              customization actions.
            </p>
          </section>
          <section>
            <h2 className="font-semibold text-white">Billing errors</h2>
            <p className="mt-2">
              If you believe you were charged in error (for example a duplicate charge or a
              charge you did not authorize), contact support so it can be reviewed. Nothing in
              this policy limits any rights you may have under applicable law or your payment
              provider&apos;s rules. Banks and payment providers may still
              force chargebacks, and fraud, unauthorized or duplicate
              erroneous charges are handled as required by law and Stripe&apos;s
              rules; creator earnings ledgers reverse on a forced chargeback.
            </p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
