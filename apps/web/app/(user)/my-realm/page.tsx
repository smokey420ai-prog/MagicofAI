import UserRealmClient from "@/components/UserRealmClient";
import CreditPackStore from "@/components/CreditPackStore";
import { flagshipScene } from "@/lib/fineDetailV31";
import WalkableSceneMount from "@/components/WalkableSceneMount";

/* v39: walkable My Realm scene (defined in lib/fineDetailV31
 * flagshipScene("my-realm") since v31, mounted here now) — lazy chunk
 * with placeholder. Private by default; tap a citizen in the scene to
 * talk speech-to-speech / take their mini-quest (1 credit, owner 0). */
export const metadata = { title: "My Realm — your assistant, avatar & creations" };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="page-title">🌌 My Realm</h1>
        <p className="page-sub">
          Your own AI assistant and Avatar, your agents, library and creations —
          do anything you can dream of through them or directly with the tools.
        </p>
      </div>
      <WalkableSceneMount scene={flagshipScene("my-realm")} label="the walkable My Realm scene" />
      <UserRealmClient />
      <CreditPackStore worldName="My Realm" returnTo="/my-realm" />
    </div>
  );
}
