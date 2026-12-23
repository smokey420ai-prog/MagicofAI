import MusicStudioClient from "@/components/MusicStudioClient";

import { STUDIO_WORLDS, WorldShell } from "@/components/Worlds";

export const metadata = { title: "Nebula Songforge · Music Studio — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <WorldShell world={STUDIO_WORLDS.find((w) => w.name === "Nebula Songforge")!} />
      <MusicStudioClient />
    </div>
  );
}
