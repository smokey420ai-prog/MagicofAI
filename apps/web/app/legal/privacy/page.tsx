import { PublicHeader, PublicFooter } from "@/components/Public";

export const metadata = { title: "Privacy Policy", alternates: { canonical: "/legal/privacy" } };

export default function PrivacyPage() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="page-title">Privacy Policy</h1>
        <p className="page-sub">Last updated: September 2026</p>
        <div className="glass mt-8 space-y-6 p-6 text-sm leading-relaxed text-slate-300 sm:p-8">
          <section>
            <h2 className="font-semibold text-white">1. What we collect</h2>
            <p className="mt-2">Account details you give us (name, email; your password is stored only as a secure hash), content you create in the studios, messages, marketplace orders, and billing metadata handled by Stripe, our payment processor.</p>
          </section>
          <section>
            <h2 className="font-semibold text-white">2. How we use it</h2>
            <p className="mt-2">To operate your account, generate content you request, remember your projects via your avatar assistant&apos;s memory layer, prevent abuse, and improve the platform. We do not sell your personal data.</p>
          </section>
          <section>
            <h2 className="font-semibold text-white">3. Voice & likeness</h2>
            <p className="mt-2">Voice cloning is consent-gated: we verify ownership before cloning and keep a full audit trail. You may delete your voice models and generated assets at any time from Settings.</p>
          </section>
          <section>
            <h2 className="font-semibold text-white">4. Your rights</h2>
            <p className="mt-2">Request access, correction, export, or deletion of your data from the Support page — deletion requests are reviewed by the owner and nothing is auto-deleted.</p>
          </section>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
