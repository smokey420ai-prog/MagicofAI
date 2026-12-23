import AudiobookStudioClient from "@/components/AudiobookStudioClient";

import { STUDIO_WORLDS, WorldShell } from "@/components/Worlds";

export const metadata = { title: "📚 Lunachapter Tales · Audiobook Studio — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <WorldShell world={STUDIO_WORLDS.find((w) => w.name === "Lunachapter Tales")!} />
      <AudiobookStudioClient />
    </div>
  );
}
