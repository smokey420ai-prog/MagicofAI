import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import Card from "@/components/Card";
import Logo from "@/components/Logo";
import ShaderBackground from "@/components/ShaderBackground";
import ShareButton from "@/components/ShareButton";
import InstallAppButton from "@/components/InstallAppButton";
import { TOTAL_FREE_TOOLS_LABEL } from "@/lib/toolCatalog";

export const metadata = {
  alternates: { canonical: "/" },
  description: "Magic of AI Multiverse — 24 studios, 154 AI makers, companions, TV & movie makers, crypto agents (paper trading) and talk-to-talk with your own AI assistant avatar + companion. 7-day free trial, plans $5/$10/$20/$50/$70/$100. All sales final — no refunds.",
};

const FEATURES = [
  { icon: "✨", title: "Your AI assistant avatar + companion", text: "Your own AI assistant avatar — customize its look, it remembers your projects and helps across every studio by text or voice. Say “I summon Magic of AI”, “Magic of AI, I summon you” or “Magic of AI summon” to call your avatar assistant anywhere." },
  { icon: "🎨", title: "24 studios + 154 AI Makers", text: "Logos, stickers, memes, wallpapers, poems, recipes, resumes and 140+ more makers — plus 24 creator studios for stories, images, music, voice, comics, games and more, from a single prompt." },
  { icon: "🧑‍🚀", title: "Companions + talk-to-talk", text: "Interactive 3D and 2D companions with memory, chat and voice — and speech-to-speech talk-to-talk with your avatar assistant everywhere." },
  { icon: "🎬", title: "TV Show & Movie Makers", text: "Seasons, episodes, acts and scenes with scripts, storyboards, voiceover and trailers." },
  { icon: "🪙", title: "Crypto agents (paper only)", text: "Investment & trading agent team on live CoinGecko prices with simulated $100,000 paper trading — no real money, ever." },
  { icon: "🛍️", title: "Digital Marketplace", text: "Characters, voices, avatar packs, backgrounds and templates with instant delivery." },
  { icon: "🌌", title: "Social feed", text: "Publish, like, comment and discover what the galaxy of creators is making right now." },
  { icon: "💳", title: "Six simple plans", text: "7-day free trial with 15,000 credits, then Starter $5, Creator $10, Pro $20, Studio $50, Universe $70 (all features) or Multiverse $100/month (all features + 30,000 credits, lowest costs, highest caps). Everything inside costs credits; owner free. All sales final, no refunds." },
  { icon: "🕸️", title: "AI Network", text: "Connected AIs, smart routing and agent collaboration — plus your own personal agents from 18 templates." },
  { icon: "🌐", title: "250,153 app/tool planets + AI internet search", text: "Search anything on the internet with cited sources, 200,614 run/open inside the one app (428 in-app + 186 embedded-verified + 200,000 original generated AI app worlds) and 49,539 verified external free tools launch from the one app for a 1-credit Magic of AI Multiverse launcher handoff (the tool itself is free at its official site; go directly if you prefer) — 80 skills, compare/alternatives/collections, honest labels, in-app equivalents." },
  { icon: "🎆", title: "New Year makers", text: "Goodbye 2026 and Welcome 2027 greeting cards and transition clips with downloads — in the makers, ready for the countdown." },
  { icon: "🐉", title: "20 backgrounds + 16 theme packs", text: "Dragon Sky, Wizard Orb, Eclipse Gold, Candy Cosmos and more galaxy backgrounds and matching theme packs — plus AI-generate your own background." },
  { icon: "🛡️", title: "Consent-gated AI", text: "Voice cloning and publishing run through consent checks and audit trails by design." },
];

const STATS = [
  { value: "154", label: "AI makers" },
  { value: TOTAL_FREE_TOOLS_LABEL, label: "Cataloged directory + in-app tools (subset of 250,153 app/tool planets)" },
  { value: "24", label: "creator studios" },
  { value: "7 days", label: "free trial" },
  { value: "$5", label: "starting price / month" },
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Magic of AI Multiverse",
  applicationCategory: "MultimediaApplication",
  operatingSystem: "Web, Android, iOS (PWA)",
  description: "24 studios, 154 AI makers, your own AI assistant avatar + companion, companions, music, TV & movie makers, crypto agents (paper trading) and a digital marketplace in one galaxy-themed platform.",
  offers: [
    { "@type": "Offer", name: "Starter", price: "5.00", priceCurrency: "USD" },
    { "@type": "Offer", name: "Creator", price: "10.00", priceCurrency: "USD" },
    { "@type": "Offer", name: "Pro", price: "20.00", priceCurrency: "USD" },
    { "@type": "Offer", name: "Studio", price: "50.00", priceCurrency: "USD" },
    { "@type": "Offer", name: "Universe (all features)", price: "70.00", priceCurrency: "USD" },
    { "@type": "Offer", name: "Multiverse (all features + most credits/lowest costs/highest caps)", price: "100.00", priceCurrency: "USD" },
  ],
};

