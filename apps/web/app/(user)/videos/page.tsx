import RealStudioClient from "@/components/RealStudioClient";

export const metadata = { title: "🎬 Video Studio — Magic of AI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎬 Video Studio</h1>
        <p className="page-sub">Real storyboard frames for your scenes (full video rendering is cloud-GPU bound — frames + scripts are real today)</p>
      </div>
      <RealStudioClient mode="storyboard" placeholder="Opening shot: starship over a violet nebula city…" />
    </div>
  );
}
