import { PublicHeader, PublicFooter } from "@/components/Public";

export const metadata = { title: "FAQ", description: "Magic of AI trial, plans ($5/$10/$20/$50), Gody, marketplace and voice-cloning answers.", alternates: { canonical: "/faq" } };

const FAQS = [
  { q: "What is Magic of AI?", a: "One platform that combines a social feed, Gody, the realistic wizard assistant, six creator studios, a marketplace, and an owner control center — all under one login and one codebase." },
  { q: "How does the trial work?", a: "You get 7 days of full Creator access with no credit card required. After the trial, pick Starter ($5/month), Creator ($10/month), Pro ($20/month) or Studio ($50/month — everything included, highest caps). Cancel anytime." },
  { q: "What can Gody do?", a: "Gody remembers your projects across sessions, chats by text or voice, drafts stories and scripts, routes work to the right studio, and explains billing and marketplace items." },
  { q: "Can I sell my own assets on the Marketplace?", a: "Not yet — the Marketplace currently features owner-published assets only. User seller accounts are deferred to a later phase per the launch plan." },
  { q: "When is the Video Studio coming?", a: "Full video generation enters production in Phase 3. Today you can generate storyboards and animatics in the Image Studio and script scenes in the Text Studio." },
  { q: "Is voice cloning safe?", a: "Voice cloning is consent-gated and fully audit-trailed: you verify ownership before cloning any voice, and every clone is logged." },
  { q: "How do I sign in?", a: "With your Magic of AI email and password — create an account on the register page, then sign in. New accounts get a 7-day free trial with full Creator access, no card required." },
];

export default function FaqPage() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="page-title text-center">Frequently asked questions</h1>
        <div className="mt-10 space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="faq glass px-5 py-4">
              <summary className="flex items-center justify-between gap-4 font-medium text-white">
                {f.q}
                <span className="text-fuchsia-300">＋</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">{f.a}</p>
            </details>
          ))}
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
