import Companions2DClient from "@/components/Companions2DClient";
export const metadata = { title: "AI 2D Characters & Companions — Magic of AI Multiverse" };
export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎨 AI 2D Characters &amp; Companions</h1>
        <p className="page-sub">Realistic, cartoon, anime, chibi, comic, painterly or pixel — create, generate art, chat and talk</p>
      </div>
      <Companions2DClient />
    </div>
  );
}
