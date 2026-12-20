"use client";
/**
 * DEPRECATED (Dec 20, 2026): James directed Gody to be realistic, not
 * 3D. The old procedural Three.js wizard is retired — this shim renders
 * the realistic Gody so no surface can show the 3D look again. Other
 * companions keep Companion3D. Prefer importing GodyRealistic directly.
 */
import GodyRealistic, { type AssistantState } from "./GodyRealistic";
export type { AssistantState };
export default function Assistant3D(props: {
  state: AssistantState; height?: number; burstKey?: number;
}) {
  return <GodyRealistic {...props} />;
}
