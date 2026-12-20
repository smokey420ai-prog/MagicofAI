import RealStudioClient from "@/components/RealStudioClient";

export const metadata = { title: "🎙️ Voice Studio — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎙️ Voice Studio</h1>
        <p className="page-sub">Real text-to-speech voices + talk-to-talk everywhere</p>
      </div>
      <RealStudioClient mode="voice" placeholder="Type what Gody should say…" />
    </div>
  );
}
