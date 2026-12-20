"use client";
/** Owner Feature Flags — real GET /owner/flags; toggle PATCHes
 * /owner/flags/{key} and only reflects the confirmed save.
 * Cycle 2 Dec 20 2026: replaces orphaned mock-seeded client. */
import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import { godGet, godPatch } from "@/lib/god";
interface Flag { key: string; enabled: boolean; rollout_percentage: number;
  description?: string | null; updated_at: string; }
export default function FlagsClient() {
  const [flags, setFlags] = useState<Flag[] | null>(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await godGet<Flag[]>("owner/flags", true);
    if (r.live && Array.isArray(r.data)) setFlags(r.data);
    else setError("Backend didn't answer — real flags can't load. No demo flags are shown.");
  }, []);
  useEffect(() => { void load(); }, [load]);
  const toggle = async (f: Flag) => {
    setBusy(f.key);
    const r = await godPatch<Flag>(`owner/flags/${encodeURIComponent(f.key)}`, { enabled: !f.enabled }, true);
    setBusy(null);
    if (r.live && r.data) setFlags((xs) => (xs ?? []).map((x) => (x.key === f.key ? (r.data as Flag) : x)));
    else setError(`Flag didn't save (${r.error ?? r.status ?? "unreachable"}). Left unchanged.`);
  };
  const onCount = (flags ?? []).filter((f) => f.enabled).length;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="page-title">Feature Flags</h1>
        <p className="page-sub">Real kill switches from the backend · {onCount}/{(flags ?? []).length} on</p></div>
      {error && <p className="text-sm text-red-300" role="alert">{error}</p>}
      {flags === null && !error && <p className="text-sm text-slate-400">Loading real flags…</p>}
      {flags !== null && flags.length === 0 && <p className="text-sm text-slate-400">No feature flags exist in the database yet.</p>}
      {(flags ?? []).length > 0 && (
        <Card className="!p-2"><ul className="divide-y divide-white/5">
          {(flags ?? []).map((f) => (
            <li key={f.key} className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-semibold text-white"><span>{f.enabled ? "🚩" : "🏳️"}</span> {f.key}</p>
                {f.description && <p className="mt-0.5 truncate text-xs text-slate-500">{f.description}</p>}
                <p className="mt-0.5 font-mono text-[11px] text-slate-600">rollout {f.rollout_percentage}% · updated {f.updated_at?.slice(0, 10)}</p>
              </div>
              <button disabled={busy === f.key} onClick={() => void toggle(f)} role="switch" aria-checked={f.enabled} aria-label={f.key}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-[background-color] ${f.enabled ? "bg-gradient-to-r from-violet-600 to-fuchsia-600" : "bg-white/10"}`}>
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-[left] duration-200 ${f.enabled ? "left-[22px]" : "left-0.5"}`} />
              </button>
            </li>
          ))}
        </ul></Card>
      )}
      <p className="text-xs text-slate-500">Toggles save to the backend immediately; the switch only moves once the save is confirmed.</p>
    </div>
  );
}
