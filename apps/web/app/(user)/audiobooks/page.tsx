import RealStudioClient from "@/components/RealStudioClient";

export const metadata = { title: "📚 Audiobook Studio — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">📚 Audiobook Studio</h1>
        <p className="page-sub">Turn text into spoken audio chapters</p>
      </div>
      <RealStudioClient mode="audiobook" placeholder="Paste a chapter to narrate…" />
    </div>
  );
}
