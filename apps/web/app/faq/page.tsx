import { PublicHeader, PublicFooter } from "@/components/Public";
import { PLANET_CREDIT_POLICY } from "@/lib/tiers";

export const metadata = { title: "FAQ", description: "Magic of AI Multiverse trial, plans ($5/$10/$20/$50/$70/$100), planet allowances (1,000–45,000/mo, Multiverse ALL planets unlimited), credits, packs, rollover and approval answers, 24 studios, 154 AI makers, companions and talk-to-talk with your own AI assistant avatar + companion.", alternates: { canonical: "/faq" } };

const FAQS = [
  { q: "What is Magic of AI Multiverse?", a: "One galaxy-themed platform with 24 creator studios, 154 AI makers, 250,153 app/tool planets in one app (200,614 run/open inside — 428 ours plus 186 embedded-verified free apps plus 200,000 original generated AI app worlds — and 49,539 verified external free tools that are launch-only: you can launch them from Magic of AI Multiverse for a 1-credit launcher handoff — the external tool itself is free at its official site and you may go there directly), AI internet search, companions, TV & movie makers, crypto agents (paper trading only), a social feed, a digital marketplace, and your own AI assistant avatar + companion you can talk to by text or talk-to-talk voice — all under one login." },
  { q: "How does the trial work?", a: "You get 7 days of EVERYTHING (same as Universe $70) — 45,000 planets to explore + 15,000 credits — with no credit card required. After the trial the account locks until you subscribe (a locked account can't buy or spend credits); pick Starter ($5/month), Creator ($10/month), Pro ($20/month), Studio ($50/month), Universe ($70/month — all features) or Multiverse ($100/month — all features + ALL planets unlimited). Cancel anytime." },
  { q: "How many planets can I explore each month?", a: "Your plan sets a monthly planet allowance for stepping into new planet worlds: Starter ($5) 1,000 planets/mo + 500 credits, Creator ($10) 5,000 + 1,500, Pro ($20) 15,000 + 4,000, Studio ($50) 30,000 + 10,000, Universe ($70) 45,000 + 15,000, and Multiverse ($100) ALL planets — unlimited exploring + 30,000 credits. The 7-day trial equals Universe: 45,000 planets + 15,000 credits. The directory shows a live meter of planets explored, what's left, your credit balance and when the allowance resets." },
  { q: "What counts against my planet allowance — and what happens when it runs out?", a: PLANET_CREDIT_POLICY.revisits },
  { q: "Do credit packs give me more planets?", a: "No. " + PLANET_CREDIT_POLICY.packs + " There are ten packs from 500 credits/$3 to 200,000/$300." },
  { q: "Do credits roll over or expire?", a: PLANET_CREDIT_POLICY.rollover },
  { q: "Do I need owner approval to use tools inside a planet?", a: PLANET_CREDIT_POLICY.approval },
  { q: "Which plan gets all the planets?", a: "Multiverse ($100/month) is the top purchasable plan and gets ALL planets — unlimited exploration of every current and future planet, plus 30,000 credits a month and the lowest per-action credit costs." },
  { q: "What can my AI assistant avatar do?", a: "Your own AI assistant avatar + companion remembers your projects across sessions, chats by text or voice, drafts stories and scripts, routes work to the right studio, and explains billing and marketplace items. Say “I summon Magic of AI”, “Magic of AI, I summon you” or “Magic of AI summon” to call your avatar assistant anywhere." },
  { q: "Can I sell my own assets on the Digital Marketplace?", a: "Not yet — the Digital Marketplace currently features curated published assets only. User seller accounts are not open yet." },
  { q: "What can I make in the studios?", a: "All 24 studios are live: TV Show and Movie Makers, Starframe Cinema storyboards and scripts, Story, Image, Music, Voice, Audiobook, Comic, Cartoon & Anime, CGI & 3D, Game Maker, Learning, App Builder, Wallpaper and Phone studios — plus 154 AI makers, 3D and 2D companions with talk-to-talk, and crypto agents with paper trading only (no real money)." },
  { q: "Is voice cloning safe?", a: "Voice cloning is consent-gated and fully audit-trailed: you verify ownership before cloning any voice, and every clone is logged." },
  { q: "Do tools and launches cost credits?", a: "Yes — everything you run, open, launch or download through Magic of AI Multiverse costs credits, charged only on real success/handoff. Open-inside, external Launch and official Download handoffs are 1 credit for the Magic of AI Multiverse launcher/inside experience. The external tool itself is free at its official site, the credit does not buy that tool or its premium features, and you may go directly. Browsing cards/pricing, sign-in, account/balance, checkout, support and legal pages do not cost credits. Per-action costs are tier-discounted — Starter pays 100% of base, Creator 90%, Pro 75%, Studio 50%, Universe/trial 25%, Multiverse 15% — always minimum 1 credit and charged only on success. There are ten credit packs from 500/$3 to 200,000/$300; packs add credits only and never raise your planet allowance." },
  { q: "If I make and sell an app/website here, what is the split?", a: "You keep 90% and Magic of AI Multiverse receives 10% commission on revenue from apps/websites you publish/monetize through Magic of AI Multiverse — sales, subscriptions, in-app purchases and paid access. Stripe fees and tax are shown separately, never hidden inside the 10%. Sales through Magic of AI Multiverse checkout have commission recorded/split at transaction time; revenue you collect outside Magic of AI Multiverse cannot be auto-taken, so you report it in the creator dashboard and pay the 10% due through commission checkout. Terms are accepted before monetizing and are not retroactive." },
  { q: "How do I sign in?", a: "With your Magic of AI Multiverse email and password — create an account on the register page, then sign in. New accounts get a 7-day free trial with EVERYTHING (same as Universe $70), no card required." },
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
