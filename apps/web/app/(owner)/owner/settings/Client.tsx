"use client";
/** Owner Platform Settings — real system_settings rows from
 * GET /owner/settings; editing an existing row PUTs
 * /owner/settings/{key} (endpoint already existed; Cycle 2 Dec 20
 * 2026 wires it and removes the demo save button + invented
 * brand/price inputs — pricing/trial stay in Stripe/plans, never
 * edited here). Only existing keys are editable; no new keys. */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { godGet, godPut } from "@/lib/god";
interface Setting { key: string; value: unknown; description?: string | null; updated_at: string; }
function display(v: unknown): string {
  return typeof v === "string" ? v : JSON.stringify(v);
}
export default function SettingsClient() {
  const [rows, setRows] = useState<Setting[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState(""); const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await godGet<Setting[]>("owner/settings", true);
    if (r.live && Array.isArray(r.data)) {
      setRows(r.data);
      setDrafts(Object.fromEntries(r.data.map((s) => [s.key, display(s.value)])));
    } else setError("Backend didn't answer — real settings can't load. No demo settings are shown.");
  }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async (s: Setting) => {
    const raw = drafts[s.key] ?? "";
    let value: unknown = raw;
    if (typeof s.value !== "string") {
      try { value = JSON.parse(raw); }
      catch { setError(`"${s.key}" must stay valid JSON (it is not a plain text setting).`); return; }
    }
    setBusy(s.key); setSaved("");
    const r = await godPut<Setting>(`owner/settings/${encodeURIComponent(s.key)}`,
      { value, description: s.description ?? null }, true);
    setBusy(null);
    if (r.live && r.data) {
      setRows((xs) => (xs ?? []).map((x) => (x.key === s.key ? (r.data as Setting) : x)));
      setSaved(`Saved ${s.key} to the backend.`);
    } else setError(`Setting didn't save (${r.error ?? r.status ?? "unreachable"}).`);
  };
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="page-title">Platform Settings</h1>
        <p className="page-sub">Real system settings from the backend — edits save immediately.
          Pricing &amp; trial live in Stripe/plans and are not edited here.</p></div>
      {error && <p className="text-sm text-red-300" role="alert">{error}</p>}
      {saved && <p className="text-sm text-emerald-300" role="status">{saved}</p>}
      {rows === null && !error && <p className="text-sm text-slate-400">Loading real settings…</p>}
      {rows !== null && rows.length === 0 && <p className="text-sm text-slate-400">No system settings rows exist yet.</p>}
      {(rows ?? []).map((s) => (
        <Card key={s.key} title={s.key} sub={s.description ?? `Updated ${s.updated_at?.slice(0, 10)}`}>
          <div className="flex flex-wrap items-center gap-3">
            <input className="input min-w-0 flex-1" value={drafts[s.key] ?? ""}
              onChange={(e) => setDrafts((d) => ({ ...d, [s.key]: e.target.value }))}
              aria-label={`Value for ${s.key}`} />
            <button disabled={busy === s.key || drafts[s.key] === display(s.value)}
              onClick={() => void save(s)} className="btn-primary btn-sm disabled:opacity-50">
              {busy === s.key ? "Saving…" : "Save"}
            </button>
          </div>
        </Card>
      ))}
      <Card title="Integrations" sub="Live status lives in KeyForge — presence/health only, never values">
        <div className="flex flex-wrap gap-3">
          <Link href="/owner/keyforge" className="btn-ghost btn-sm">Open KeyForge →</Link>
          <Link href="/owner/flags" className="btn-ghost btn-sm">Feature flags →</Link>
          <Link href="/owner/approvals" className="btn-ghost btn-sm">Approval board →</Link>
        </div>
      </Card>
    </div>
  );
}
