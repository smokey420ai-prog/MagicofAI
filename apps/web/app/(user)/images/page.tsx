import RealStudioClient from "@/components/RealStudioClient";

import { STUDIO_WORLDS, WorldShell } from "@/components/Worlds";

export const metadata = { title: "🖼️ Nebula Canvas · Image Studio — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <WorldShell world={STUDIO_WORLDS.find((w) => w.name === "Nebula Canvas")!} />
      <RealStudioClient mode="image" placeholder="A galaxy wizard casting a nebula spell…" />
    </div>
  );
}
