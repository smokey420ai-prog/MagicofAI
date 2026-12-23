import CharacterList from "@/components/CharacterList";

export const metadata = { title: "Character Forge" };

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="page-title">Character Forge</h1>
        <p className="page-sub">Design original characters in Magic of AI Multiverse — backstory, voice &amp; look. Starter: up to 5 characters · Creator: up to 21, with voice cloning, rigging &amp; animation.</p>
      </div>
      <CharacterList />
    </div>
  );
}
