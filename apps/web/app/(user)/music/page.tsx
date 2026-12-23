import MusicStudioClient from "@/components/MusicStudioClient";

export const metadata = { title: "Music Studio — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎵 Music Studio</h1>
        <p className="page-sub">Simple or Custom: lyrics + style, AI lyrics writer, 2 takes, extend/remix/cover, waveform + mixer, playlist, song → music video. Real generated WAV, honest free lane.</p>
      </div>
      <MusicStudioClient />
    </div>
  );
}
