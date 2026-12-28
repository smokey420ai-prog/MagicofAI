"use client";
/* v46 payload claw-back: planetScene pulls species/character-research
 * data (~21.6 kB gzip) — computing the scene inside this lazy wrapper
 * keeps that data out of planet first load; it downloads with the
 * walkable-scene chunk when it nears the viewport. Same seed/inputs,
 * identical scene. */
import AvatarMovementStage from "@/components/AvatarMovementStage";
import { planetScene } from "@/lib/planetScene";

export default function PlanetSceneStage({ planet }: {
  planet: {
    id: string; name: string; cls?: string; genre?: string;
    subcollection?: string | null; hue?: number; districts?: string[];
  };
}) {
  return <AvatarMovementStage scene={planetScene(planet)} />;
}
