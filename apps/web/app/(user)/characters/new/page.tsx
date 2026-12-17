import ForgeNew from "@/components/ForgeNew";

export const metadata = { title: "Forge a Character" };

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="page-title">Forge a character</h1>
        <p className="page-sub">Customize clothing, hair, shoes, voice, face, body, skin tone, colors and accessories — every choice is saved on the character and drives its avatar and character sheet.</p>
      </div>
      <ForgeNew />
    </div>
  );
}
