import CharacterGallery from "@/components/CharacterGallery";

export const metadata = { title: "Avatar Universe" };

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="page-title">Avatar Universe</h1>
        <p className="page-sub">Every character you forged, each with its own signature effect — glowing auras, embers, frost, lightning and more, just like the wizard&apos;s arcane magic.</p>
      </div>
      <CharacterGallery />
    </div>
  );
}
