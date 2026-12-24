"use client";
/* Royale panels client wrapper (v41 payload trim).
 *
 * /magic-royale First Load was 200 kB (v40): arena, co-op panel
 * and Credit Pack Store were static imports and the lobby's ssr
 * dynamic chunk still counted toward First Load. All four are
 * interactive client panels (lobby polling, arena game loop,
 * party board, store checkout), so they load as one ssr:false
 * lazy chunk behind a labelled placeholder — the same pattern
 * planet detail uses for heavy panels. Same components, same
 * credits/rules (drop 1 credit shown first, owner James 0); only
 * the loading split changed. */
import dynamic from "next/dynamic";

const RoyalePanelsInner = dynamic(
  () => import("@/components/RoyalePanelsInner"),
  { ssr: false, loading: () => (
    <p role="status" className="glass rounded-3xl p-6 text-sm text-slate-300">
      👥🪂 Summoning the human lobby and Royale arena… drop is
      1 credit shown first, charged on drop-in success, owner free.
    </p>) });

export default function RoyalePanelsClient() {
  return <RoyalePanelsInner />;
}
