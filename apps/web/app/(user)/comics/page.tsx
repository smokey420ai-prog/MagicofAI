import AudioComicClient from "@/components/AudioComicClient";

export const metadata = { title: "Comic Studio — Magic of AI" };

/** Comic Studio + Audio Comic Studio (V4 §12.6). */
export default function ComicsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">💥 Comic Studio</h1>
        <p className="page-sub">Comic pages &amp; panels — with audio-comic playback, included on Starter</p>
      </div>
      <AudioComicClient />
    </div>
  );
}
