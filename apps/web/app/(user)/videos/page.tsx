import VideoStudioClient from "@/components/VideoStudioClient";

import { STUDIO_WORLDS, WorldShell } from "@/components/Worlds";

export const metadata = { title: "🎬 Starframe Cinema · Video Studio — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <WorldShell world={STUDIO_WORLDS.find((w) => w.name === "Starframe Cinema")!} />
      <VideoStudioClient />
    </div>
  );
}
