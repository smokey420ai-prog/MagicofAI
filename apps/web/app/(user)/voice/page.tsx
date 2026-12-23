import AudioSuiteClient from "@/components/AudioSuiteClient";

export const metadata = { title: "🎙️ Starvoice Studio · Voice Studio — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎙️ Starvoice Studio</h1>
        <p className="page-sub">Studio + browser voices, voice design, own-voice cloning with consent — inside the Echo Orbit with Podcast, Sound FX and Editor</p>
      </div>
      <AudioSuiteClient initialTab="voice" />
    </div>
  );
}
