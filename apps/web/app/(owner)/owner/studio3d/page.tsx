import Link from "next/link";
import Card from "@/components/Card";

export const metadata = { title: "3D Studio" };

/** Owner 3D hub (Cycle 2, Dec 20 2026): the old "later phase"
 * placeholder is retired — these are the real shipped 3D/character
 * surfaces. Rigging/mocap import have no cloud provider yet and are
 * stated honestly instead of shown as planned demo cards. */
const SURFACES: [string, string, string][] = [
  ["🧊 3D Companions", "/companions-3d", "Talk-to-talk 3D companions with memory (Studio)"],
  ["🎭 Avatar Studio", "/avatar", "Build and customize your avatar + signature effects"],
  ["🧑‍🎨 Character Maker", "/characters/new", "Create characters, sheets and galleries"],
  ["✏️ 2D Companions", "/companions-2d", "Realistic / cartoon / anime 2D companion maker"],
  ["🎬 Studios", "/studios", "All creation studios in one place"],
  ["🤖 Agent Workforce", "/owner/workforce", "Owner-only agents that build and upgrade the app"],
];

export default function Studio3DPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Character / 3D Studio</h1>
        <p className="page-sub">Real shipped 3D &amp; character surfaces — pick one to open it</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SURFACES.map(([title, href, sub]) => (
          <Link key={href} href={href}>
            <Card className="h-full transition hover:border-fuchsia-500/40">
              <p className="font-semibold text-white">{title}</p>
              <p className="mt-1 text-sm text-slate-400">{sub}</p>
              <p className="mt-3 text-sm font-medium text-fuchsia-300">Open →</p>
            </Card>
          </Link>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        Character rigging and motion-capture import are not available yet — no free cloud
        provider covers them today, so nothing here pretends they exist.
      </p>
    </div>
  );
}
