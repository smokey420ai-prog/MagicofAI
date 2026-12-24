import AvatarCompanionCreatorClient from "@/components/AvatarCompanionCreatorClient";
import AvatarMovementStage from "@/components/AvatarMovementStage";
import EpicDetailShowcase from "@/components/EpicDetailShowcase";

export const metadata = {
  title: "Avatar & Companion Creator — Magic of AI Multiverse",
  description:
    "Make your avatar and companion look like whatever you want, then move them like real people — walk, run, pick up and carry things by voice, touch, keyboard, or controller, and command your companion. Billions of original combinations that travel all 1,000,153 planets. Owner all free.",
};

export default function AvatarCreatorPage() {
  return (
    <div className="space-y-6">
      <AvatarCompanionCreatorClient />
      <AvatarMovementStage />
      <EpicDetailShowcase />
    </div>
  );
}
