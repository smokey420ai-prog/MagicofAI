"use client";

/* Provider health + Oracle lane-status panel (v21, Dec 23, 2026).
 * Honest labels only: live / keyless-limited / keyed-server-verifies /
 * key-pending-paste / license-hold. Server overlays (media providers,
 * search modes) report what the backend actually serves right now;
 * catalog labels never override a degraded server answer.
 * Accessibility: status is icon + text (never color-only), filter
 * buttons are aria-pressed with 44px touch targets, summary is a
 * polite live region, no animation (reduced-motion safe by design),
 * full keyboard/screen-reader list semantics. */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { godGet } from "@/lib/god";
import { aiSearchModes } from "@/lib/nonai";
import {
  KIND_LABELS,
  PROVIDER_LANES,
  STATUS_META,
  keyPendingChecklist,
  summarizeLanes,
  type LaneKind,
} from "@/lib/providerHealth";

type Filter = "all" | LaneKind;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All lanes" },
  { id: "search", label: KIND_LABELS.search },
  { id: "image", label: KIND_LABELS.image },
  { id: "video", label: KIND_LABELS.video },
  { id: "chat", label: KIND_LABELS.chat },
  { id: "voice", label: KIND_LABELS.voice },
  { id: "realtime", label: KIND_LABELS.realtime },
];

interface MediaProviderRow { provider: string; status: string }

export default function ProviderHealthPanel() {
  const [filter, setFilter] = useState<Filter>("all");
  const [serverNote, setServerNote] = useState<string>(
    "Checking server lane status… catalog labels below are the honest baseline until the server answers.",
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const notes: string[] = [];
      const modes = await aiSearchModes().catch(() => null);
      if (modes?.live && modes.data) {
        const serving = (modes.data.providers || [])
          .filter((p) => /live|ok|ready|serving|active/i.test(p.state))
          .map((p) => p.provider);
        notes.push(
          `Search server: modes ${modes.data.modes.join(", ") || "web"}` +
            (serving.length ? `; serving lanes: ${serving.join(", ")}` : "") +
            (modes.data.degraded
              ? " — DEGRADED right now (keyless floor serving, labelled in results)."
              : " — full lanes serving."),
        );
      } else {
        notes.push("Search server: unreachable from here — results will label their sources when you search; nothing is charged on failure.");
      }
      const media = await godGet<{ providers: MediaProviderRow[] }>(
        "v1/media/providers", true,
      ).catch(() => null);
      if (media?.live && media.data?.providers?.length) {
        const liveCount = media.data.providers.filter(
          (p) => /live|ok|ready/i.test(p.status),
        ).length;
        notes.push(
          `Media server: ${media.data.providers.length} providers listed, ${liveCount} reporting live status.`,
        );
      } else {
        notes.push("Media server: status endpoint unreachable from here — image/video actions still show credits first and charge only on success.");
      }
      if (!cancelled) setServerNote(notes.join(" "));
    })();
    return () => { cancelled = true; };
  }, []);

  const lanes = useMemo(
    () => (filter === "all" ? PROVIDER_LANES : PROVIDER_LANES.filter((l) => l.kind === filter)),
    [filter],
  );
  const summary = useMemo(() => summarizeLanes(), []);
  const checklist = useMemo(() => keyPendingChecklist(), []);

  return (
    <Card
      title="🛰️ Provider health — honest lane status"
      sub="v35 Keyless Free AI Everywhere: new AI systems need ZERO keys from James — keyless Kilo/Pollinations, on-device CPU AI on every planet, keyless search/stock floors. Other AI besides Google first; Gemini is labelled last fallback only. Existing installed lanes remain labelled; rejected trial/card/top-up lanes are never routed. Credits shown first, success-only, owner free."
    >
      <p role="status" aria-live="polite" className="text-sm text-slate-300">
        {summary.total} lanes: {summary.live} live · {summary.keylessDegraded} keyless-limited (no key to put in) ·{" "}
        {summary.keyedVerify} keyed (server verifies) · {summary.keyPending} prior-queue key pending (app works without them) ·{" "}
        {summary.licenseHold} license hold · {summary.rejected} rejected not-free. Zero new keys in v35. {serverNote}
      </p>

      <div role="group" aria-label="Filter provider lanes by kind" className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`min-h-[44px] rounded-full px-4 py-2 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
              filter === f.id
                ? "bg-fuchsia-600 text-white"
                : "bg-slate-700/70 text-slate-100 hover:bg-slate-600/70"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {lanes.length === 0 ? (
        <p className="mt-4 text-sm text-slate-400">No lanes in this group yet — pick another filter.</p>
      ) : (
        <ul className="mt-4 space-y-3" aria-label={`${lanes.length} provider lanes`}>
          {lanes.map((lane) => {
            const meta = STATUS_META[lane.status];
            return (
              <li key={lane.id} className="galaxy-panel p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-white">{lane.name}</span>
                  <span className="text-xs text-slate-400">{KIND_LABELS[lane.kind]}</span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.classes}`}
                  >
                    <span aria-hidden="true">{meta.icon}</span>
                    {meta.label}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{lane.note}</p>
                <p className="mt-1 text-xs text-slate-400">
                  Fallback: {lane.fallback} · {lane.creditNote}
                  {lane.envName ? (
                    <>
                      {" "}· Vercel env name: <code className="text-cyan-200">{lane.envName}</code>
                    </>
                  ) : null}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      <details className="mt-5 rounded-xl border border-slate-600/50 bg-slate-800/40 p-4">
        <summary className="min-h-[44px] cursor-pointer font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
          🔐 Prior-queue key-paste checklist ({checklist.length} lanes — optional, zero new keys in v35)
        </summary>
        <p className="mt-2 text-sm text-slate-300">
          v35 adds <strong>zero new keys</strong>: keyless AI already runs with nothing to paste.
          This list is only the earlier verified-key queue — the app is fully functional without
          it. Cerebras, AIHubMix and Soniox were removed (trial/card/top-up/metered, not genuinely
          free). Never send a key value in chat. Brave prepay stays $0 with auto-reload off.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
          {checklist.map((c) => (
            <li key={c.envName}>
              <code className="text-cyan-200">{c.envName}</code> — {c.laneName} ({KIND_LABELS[c.kind]})
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          <a
            href="https://vercel.com/ai-open-world/magic-of-ai-api/settings/environment-variables"
            target="_blank" rel="noreferrer"
            className="text-cyan-200 underline focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Open Vercel environment variables (owner sign-in) →
          </a>{" "}
          · <Link href="/search-planet" className="text-cyan-200 underline">Oracle Lantern search planet →</Link>
        </p>
      </details>
    </Card>
  );
}
