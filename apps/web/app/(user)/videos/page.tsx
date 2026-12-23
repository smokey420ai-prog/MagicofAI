import VideoStudioClient from "@/components/VideoStudioClient";

export const metadata = { title: "🎬 Video Studio — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎬 Video Studio</h1>
        <p className="page-sub">Storyboard timeline, character consistency, camera moves, captions, voice + music — real frames and a real animated render in your browser, honest about GPU limits</p>
      </div>
      <VideoStudioClient />
    </div>
  );
}
