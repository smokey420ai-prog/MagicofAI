"use client";

/* v24 full test/fix (Dec 23, 2026): the insufficient-credit helper
 * existed but no action caller dispatched it, so a server 402 never
 * opened the current world's Credit Pack Store. This watcher wraps
 * window.fetch once, observes same-origin /api/ 402 responses, and
 * dispatches "moa:insufficient-credits" so the store on the current
 * world opens with cost/balance/shortfall + Buy Credits + upgrade +
 * cancel. It never alters requests or responses: the original
 * response is returned untouched (a clone is read for detail), and
 * nothing is charged by this component. Owner never sees 402s
 * (owner cost is always 0 server-side). */

import { useEffect } from "react";

const WRAPPED = "__moaCreditShortfallWrapped";

function labelForPath(path: string): string {
  const clean = path.replace(/^\/api\/backend/, "").replace(/^\/api/, "");
  const seg = clean.split("/").filter(Boolean).slice(0, 3).join(" ");
  return seg ? `Action (${seg.replace(/[-_]/g, " ")})` : "That action";
}

function parseCost(detail: unknown): number {
  const text = typeof detail === "string" ? detail : JSON.stringify(detail ?? "");
  const m =
    text.match(/costs?\s+(\d+)\s+credits?/i) ||
    text.match(/(\d+)\s+credits?\s+(?:needed|required)/i) ||
    text.match(/need\s+(\d+)\s+more/i);
  return m ? Number(m[1]) : 0;
}

export default function CreditShortfallWatcher() {
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    if (w[WRAPPED]) return;
    w[WRAPPED] = true;
    const original = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await original(input, init);
      try {
        if (res.status === 402) {
          const url =
            typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
          const parsed = new URL(url, window.location.origin);
          if (parsed.origin === window.location.origin && parsed.pathname.startsWith("/api/")) {
            const clone = res.clone();
            void clone
              .json()
              .then((body: { detail?: unknown }) => {
                window.dispatchEvent(
                  new CustomEvent("moa:insufficient-credits", {
                    detail: {
                      actionLabel: labelForPath(parsed.pathname),
                      cost: parseCost(body?.detail),
                    },
                  }),
                );
              })
              .catch(() => {
                window.dispatchEvent(
                  new CustomEvent("moa:insufficient-credits", {
                    detail: { actionLabel: labelForPath(parsed.pathname), cost: 0 },
                  }),
                );
              });
          }
        }
      } catch {
        /* watcher must never break the underlying request */
      }
      return res;
    };
  }, []);
  return null;
}
