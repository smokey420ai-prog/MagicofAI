/** Honest unavailable notice (epic pass: NO DEMOS). Shown only when
 *  the backend didn't answer — no demo/mock figures are ever shown. */
export default function DemoBanner({ what = "the figures on this page" }: { what?: string }) {
  return (
    <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
      <p className="text-sm font-semibold text-amber-200">⚠️ Live data unavailable right now</p>
      <p className="mt-1 text-sm text-slate-300">
        The backend didn&apos;t answer, so {what} aren&apos;t shown — Magic of AI Multiverse never
        displays invented numbers. Refresh in a moment.
      </p>
    </div>
  );
}

/** Neutral notice for a feature whose backend endpoint does not exist yet. */
export function NotConnected({ endpoint, what }: { endpoint: string; what: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-sm font-semibold text-white">🔌 Not connected yet</p>
      <p className="mt-1 text-sm text-slate-400">
        {what} needs the backend endpoint <code className="text-slate-300">{endpoint}</code>,
        which is not implemented yet. Nothing here is live data.
      </p>
    </div>
  );
}
