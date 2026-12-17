import { PublicHeader, PublicFooter } from "@/components/Public";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="page-title">Terms of Service</h1>
        <p className="page-sub">Last updated: September 2026</p>
        <div className="glass mt-8 space-y-6 p-6 text-sm leading-relaxed text-slate-300 sm:p-8">
          <section>
            <h2 className="font-semibold text-white">1. The service</h2>
            <p className="mt-2">Magic of AI provides AI-assisted creation tools, a social feed, an avatar assistant, and a marketplace. Launch features are per the public roadmap; deferred items (Video Studio, user seller accounts, TV app) are clearly flagged in-app.</p>
          </section>
          <section>
            <h2 className="font-semibold text-white">2. Your content</h2>
            <p className="mt-2">You own what you create. Creator plan includes a commercial license on everything you generate. Don&apos;t upload content you don&apos;t have rights to, and don&apos;t clone voices without verified consent.</p>
          </section>
          <section>
            <h2 className="font-semibold text-white">3. Billing</h2>
            <p className="mt-2">A 7-day free trial converts to the plan you pick — Starter at $5/month or Creator at $10/month — unless cancelled. Marketplace purchases are one-time and non-refundable once delivered, except where required by law.</p>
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
