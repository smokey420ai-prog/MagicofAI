"use client";
/** Owner Moderation — real queue GET /owner/moderation; Keep=PATCH dismissed,
 * Remove=PATCH resolved+action remove (backend hides post/deletes comment,
 * audit-logged). Cycle 2 Dec 20 2026: replaces orphaned mock-seeded client. */
import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import EmptyState from "@/components/EmptyState";
import { godGet, godPatch } from "@/lib/god";
interface Item { id: string; target_type: string; target_id: string; reason: string;
  reporter?: string | null; severity?: string | null; status: string; created_at: string; }
export default function ModerationClient() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await godGet<Item[]>("owner/moderation", true);
    if (r.live && Array.isArray(r.data)) setItems(r.data);
    else setError("Backend didn't answer — the real queue can't load. No demo items are shown.");
  }, []);
  useEffect(() => { void load(); }, [load]);
  const decide = async (item: Item, keep: boolean) => {
    setBusy(item.id);
    const r = await godPatch<Item>(`owner/moderation/${item.id}`,
      keep ? { status: "dismissed" } : { status: "resolved", action: "remove" }, true);
    setBusy(null);
    if (r.live && r.data) setItems((xs) => (xs ?? []).map((x) => (x.id === item.id ? (r.data as Item) : x)));
    else setError(`Decision didn't save (${r.error ?? r.status ?? "unreachable"}). Try again.`);
  };
  const pending = (items ?? []).filter((i) => i.status === "open" || i.status === "pending");
  const reviewed = (items ?? []).filter((i) => i.status !== "open" && i.status !== "pending");
  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Moderation Queue</h1>
        <p className="page-sub">Real user reports + appeals awaiting review · {pending.length} pending</p></div>
      {error && <p className="text-sm text-red-300" role="alert">{error}</p>}
      {items === null && !error && <p className="text-sm text-slate-400">Loading the real queue…</p>}
      {items !== null && pending.length === 0 ? (
        <EmptyState icon="🛡️" title="Queue clear" sub="No open reports. New reports and appeals land here automatically." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {pending.map((m) => (
            <Card key={m.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-white">{m.target_type}: {m.target_id}</p>
                  <p className="mt-1 text-sm text-slate-400">{m.reason}</p>
                  <p className="mt-2 text-xs text-slate-500">Reporter: {m.reporter ?? "—"} · {m.created_at?.slice(0, 16).replace("T", " ")}</p>
                </div>
                {m.severity && <span className={`badge shrink-0 ${m.severity === "High" ? "badge-red" : "badge-amber"}`}>{m.severity}</span>}
              </div>
              <div className="mt-4 flex gap-2 border-t divider pt-4">
                <button disabled={busy === m.id} onClick={() => void decide(m, true)} className="btn-ghost btn-sm flex-1">✓ Keep (dismiss report)</button>
                <button disabled={busy === m.id} onClick={() => void decide(m, false)}
                  className="btn-sm flex-1 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-1.5 text-sm font-medium text-red-300 hover:bg-red-400/20">✕ Remove content</button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {reviewed.length > 0 && (
        <Card title="Reviewed" sub="Decisions recorded by the backend">
          <ul className="space-y-2 text-sm">
            {reviewed.slice(0, 20).map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 text-slate-300">
                <span className="truncate">{i.target_type}: {i.target_id} — {i.reason}</span>
                <span className={`badge shrink-0 ${i.status === "dismissed" ? "badge-green" : "badge-red"}`}>{i.status}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
