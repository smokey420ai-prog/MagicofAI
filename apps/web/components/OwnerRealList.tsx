"use client";

/** Real owner list (epic pass — replaces mock-seeded owner clients):
 *  fetches the live owner endpoint through the proxy, renders real
 *  rows, honest empty state. No demo data, ever. */
import { useEffect, useState } from "react";
import { godGet } from "@/lib/god";

export default function OwnerRealList({ endpoint, title }: { endpoint: string; title: string }) {
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void (async () => {
      const r = await godGet<Record<string, unknown>[]>(endpoint, true);
      if (r.live && Array.isArray(r.data)) setRows(r.data);
      else setError("Backend didn't answer — no figures are shown rather than invented ones.");
    })();
  }, [endpoint]);
  return (
    <div className="space-y-4">
      <h1 className="page-title">{title}</h1>
      {error && <p className="text-sm text-red-300">{error}</p>}
      {rows !== null && rows.length === 0 && (
        <p className="text-sm text-slate-400">Nothing here yet — real records will appear as they are created.</p>
      )}
      <div className="space-y-2">
        {(rows ?? []).map((row, i) => (
          <div key={i} className="galaxy-panel p-4">
            {Object.entries(row).slice(0, 8).map(([k, v]) => (
              <p key={k} className="text-sm text-slate-300">
                <span className="text-slate-500">{k}:</span>{" "}
                {typeof v === "object" ? JSON.stringify(v) : String(v ?? "—")}
              </p>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
