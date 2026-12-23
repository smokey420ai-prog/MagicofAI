import { PublicHeader, PublicFooter } from "@/components/Public";

export const metadata = { title: "FAQ", description: "Magic of AI trial, plans ($5/$10/$20/$50/$70/$100), 24 studios, 154 AI makers, companions, TV & movie makers, crypto agents, talk-to-talk Gody and voice-cloning answers.", alternates: { canonical: "/faq" } };

const FAQS = [
  { q: "What is Magic of AI?", a: "One galaxy-themed platform with 24 creator studios, 154 AI makers, 23,068 free AI tools in one app (595 run inside — 409 ours plus 186 embedded-verified free apps — and 22,473 verified external free tools you can launch from Magic of AI for a 1-credit launcher handoff — the external tool itself is free at its official site and you may go there directly), AI internet search, companions, TV & movie makers, crypto agents (paper trading only), a social feed, a digital marketplace, and Gody, the realistic wizard assistant you can talk to by text or talk-to-talk voice — all under one login." },
  { q: "How does the trial work?", a: "You get 7 days of EVERYTHING (same as Universe $70) with no credit card required. After the trial, pick Starter ($5/month), Creator ($10/month), Pro ($20/month), Studio ($50/month) Universe ($70/month — all features, 15,000 credits/month) or Multiverse ($100/month — all features + 30,000 credits/month, lowest per-action costs, highest caps). Cancel anytime." },
  { q: "What can Gody do?", a: "Gody remembers your projects across sessions, chats by text or voice, drafts stories and scripts, routes work to the right studio, and explains billing and marketplace items." },
  { q: "Can I sell my own assets on the Digital Marketplace?", a: "Not yet — the Digital Marketplace currently features curated published assets only. User seller accounts are not open yet." },
  { q: "What can I make in the studios?", a: "All 24 studios are live: TV Show and Movie Makers, Starframe Cinema storyboards and scripts, Story, Image, Music, Voice, Audiobook, Comic, Cartoon & Anime, CGI & 3D, Game Maker, Learning, App Builder, Wallpaper and Phone studios — plus 154 AI makers, 3D and 2D companions with talk-to-talk, and crypto agents with paper trading only (no real money)." },
  { q: "Is voice cloning safe?", a: "Voice cloning is consent-gated and fully audit-trailed: you verify ownership before cloning any voice, and every clone is logged." },
  { q: "Do tools and launches cost credits?", a: "Yes — everything you run, open, launch or download through Magic of AI costs credits, charged only on real success/handoff; the owner is always free. Open-inside, external Launch and official Download handoffs are 1 credit for the Magic of AI launcher/inside experience. The external tool itself is free at its official site, the credit does not buy that tool or its premium features, and you may go directly. Browsing cards/pricing, sign-in, account/balance, checkout, support and legal pages do not cost credits. There are ten credit packs from 500/$3 to 200,000/$300." },
  { q: "If I make and sell an app/website here, what is the split?", a: "You keep 90% and Magic of AI receives 10% commission on revenue from apps/websites you publish/monetize through Magic of AI — sales, subscriptions, in-app purchases and paid access. Stripe fees and tax are shown separately, never hidden inside the 10%. Sales through Magic of AI checkout have commission recorded/split at transaction time; revenue you collect outside Magic of AI cannot be auto-taken, so you report it in the creator dashboard and pay the 10% due through commission checkout. Terms are accepted before monetizing and are not retroactive. The owner is exempt." },
  { q: "How do I sign in?", a: "With your Magic of AI email and password — create an account on the register page, then sign in. New accounts get a 7-day free trial with EVERYTHING (same as Universe $70), no card required." },
];

export default function FaqPage() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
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
