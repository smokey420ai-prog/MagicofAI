import Card from "./Card";

/* Generic renderer for live backend JSON whose exact shape the
   web app does not hardcode. Scalars become stat cards, arrays
   of objects become tables, anything else a readable dump.
   Used by owner pages when the backend actually answers. */

function fmt(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return v.toLocaleString("en-US");
  if (typeof v === "string") return v;
  return JSON.stringify(v);
}

function isScalar(v: unknown): boolean {
  return v === null || ["string", "number", "boolean"].includes(typeof v);
}

function labelize(key: string): string {
  return key.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function LiveDataPanel({
  endpoint,
  title,
  data,
}: {
  endpoint: string;
  title: string;
  data: unknown;
}) {
  const obj = (data ?? {}) as Record<string, unknown>;
  const scalars = Object.entries(obj).filter(([, v]) => isScalar(v));
  const arrays = Object.entries(obj).filter(
    ([, v]) => Array.isArray(v) && v.length > 0 && typeof v[0] === "object"
  );
  const rest = Object.entries(obj).filter(
    ([, v]) => !isScalar(v) && !(Array.isArray(v) && v.length > 0 && typeof v[0] === "object")
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/[0.06] p-4">
        <p className="text-sm font-semibold text-emerald-200">✅ Live data — {title}</p>
        <p className="mt-1 text-sm text-slate-300">
          Served by the backend endpoint <code className="text-slate-200">{endpoint}</code>.
          These are real records from the database, not demo figures.
        </p>
      </div>

      {scalars.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {scalars.map(([k, v]) => (
            <Card key={k} className="!p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {labelize(k)}
              </p>
              <p className="mt-2 break-words text-xl font-bold text-white">{fmt(v)}</p>
            </Card>
          ))}
        </div>
      )}

      {arrays.map(([k, v]) => {
        const rows = v as Record<string, unknown>[];
        const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r)))).filter(
          (c) => rows.some((r) => isScalar(r[c]))
        );
        return (
          <Card key={k} title={labelize(k)} sub={`${rows.length} row${rows.length === 1 ? "" : "s"}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-500">
                    {cols.map((c) => (
                      <th key={c} className="pb-2 pr-4 font-semibold">
                        {labelize(c)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 50).map((r, i) => (
                    <tr key={i} className="border-b border-white/5 text-slate-300">
                      {cols.map((c) => (
                        <td key={c} className="max-w-[240px] truncate py-2 pr-4">
                          {fmt(r[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 50 && (
              <p className="mt-2 text-xs text-slate-500">Showing 50 of {rows.length} rows.</p>
            )}
          </Card>
        );
      })}

      {rest.length > 0 && (
        <Card title="Details" sub="Additional fields returned by the endpoint">
          <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs text-slate-300">
            {JSON.stringify(Object.fromEntries(rest), null, 2)}
          </pre>
        </Card>
      )}

      {scalars.length === 0 && arrays.length === 0 && rest.length === 0 && (
        <Card title="No records" sub="The endpoint returned an empty result">
          <pre className="overflow-x-auto text-xs text-slate-400">{JSON.stringify(data, null, 2)}</pre>
        </Card>
      )}
    </div>
  );
}
