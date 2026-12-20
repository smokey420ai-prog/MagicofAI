import RealStudioClient from "@/components/RealStudioClient";

export const metadata = { title: "🖼️ Image Studio — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🖼️ Image Studio</h1>
        <p className="page-sub">Real AI images in any style — saved to your Universe</p>
      </div>
      <RealStudioClient mode="image" placeholder="A galaxy wizard casting a nebula spell…" />
    </div>
  );
}
