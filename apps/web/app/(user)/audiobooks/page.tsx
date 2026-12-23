import AudiobookStudioClient from "@/components/AudiobookStudioClient";

export const metadata = { title: "📚 Audiobook Studio — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">📚 Audiobook Studio</h1>
        <p className="page-sub">Personalized chapter-by-chapter stories you read or listen to — choices, word-highlight narration, voice cast, bedtime + language modes, cover, export, publish 90/10</p>
      </div>
      <AudiobookStudioClient />
    </div>
  );
}
