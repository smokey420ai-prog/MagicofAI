import AudioSuiteClient from "@/components/AudioSuiteClient";

export const metadata = { title: "🎧 Audio Suite — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎧 Audio Suite</h1>
        <p className="page-sub">Voice, Podcast, Sound FX and Editor in one hub — record, clean up, transcribe, master, synthesize effects, export. Tied into Music + Audiobooks.</p>
      </div>
      <AudioSuiteClient initialTab="podcast" />
    </div>
  );
}
