import RealStudioClient from "@/components/RealStudioClient";

export const metadata = { title: "🎭 Cartoon & Anime — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎭 Cartoon & Anime</h1>
        <p className="page-sub">Real cartoon/anime frames in 2D styles — saved to Universe</p>
      </div>
      <RealStudioClient mode="cartoon_frame" placeholder="A chibi wizard and a dragon sharing cocoa…" />
    </div>
  );
}
