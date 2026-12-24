"use client";
/* Royale panels (v41): lobby + arena + co-op + Credit Pack Store
 * statically bundled into ONE lazy chunk (see RoyalePanelsClient)
 * so /magic-royale First Load drops from 200 kB without adding
 * four separate chunk-map entries to the shared webpack runtime.
 * Same components, same credits/rules (drop 1 credit shown first,
 * owner James 0). */
import MagicRoyaleClient from "@/components/MagicRoyaleClient";
import RoyaleLobbyPanel from "@/components/RoyaleLobbyPanel";
import PlanetCoopPanel from "@/components/PlanetCoopPanel";
import CreditPackStore from "@/components/CreditPackStore";

export default function RoyalePanelsInner() {
  return (
    <>
      <RoyaleLobbyPanel />
      <div id="magic-royale-arena">
        <MagicRoyaleClient />
      </div>
      <PlanetCoopPanel planetId="magic-royale" planetName="Magic Royale AI" />
      <CreditPackStore worldName="Magic Royale AI" returnTo="/magic-royale" />
    </>
  );
}
