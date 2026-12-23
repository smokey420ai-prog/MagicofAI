import { PublicHeader, PublicFooter } from "@/components/Public";

export const metadata = { title: "Terms of Service", alternates: { canonical: "/legal/terms" } };

export default function TermsPage() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="page-title">Terms of Service</h1>
        <p className="page-sub">Last updated: December 23, 2026</p>
        <div className="glass mt-8 space-y-6 p-6 text-sm leading-relaxed text-slate-300 sm:p-8">
          <section>
            <h2 className="font-semibold text-white">1. The service</h2>
            <p className="mt-2">Magic of AI Multiverse provides AI-assisted creation tools, a social feed, an avatar assistant, and a marketplace. Launch features are per the public roadmap; deferred items (Starframe Cinema, user seller accounts, TV app) are clearly flagged in-app.</p>
          </section>
          <section>
            <h2 className="font-semibold text-white">2. Your content</h2>
            <p className="mt-2">You own what you create. Creator, Pro, Studio, Universe and Multiverse plans include a commercial license on everything you generate. Don&apos;t upload content you don&apos;t have rights to, and don&apos;t clone voices without verified consent.</p>
          </section>
          <section>
            <h2 className="font-semibold text-white">3. Billing</h2>
            <p className="mt-2">Every new account starts with a 7-day free trial with EVERYTHING (same as Universe $70) and no card required. Paid plans are Starter $5/month, Creator $10/month, Pro $20/month, Studio $50/month, Universe $70/month (all features), and Multiverse $100/month (all features + most credits, lowest per-action costs and highest caps), plus tax: prices exclude tax, and sales tax/VAT is calculated at checkout based on your location and shown before you pay, on every purchase in the app and on the website. <b className="text-white">No-refunds policy: all sales are final</b> — subscriptions, marketplace purchases, credits/packs, themes, and anything else paid in the app or on the website are not refunded, and there is no refund-request flow. You may cancel a subscription at any time to stop future billing; access continues until the end of the current period. See the <a className="underline" href="/legal/refunds">No-Refunds Policy</a>. Nothing in these terms limits rights you may have under applicable law or your payment provider&apos;s rules.</p>
            <p className="mt-2">Everything you run, open, launch or download through Magic of AI Multiverse costs credits, charged only on real success or handoff; the owner account is always free. Directory open-inside, external Launch and official Download handoffs cost 1 credit for the Magic of AI Multiverse launcher/inside experience. Third-party tools remain free at their official sites where stated, credits do not buy a third-party tool, its premium features or a download, and you may go to the official site directly. Browsing public/pricing/legal pages, sign-in/register, viewing your account/balance, checkout itself, support/contact, and saving/exporting/deleting your own library do not cost credits. Ten credit packs are offered from 500 credits/$3 to 200,000 credits/$300. Apps/websites published/monetized through Magic of AI Multiverse are subject to the <a className="underline" href="/legal/creator-commission">Creator Commission Terms</a>: creator keeps 90%, Magic of AI Multiverse receives 10% commission on revenue (Stripe fees/tax separate; external revenue must be reported and the 10% paid in-app; owner exempt; not retroactive without acceptance).</p>
          </section>
          <section>
            <h2 className="font-semibold text-white">4. Acceptable use</h2>
            <p className="mt-2">No spam, harassment, impersonation, or attempts to bypass consent gates and safety systems. Violations may lead to suspension after review.</p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
