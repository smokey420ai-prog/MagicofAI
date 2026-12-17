import FeaturePage from "@/components/FeaturePage";
import EpisodesClient from "@/components/EpisodesClient";

export const metadata = { title: "Episodes" };

/**
 * Episodes for one story (V4 §41.4) — server-backed episode records
 * (POST/GET /v1/stories/{story_id}/episodes, GET/PATCH/DELETE
 * /v1/episodes/{id}) via components/EpisodesClient.tsx. The story
 * header shows the 17-stage pipeline with "Move here" advance
 * buttons and the immutable version count. Episodes carry the
 * 15-minute pacing template by default — a planning template, NOT
 * a promise of a rendered 15-minute clip. No generation is wired
 * here.
 */
export default async function Page({ params }: { params: Promise<{ storyId: string }> }) {
  const { storyId } = await params;
  return (
    <FeaturePage
      icon="🎬"
      title="Episodes"
      sub="Episodes & scenes for one story — saved on the server"
      status={{ kind: "demo", detail: "Episode records save to the server when the /episodes backend is live (the panel below says so if it is not). The 15-minute pacing is a template, not a promise of a rendered clip. No generation is wired here." }}
      links={[{ href: "/stories", label: "Back to stories" }, { href: "/tv", label: "TV & Movie Studio" }]}
    >
      <EpisodesClient storyId={storyId} />
    </FeaturePage>
  );
}
