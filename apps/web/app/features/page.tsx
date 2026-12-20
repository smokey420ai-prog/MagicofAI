import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import Card from "@/components/Card";

export const metadata = { title: "Features", description: "Gody the AI wizard, creator studios, social feed, marketplace and AI makers in one galaxy-themed platform.", alternates: { canonical: "/features" } };

const GROUPS = [
  {
    icon: "✨",
    title: "Gody — realistic wizard assistant",
    points: ["Remembers your projects across sessions", "Text + voice chat", "Routes tasks to the right studio for you"],
  },
  {
    icon: "🎨",
    title: "Creator studios",
    points: ["Text: stories, scripts, posts & prompts", "Image: art, posters & thumbnails", "Music, Voice (consent-gated) & Audiobook", "Video arrives in Phase 3 — storyboards today"],
  },
  {
    icon: "🛍️",
    title: "Marketplace",
    points: ["Owner-published characters, voices & avatar packs", "Backgrounds, templates & LUTs with commercial license", "Instant delivery + personal library"],
  },
  {
    icon: "🌌",
    title: "Social",
    points: ["Home feed with compose, likes, comments & saves", "Discover trending tags and suggested creators", "Messages and notifications built in"],
  },
  {
    icon: "🛡️",
    title: "Trust & safety",
    points: ["Consent-gated voice cloning with audit trails", "AI-assisted moderation queue", "Transparent billing, cancel anytime"],
  },
  {
    icon: "🛰️",
    title: "Owner Control Center",
    points: ["Revenue, withdrawals & analytics dashboards", "Agent operations with named roles", "Approval-gated deploys and feature flags"],
  },
];

export default function FeaturesPage() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h1 className="page-title text-center">Features</h1>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-400">
          One platform, one codebase, two role-based experiences — the User App and the Owner Control Center.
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
