import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import Card from "@/components/Card";
import Logo from "@/components/Logo";
import ShaderBackground from "@/components/ShaderBackground";
import ShareButton from "@/components/ShareButton";
import InstallAppButton from "@/components/InstallAppButton";

export const metadata = {
  alternates: { canonical: "/" },
  description: "Magic of AI — create worlds, stories, art, music and companions with Gody, your AI wizard. 7-day free trial, plans $5/$10/$20/$50.",
};

const FEATURES = [
  { icon: "✨", title: "Gody, your avatar assistant", text: "A companion that remembers your projects and helps across every studio by text or voice." },
  { icon: "🎨", title: "Creator studios", text: "Text, image, music, voice, audiobook and avatar generation from a single prompt — video arrives in Phase 3." },
  { icon: "🛍️", title: "Marketplace", text: "Owner-published characters, voices, avatar packs, backgrounds and templates with instant delivery." },
  { icon: "🌌", title: "Social feed", text: "Publish, like, comment and discover what the galaxy of creators is making right now." },
  { icon: "💳", title: "Four simple plans", text: "7-day free trial with 10,000 credits, then Starter $5, Creator $10, Pro $20 or Studio $50/month — each with monthly free credits. Owner account free forever." },
  { icon: "🕸️", title: "AI Network", text: "Connected AIs, smart routing and agent collaboration — plus your own personal agents from 18 templates." },
  { icon: "🛡️", title: "Consent-gated AI", text: "Voice cloning and publishing run through consent checks and audit trails by design." },
];

const STATS = [
  { value: "54", label: "AI cores in the brain" },
  { value: "6", label: "creator studios" },
  { value: "7 days", label: "free trial" },
  { value: "$5", label: "starting price / month" },
];

export default function LandingPage() {
  return (
    <>
      <PublicHeader />
      <main>
        {/* Hero — Galaxy shader nebula (WebGPU) with a static nebula fallback. */}
        <section className="relative mx-auto max-w-7xl px-4 pb-20 pt-20 text-center sm:px-6 sm:pt-28">
          <ShaderBackground variant="hero" />
          <div className="relative">
          {/* Hero lockup — the full wizard artwork (baked-in text is
              the wordmark here), floating over the nebula. */}
          <div className="epic-wizard-halo epic-rise mb-8 flex justify-center">
            <Logo variant="lockup" size="lg" />
          </div>
          <p className="badge badge-violet epic-rise epic-rise-1 mb-6">✨ Video Studio enters Phase 3</p>
          <h1 className="epic-hero-title epic-rise epic-rise-1 mx-auto max-w-4xl font-extrabold text-white">
            Create entire worlds with <span className="text-glow">your AI companion</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base italic text-violet-300">
            Wish Upon a Galaxy Star and watch your dreams come true.
          </p>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-400">
            Magic of AI unifies a social feed, the Gody avatar assistant, six creator studios
            and a marketplace in one galaxy-themed platform.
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

          <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.label} className="glass epic-card p-4">
                <p className="text-2xl font-bold text-glow">{s.value}</p>
                <p className="mt-1 text-xs text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>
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
                <h2 className="text-3xl font-bold text-white">Six studios. One prompt away.</h2>
                <p className="mt-3 text-slate-400">
                  Draft a story, render poster art, compose a score, voice it over and narrate the
                  audiobook — without leaving the platform.
                </p>
                <Link href="/pricing" className="btn-primary mt-6">
                  See the plan
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {["📝 Text", "🖼️ Image", "🎵 Music", "🎙️ Voice", "📚 Audiobook", "🧑‍🚀 Avatar"].map((s) => (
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
            Be among the first creators building stories, art, music and voices with Gody at their side.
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
