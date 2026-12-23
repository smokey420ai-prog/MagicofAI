import AudioSuiteClient from "@/components/AudioSuiteClient";

import { STUDIO_WORLDS, WorldShell } from "@/components/Worlds";

export const metadata = { title: "🎧 Echo Orbit · Audio Suite — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <WorldShell world={STUDIO_WORLDS.find((w) => w.name === "Echo Orbit")!} />
      <AudioSuiteClient initialTab="podcast" />
    </div>
  );
}
