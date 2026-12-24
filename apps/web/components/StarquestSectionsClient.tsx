"use client";
/* v39 Reliability Core — Starquest lazy sections (payload split).
 * The Starquest page itself stays a server page (metadata + mixed-
 * universe opener + Credit Pack Store in first load); every heavy
 * section below loads here as its own ssr:false chunk after first
 * paint with a labelled placeholder: Nexus, walkable scene, ships,
 * population, Royale, avatar creator, scene/movie worlds, galaxy
 * engines, and the four v38 panels queued for Starquest in v38
 * (inside stories, playable mini-games, HD planet, same-planet
 * co-op). Nothing removed — sections stream in below the opener. */
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { PlanetScene } from "@/lib/planetScene";

function SectionPlaceholder({ label }: { label: string }) {
  return (
    <div role="status" aria-label={`Loading ${label}`}
      className="glass grid min-h-[240px] place-items-center rounded-3xl p-6 text-sm text-slate-300">
      ✨ Summoning {label}…
    </div>
  );
}
const lazy = (label: string, load: () => Promise<{ default: ComponentType<any> }>) => // eslint-disable-line @typescript-eslint/no-explicit-any
  dynamic(load, { ssr: false, loading: () => <SectionPlaceholder label={label} /> });

const StarquestNexusClient = lazy("Starquest Nexus",
  () => import("@/components/StarquestNexusClient"));
const AvatarMovementStage = lazy("the walkable Starquest Nexus scene",
  () => import("@/components/AvatarMovementStage"));
const OpenUniverseClient = lazy("the open universe",
  () => import("@/components/OpenUniverseClient"));
const ShipFleetClient = lazy("the ship fleet",
  () => import("@/components/ShipFleetClient"));
const ShipAiCrewClient = lazy("the ship AI crew",
  () => import("@/components/ShipAiCrewClient"));
const ShipBuilderClient = lazy("the shipyard",
  () => import("@/components/ShipBuilderClient"));
const PopulationMultiplayerClient = lazy("planet population & presence",
  () => import("@/components/PopulationMultiplayerClient"));
const LivingWorldClient = lazy("the living world",
  () => import("@/components/LivingWorldClient"));
const MagicRoyaleClient = lazy("Magic Royale",
  () => import("@/components/MagicRoyaleClient"));
const AvatarCompanionCreatorClient = lazy("the avatar & companion creator",
  () => import("@/components/AvatarCompanionCreatorClient"));
const ThreeStarsClient = lazy("the Three Hidden Moons",
  () => import("@/components/ThreeStarsClient"));
const SceneWorldsClient = lazy("scene worlds",
  () => import("@/components/SceneWorldsClient"));
const MoviePlanetsClient = lazy("movie planets",
  () => import("@/components/MoviePlanetsClient"));
const StarquestGalaxyClient = lazy("the Starquest galaxy engines",
  () => import("@/components/StarquestGalaxyClient"));
const InsideStoriesPanel = lazy("inside stories",
  () => import("@/components/InsideStoriesPanel"));
const PlayableMiniGamesPanel = lazy("playable mini-games",
  () => import("@/components/PlayableMiniGamesPanel"));
const HdPlanetPanel = lazy("HD planet detail",
  () => import("@/components/HdPlanetPanel"));
const PlanetCoopPanel = lazy("same-planet co-op",
  () => import("@/components/PlanetCoopPanel"));

const STARQUEST_PLANET = {
  id: "starquest-nexus", name: "Starquest Nexus", cls: "game",
  genre: "Cosmic quest adventure",
  setting: "Center galaxy hub of zones, portals, arenas and quest boards",
  hue: 265, genre_tags: ["sci-fi", "adventure", "fantasy"],
  districts: ["Nexus Hub", "Racing Nebula", "Arcade Crystal", "Marketplace Plaza"],
};

export default function StarquestSectionsClient({ scene }: { scene: PlanetScene }) {
  return (
    <>
      <StarquestNexusClient />
      <AvatarMovementStage scene={scene} />
      <OpenUniverseClient />
      <ShipFleetClient />
      <ShipAiCrewClient />
      <div id="shipyard"><ShipBuilderClient /></div>
      <PopulationMultiplayerClient planet="Starquest Nexus" population={50000} />
      <LivingWorldClient planet="Starquest Nexus" galaxy="Center" />
      <MagicRoyaleClient />
      <AvatarCompanionCreatorClient />
      <ThreeStarsClient />
      <SceneWorldsClient />
      <MoviePlanetsClient />
      <StarquestGalaxyClient />
      <InsideStoriesPanel planet={STARQUEST_PLANET} />
      <PlayableMiniGamesPanel planet={STARQUEST_PLANET} />
      <HdPlanetPanel planet={STARQUEST_PLANET} />
      <PlanetCoopPanel planetId="starquest-nexus" planetName="Starquest Nexus" />
    </>
  );
}