export default function LandingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <PublicHeader />
      <main id="main-content" tabIndex={-1}>
        {/* Hero — Galaxy shader nebula (WebGPU) with a static nebula fallback. */}
        <section className="relative mx-auto max-w-7xl px-4 pb-20 pt-20 text-center sm:px-6 sm:pt-28">
          <ShaderBackground variant="hero" />
          <div className="relative">
          {/* Hero lockup — the orb-galaxy emblem + live wordmark,
              floating over the nebula. */}
          <div className="epic-wizard-halo epic-rise mb-8 flex justify-center">
            <Logo variant="lockup" size="lg" />
          </div>
          <p className="badge badge-violet epic-rise epic-rise-1 mb-6">✨ 24 studios · 154 AI makers · companions · TV &amp; movie makers · crypto agents · talk-to-talk</p>
          <h1 className="epic-hero-title epic-rise epic-rise-1 mx-auto max-w-4xl font-extrabold text-white">
            Create entire worlds with <span className="text-glow">your AI companion</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base italic text-violet-300">
            Wish Upon a Galaxy Star and watch your dreams come true.
          </p>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-400">
            Magic of AI Multiverse unifies 24 studios, 154 AI makers, companions, TV &amp; movie makers,
            crypto agents (paper trading), a social feed, talk-to-talk with your own AI assistant avatar + companion
            and a digital marketplace in one galaxy-themed platform.
          </p>
          <div className="epic-rise epic-rise-2 mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="btn-primary px-8 py-3 text-base">
              Start free trial
            </Link>
            <Link href="/features" className="btn-ghost px-8 py-3 text-base">
              Explore features
            </Link>
            <ShareButton className="btn-ghost px-8 py-3 text-base" />
            <InstallAppButton />
          </div>
          <p className="mt-4 text-xs text-slate-500">7-day free trial · No credit card required · Cancel anytime</p>

          <div className="mx-auto mt-12 grid max-w-4xl grid-cols-2 gap-4 sm:grid-cols-5">
            {STATS.map((s) => (
              <div key={s.label} className="glass epic-card p-4">
                <p className="text-2xl font-bold text-glow">{s.value}</p>
                <p className="mt-1 text-xs text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>
          </div>
        </section>

        {/* Starlight Immersion v44 — neon-galaxy hub + fly-ins */}
        <section className="mx-auto max-w-7xl px-4 pb-4 sm:px-6" aria-label="Starlight Immersion">
          <div className="glass epic-card relative overflow-hidden p-6 text-center sm:p-10"
            style={{ boxShadow: "0 0 44px rgba(139,92,246,.35)" }}>
            <p className="badge badge-violet mb-4">✨ Starlight Immersion · new in v44</p>
            <h2 className="text-3xl font-extrabold text-white">
              Walk the <span className="text-glow">Starlight Hub</span>, step through portals,
              fly into planets
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-300">
              A walkable neon-galaxy plaza with glowing portal districts, cinematic planet fly-ins
              over dense lit skylines, your own avatar glow-trail identity, the Three Hidden Moons
              key-ring HUD, plus two new original flagships — Comet Circuit anti-grav racing and
              Aurora Drift zero-g club. Rendered on your device, scaled to your phone.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/starlight-hub" className="btn-primary px-6 py-3">✨ Enter Starlight Hub</Link>
              <Link href="/comet-circuit" className="btn-ghost px-6 py-3">🏁 Comet Circuit</Link>
              <Link href="/aurora-drift-club" className="btn-ghost px-6 py-3">🪩 Aurora Drift Club</Link>
              <Link href="/planets" className="btn-ghost px-6 py-3">🪐 300 planets × 20 worlds</Link>
              <Link href="/game" className="btn-ghost px-6 py-3">🎮 Magic of AI Multiverse Game</Link>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Walking and previews free · actions cost credits success-only · owner free · exact 300 planets · 6,000 worlds · 200,000 catalog
            </p>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-center text-3xl font-bold text-white">Everything you need to create</h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-slate-400">
            One login, one app — your feed, your assistant, your studios and your assets.
          </p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <Card key={f.title} className="epic-card">
                <div className="text-3xl">{f.icon}</div>
                <h3 className="mt-3 font-semibold text-white">{f.title}</h3>
                <p className="mt-1.5 text-sm text-slate-400">{f.text}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* Studios band */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="galaxy-panel overflow-hidden p-8 sm:p-12">
            <div className="grid items-center gap-8 md:grid-cols-2">
              <div>
                <h2 className="text-3xl font-bold text-white">24 studios. 154 makers. One prompt away.</h2>
                <p className="mt-3 text-slate-400">
                  New mega-studios in one pipeline: Music with lyrics+style and remix, Video storyboard-to-render,
                  Audiobooks with word-highlight narration, and an Echo Orbit for voice, podcast, sound FX
                  and editing — song to music video, story to audiobook to trailer, without leaving Magic of AI Multiverse.
                </p>
                <Link href="/pricing" className="btn-primary mt-6">
                  See the plan
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {["🎵 Nebula Songforge", "🎬 Starframe Cinema", "📚 Audiobook", "🎧 Echo Orbit", "📺 TV Show", "🎬 Movie", "🖼️ Image", "✨ Companions"].map((s) => (
                  <div key={s} className="glass epic-card p-4 text-center text-sm font-medium text-slate-200">
                    {s}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6">
          <h2 className="text-3xl font-bold text-white">
            Your next creation is <span className="text-glow">7 days of free trial</span> away
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-slate-400">
            Be among the first creators building stories, art, music and voices with their own AI assistant avatar + companion at their side.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="btn-primary px-10 py-3.5 text-base">
              Create your account
            </Link>
            <ShareButton className="btn-ghost px-8 py-3.5 text-base" />
          </div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
