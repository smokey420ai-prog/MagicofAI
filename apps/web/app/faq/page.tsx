import { PublicHeader, PublicFooter } from "@/components/Public";

export const metadata = { title: "FAQ", description: "Magic of AI trial, plans ($5/$10/$20/$50/$70), 24 studios, 154 AI makers, companions, TV & movie makers, crypto agents, talk-to-talk Gody and voice-cloning answers.", alternates: { canonical: "/faq" } };

const FAQS = [
  { q: "What is Magic of AI?", a: "One galaxy-themed platform with 24 creator studios, 154 AI makers, 23,060 free AI tools (22,659 verified external free tools you can launch free with no credits, plus 401 in-app cataloged tools), AI internet search, companions, TV & movie makers, crypto agents (paper trading only), a social feed, a digital marketplace, and Gody, the realistic wizard assistant you can talk to by text or talk-to-talk voice — all under one login." },
  { q: "How does the trial work?", a: "You get 7 days of EVERYTHING (same as Universe $70) with no credit card required. After the trial, pick Starter ($5/month), Creator ($10/month), Pro ($20/month), Studio ($50/month) or Universe ($70/month — everything in the app & website, highest caps, 15,000 credits/month). Cancel anytime." },
  { q: "What can Gody do?", a: "Gody remembers your projects across sessions, chats by text or voice, drafts stories and scripts, routes work to the right studio, and explains billing and marketplace items." },
  { q: "Can I sell my own assets on the Digital Marketplace?", a: "Not yet — the Digital Marketplace currently features curated published assets only. User seller accounts are not open yet." },
  { q: "What can I make in the studios?", a: "All 24 studios are live: TV Show and Movie Makers, Video Studio storyboards and scripts, Story, Image, Music, Voice, Audiobook, Comic, Cartoon & Anime, CGI & 3D, Game Maker, Learning, App Builder, Wallpaper and Phone studios — plus 154 AI makers, 3D and 2D companions with talk-to-talk, and crypto agents with paper trading only (no real money)." },
  { q: "Is voice cloning safe?", a: "Voice cloning is consent-gated and fully audit-trailed: you verify ownership before cloning any voice, and every clone is logged." },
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
