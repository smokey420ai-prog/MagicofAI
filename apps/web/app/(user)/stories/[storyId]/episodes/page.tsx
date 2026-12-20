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
      status={{ kind: "live", detail: "Records save to the server; generate storyboard frames and script text for real in the studios." }}
      links={[{ href: "/stories", label: "Back to stories" }, { href: "/tv", label: "TV & Movie Studio" }]}
    >
      <EpisodesClient storyId={storyId} />
    </FeaturePage>
  );
}
