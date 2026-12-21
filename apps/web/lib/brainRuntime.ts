/* Brain Runtime client (Dec 20, 2026): the whole app/website runs
   off the AI brain; the brain runs off all providers + AI tools +
   non-AI tools in parallel and learns from every run. User-facing
   only — no brain/agent/financial internals ever reach the client. */
import { proxyUrl } from "./backend";

export interface BrainCapability {
  id: string;
  kind: string;
  description: string;
}

export interface BrainRuntimeStatus {
  runtime: string;
  note: string;
  tier: string;
  capabilities: BrainCapability[];
  free_tools: { total: number; keyless_live: number; configured: number };
  nonai_tools: string[];
  parallel: { global_cap: number; modes: string[] };
  learning: string;
}

async function call<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(proxyUrl(path), {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const brainRuntimeStatus = () =>
  call<BrainRuntimeStatus>("/v1/runtime/status");

export const brainExecute = (
  capability: string,
  prompt = "",
  params: Record<string, unknown> = {},
) =>
  call<Record<string, unknown>>("/v1/runtime/execute", {
    method: "POST",
    body: JSON.stringify({ capability, prompt, params }),
  });

export const brainParallel = (requests: Record<string, unknown>[]) =>
  call<Record<string, unknown>>("/v1/runtime/parallel", {
    method: "POST",
    body: JSON.stringify({ requests }),
  });
