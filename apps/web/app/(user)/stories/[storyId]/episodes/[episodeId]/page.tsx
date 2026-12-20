import FeaturePage from "@/components/FeaturePage";
import ScenesClient from "@/components/ScenesClient";

export const metadata = { title: "Scenes" };

/**
 * Scenes for one episode (V4 §41.4) — server-backed scene records
 * (POST/GET /v1/episodes/{episode_id}/scenes, GET/PATCH/DELETE
 * /v1/scenes/{id}) via components/ScenesClient.tsx. Scenes hold
 * script text and a status; the "rendered" status is a tracking
 * state only — no scene rendering is wired here and no model call
 * happens from this page.
 */
export default async function Page({ params }: { params: Promise<{ storyId: string; episodeId: string }> }) {
  const { storyId, episodeId } = await params;
  return (
    <FeaturePage
      icon="🎞️"
      title="Scenes"
      sub="Scenes for one episode — script text & status, saved on the server"
      status={{ kind: "live", detail: "Records save to the server; generate storyboard frames and script text for real in the studios." }}
      links={[{ href: `/stories/${storyId}/episodes`, label: "Back to episodes" }, { href: "/stories", label: "Stories" }]}
    >
      <ScenesClient storyId={storyId} episodeId={episodeId} />
    </FeaturePage>
  );
}
