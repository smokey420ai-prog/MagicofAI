import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import Card from "@/components/Card";

export const metadata = { title: "Features", description: "24 studios, 154 AI makers, 23,068 free AI tools in one app (595 run inside: 409 ours + 186 embedded-verified; 22,473 external tools launch from the app for a 1-credit launcher handoff, free at their official sites; 49 skills; creator apps/websites split 90% creator / 10% Magic of AI), companions, TV & movie makers, crypto agents (paper trading) and talk-to-talk Gody the realistic wizard in one galaxy-themed platform.", alternates: { canonical: "/features" } };

const GROUPS = [
  {
    icon: "✨",
    title: "Gody — realistic wizard assistant",
    points: ["Remembers your projects across sessions", "Text + voice chat", "Routes tasks to the right studio for you"],
  },
  {
    icon: "🎨",
    title: "24 studios + 154 AI makers",
    points: ["154 makers: logos, stickers, memes, wallpapers, poems, recipes, resumes & more", "Nebula Songforge: Simple/Custom lyrics+style, AI lyrics, 2 takes, extend/remix/cover, waveform mixer, playlist",
      "Starframe Cinema: storyboard timeline, character consistency, camera moves, captions, voice+music, real browser render (GPU limits labelled)",
      "Lunachapter Tales: chapter stories with choices, word-highlight narration, voice cast, bedtime/language modes, cover + export",
      "Echo Orbit: Voice, Podcast record/cleanup/transcript/show notes, Sound FX synth, Editor trim/fade/master",
      "One pipeline: song → music video, story → audiobook → trailer, character → voice → avatar video, publish 90/10", "Cartoon & Anime, Phone Studio, Starcut Editor and Universe Library", "Every studio saves to your Universe — talk to Gody to control it by voice"],
  },
  {
    icon: "🧙",
    title: "Companions + talk-to-talk",
    points: ["AI 3D Companions and 2D characters with memory, chat and voice", "Speech-to-speech talk-to-talk with Gody and your companions", "Character Forge, Avatar Maker, World Maker and signature effects"],
  },
  {
    icon: "🎬",
    title: "TV, movie & crypto agents",
    points: ["TV Show Maker: seasons, episodes, acts, scenes & storyboards", "Movie Maker and Action Clips with scripts, voiceover & trailers", "Crypto investment & trading agents on live prices — paper trading only, no real money"],
  },
  {
    icon: "🛍️",
    title: "Digital Marketplace",
    points: ["Characters, voices & avatar packs", "Backgrounds, templates & LUTs with commercial license", "Instant delivery + personal library"],
  },
  {
    icon: "🌌",
    title: "Social",
    points: ["Home feed with compose, likes, comments & saves", "Discover trending tags and suggested creators", "Messages and notifications built in"],
  },
  {
    icon: "🌐",
    title: "23,068 tools + 49 skills in one app",
    points: ["595 run inside (409 ours + 186 embedded-verified free apps); 22,473 external free tools launch from the one app", "Open-inside / Launch / official Download = 1 credit launcher handoff (external tool free at its official site; owner free)", "Skill search, compare, alternatives, goal collections, Pathweaver planner, favorites & personal library", "Six plans $5–$100 (Multiverse = all features + most credits/lowest costs/highest caps), ten credit packs"],
  },
  {
    icon: "💸",
    title: "Sell apps/websites: 90% you / 10% Magic of AI",
    points: ["Publish/monetize apps & websites you make here under clear Creator Commission Terms", "You keep 90%; Magic of AI receives 10% commission — Stripe fees/tax shown separately", "External revenue: report it in your dashboard and pay the 10% due in-app (it cannot be auto-taken)", "Your own ledger and payout status built in; you only ever see your own slice"],
  },
  {
    icon: "🛡️",
    title: "Trust & safety",
    points: ["Consent-gated voice cloning with audit trails", "Report, block, saves & collections in the social feed", "Transparent billing, cancel anytime"],
  },
];

export default function FeaturesPage() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h1 className="page-title text-center">Features</h1>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-400">
          24 studios, 154 AI makers, companions, TV &amp; movie makers, crypto agents
          (paper trading) and talk-to-talk Gody — all in one galaxy-themed platform.
        </p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {GROUPS.map((g) => (
            <Card key={g.title} title={`${g.icon} ${g.title}`}>
              <ul className="space-y-2 text-sm text-slate-300">
                {g.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <span className="text-fuchsia-300">✦</span> {p}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
        <div className="mt-12 text-center">
          <Link href="/pricing" className="btn-primary px-8 py-3">See pricing</Link>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
