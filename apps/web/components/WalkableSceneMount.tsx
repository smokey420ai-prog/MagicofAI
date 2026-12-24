"use client";
/* v39 Reliability Core — lazy walkable-scene mount for server pages
 * (Creator Studios, My Realm). ssr:false dynamic import keeps the
 * movement stage (citizens, dialogue/quests, fine detail) out of the
 * page's first-load JS; the scene definition itself is computed on
 * the server from lib/fineDetailV31 flagshipScene() and passed in.
 * A labelled placeholder holds the space until the chunk arrives. */
import dynamic from "next/dynamic";
import type { PlanetScene } from "@/lib/planetScene";

const AvatarMovementStage = dynamic(
  () => import("@/components/AvatarMovementStage"),
  { ssr: false, loading: () => (
      <div role="status" aria-label="Loading the walkable scene"
        className="glass grid min-h-[320px] place-items-center rounded-3xl p-6 text-sm text-slate-300">
        ✨ Summoning the walkable scene…
      </div>) });

export default function WalkableSceneMount({
  scene, label,
}: { scene: PlanetScene; label: string }) {
  return (
    <div aria-label={label}>
      <AvatarMovementStage scene={scene} />
    </div>
  );
}
