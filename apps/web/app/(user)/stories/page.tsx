import FeaturePage from "@/components/FeaturePage";
import StoriesClient from "@/components/StoriesClient";
import StudioJobRunner from "@/components/StudioJobRunner";
import Link from "next/link";

export const metadata = { title: "Story Studio" };

/**
 * Story Studio — the story pipeline (V4 §41.2): idea → premise →
 * logline → theme → outline → character arcs → episode/scene
 * outline → script → dialogue pass → storyboard → production
 * plan → animatic → final assets → edit → captions/audio mix →
 * review → export. Each stage keeps its own version; a revision
 * never destroys a prior version.
 *
 * Story records are server-backed (GET/POST/PATCH /v1/stories via
 * the signed-in proxy) — see components/StoriesClient.tsx. The
 * generator below is still the demo studio job pipeline: simulated
 * renders, not real model calls. No paid provider is called.
 */
export default function Page() {
  return (
    <FeaturePage
      icon="📝"
      title="Story Studio"
      sub="Stories, scripts & chapters — included on every plan"
      status={{ kind: "demo", detail: "Story records save to the server when the /stories backend is live (the panel below says so if it is not). Generations below run through the demo studio job pipeline — simulated renders, not real model calls. No paid provider is called." }}
      links={[{ href: "/worlds", label: "Build the world first" }, { href: "/tv", label: "Turn it into an episode" }]}
    >
      <StoriesClient />
      <p className="text-sm text-slate-400">
        Episodes &amp; scenes: open any story above and use its <b className="text-slate-200">Episodes →</b> link
        to manage that story&apos;s episodes (15-minute pacing template) and each episode&apos;s scenes and script text.
      </p>
      <StudioJobRunner jobType="text" title="Story Studio" placeholder="A logline, a theme, a wild idea…" />
      <p className="text-sm text-slate-400">
        Put Yourself Into the Story: pick a story, pick an authorized avatar, confirm likeness +
        voice permissions (see the consent records on <Link href="/companions" className="text-fuchsia-300 underline">Companions</Link>),
        choose a scene and role — your personalized cut is saved separately and never overwrites
        the original canon.
      </p>
    </FeaturePage>
  );
}
