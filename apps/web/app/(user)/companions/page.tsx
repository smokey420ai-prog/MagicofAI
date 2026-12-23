import AvatarRosterClient from "@/components/AvatarRosterClient";
import CharacterOptionsPanel from "@/components/CharacterOptionsPanel";

export const metadata = { title: "Companions — Magic of AI Multiverse" };

/**
 * Companion Maker — the 21-avatar roster (V4 §5/§39, original
 * designs only) + likeness/voice consent records. Character Forge
 * and Avatar Maker cover building; this page is the roster.
 */
export default function CompanionsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🤝 Companions</h1>
        <p className="page-sub">21 original companions — pick one, customize it, and it remembers your projects</p>
      </div>
      <p className="text-sm"><a className="text-fuchsia-300 underline" href="/companions-3d">🧙 Open AI 3D Companions — interactive 3D, chat &amp; talk voice-to-voice →</a></p>
      <CharacterOptionsPanel />
      <AvatarRosterClient />
    </div>
  );
}
