import MusicStudioClient from "@/components/MusicStudioClient";

export const metadata = { title: "Music Studio — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎵 Music Studio</h1>
        <p className="page-sub">Generate real tracks from a prompt — genre, mood, lyrics — play, download, saved to your Universe</p>
      </div>
      <MusicStudioClient />
    </div>
  );
}
