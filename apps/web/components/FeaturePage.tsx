import type { ReactNode } from "react";
import Link from "next/link";
import { NotConnected } from "./DemoBanner";
import TierGate from "./TierGate";
import type { FeatureKey } from "@/lib/tiers";

/**
 * Shared shell for §54 navigation pages that do not yet have a
 * dedicated backend. Every page built on this shell states its
 * connection status honestly — a shell is never presented as a
 * working feature.
 */

export type FeatureStatus =
  | { kind: "live"; detail: string }
  | { kind: "demo"; detail: string }
  | { kind: "not-connected"; endpoint: string; detail: string }
  | { kind: "planned"; detail: string };

export default function FeaturePage({
  icon,
  title,
  sub,
  status,
  tierFeature,
  tierFeatureName,
  children,
  links,
}: {
  icon: string;
  title: string;
  sub: string;
  status: FeatureStatus;
  /** Creator-only feature key — Starter users see an upgrade prompt instead. */
  tierFeature?: FeatureKey;
  tierFeatureName?: string;
  children?: ReactNode;
  links?: { href: string; label: string; primary?: boolean }[];
}) {
  const body = (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">
          {icon} {title}
        </h1>
        <p className="page-sub">{sub}</p>
      </div>

      {status.kind === "not-connected" && (
        <NotConnected endpoint={status.endpoint} what={`${title} — ${status.detail}`} />
      )}
      {status.kind === "planned" && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-sm font-semibold text-white">🗓️ Planned — not built yet</p>
          <p className="mt-1 text-sm text-slate-400">{status.detail}</p>
        </div>
      )}
      {status.kind === "demo" && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
          <p className="text-sm font-semibold text-amber-200">⚠️ Demo — simulated, not live</p>
          <p className="mt-1 text-sm text-slate-300">{status.detail}</p>
        </div>
      )}
      {status.kind === "live" && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/[0.06] p-4">
          <p className="text-sm font-semibold text-emerald-200">✅ Connected</p>
          <p className="mt-1 text-sm text-slate-300">{status.detail}</p>
        </div>
      )}

      {children}

      {links && links.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={l.primary ? "btn-primary" : "btn-ghost"}>
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );

  if (tierFeature && tierFeatureName) {
    return <TierGate feature={tierFeature} featureName={tierFeatureName}>{body}</TierGate>;
  }
  return body;
}
