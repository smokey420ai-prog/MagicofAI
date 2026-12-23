import Companions3DClient from "@/components/Companions3DClient";
export const metadata = { title: "AI 3D Companions — Magic of AI Multiverse" };
export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🧙 AI 3D Companions</h1>
        <p className="page-sub">Pick or create a 3D companion, chat and talk voice-to-voice — they remember you</p>
      </div>
      <Companions3DClient />
    </div>
  );
}
