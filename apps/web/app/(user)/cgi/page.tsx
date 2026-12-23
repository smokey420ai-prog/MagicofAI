import RealStudioClient from "@/components/RealStudioClient";

export const metadata = { title: "🧊 CGI & 3D Studio — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🧊 CGI & 3D Studio</h1>
        <p className="page-sub">Real CGI-style frames + 3D companions</p>
      </div>
      <RealStudioClient mode="cgi_frame" placeholder="A CGI galaxy dragon with crystal scales…" />
    </div>
  );
}
