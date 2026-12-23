export default function BackendUnavailable({ what }: { what: string }) {
  return (
    <div className="galaxy-panel p-6">
      <h2 className="font-bold text-white">{what} unavailable right now</h2>
      <p className="mt-1 text-sm text-slate-400">
        The backend didn&apos;t answer, so no figures are shown — Magic of AI Multiverse never
        displays invented numbers. Refresh in a moment.
      </p>
    </div>
  );
}
