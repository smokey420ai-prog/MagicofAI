import AvatarMaker from "@/components/AvatarMaker";

export const metadata = { title: "Avatar Maker" };

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="page-title">Avatar Maker</h1>
        <p className="page-sub">Customize clothing, hair, shoes and voice in Magic of AI Multiverse — basic avatars on Starter, advanced customization, rigging &amp; animation on Creator.</p>
      </div>
      <AvatarMaker />
    </div>
  );
}
