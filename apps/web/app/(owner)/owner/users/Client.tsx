"use client";

import { useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";
import DataTable from "@/components/DataTable";
import { godGet } from "@/lib/god";

interface RealUser {
  id: string;
  email: string;
  username?: string | null;
  name?: string | null;
  display_name?: string | null;
  role: string;
  is_active: boolean;
  trial_ends_at?: string | null;
  created_at: string;
}

const AVATAR_COLORS = ["#7c3aed", "#0891b2", "#059669", "#d97706", "#db2777", "#4f46e5"];

function initialsFor(u: RealUser): string {
  const base = (u.display_name || u.name || u.email || "?").trim();
  const parts = base.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

function colorFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

function dateOnly(iso: string): string {
  return iso ? iso.slice(0, 10) : "—";
}

/**
 * Owner Users — real platform users from GET /owner/users via the
 * signed-in backend proxy. No mock users, no invented totals: the
 * count shown is the count returned by the backend. When the
 * backend is unreachable the page says so instead of showing
 * demo users as if they were real.
 */
export default function UsersPage() {
  const [users, setUsers] = useState<RealUser[] | null>(null);
  const [state, setState] = useState<"loading" | "live" | "down">("loading");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await godGet<RealUser[]>("owner/users", true);
      if (cancelled) return;
      if (r.live && Array.isArray(r.data)) {
        setUsers(r.data);
        setState("live");
      } else {
        setState("down");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const rows = useMemo(() => {
    if (!users) return [];
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (roleFilter === "all" || u.role === roleFilter) &&
        (!q ||
          (u.name || "").toLowerCase().includes(q) ||
          (u.display_name || "").toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q))
    );
  }, [users, query, roleFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Users</h1>
        <p className="page-sub">
          {state === "live" && users !== null
            ? `${rows.length} shown · ${users.length} total registered`
            : "Customer management — list, roles & account status"}
        </p>
      </div>

      {state === "loading" && (
        <Card>
          <p className="text-sm text-slate-400">Loading platform users…</p>
        </Card>
      )}

      {state === "down" && (
        <Card>
          <p className="text-sm font-semibold text-white">Users couldn&apos;t be loaded</p>
          <p className="mt-1 text-sm text-slate-400">
            The backend isn&apos;t reachable right now, so no user list is shown
            rather than demo users. Please try again in a moment.
          </p>
        </Card>
      )}

      {state === "live" && (
        <Card>
          <div className="mb-4 flex flex-wrap gap-3">
            <input
              className="input max-w-xs"
              placeholder="Search name or email…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              className="input max-w-[180px]"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="all">All roles</option>
              <option value="owner">Owner</option>
              <option value="user">User</option>
            </select>
          </div>
          <DataTable
            columns={[
              {
                key: "name",
                label: "User",
                render: (r: RealUser) => (
                  <span className="flex items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-bold text-white"
                      style={{ background: colorFor(r.id) }}
                    >
                      {initialsFor(r)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-white">
                        {r.display_name || r.name || r.email}
                      </span>
                      <span className="block truncate text-xs text-slate-400">{r.email}</span>
                    </span>
                  </span>
                ),
              },
              {
                key: "role",
                label: "Role",
                render: (r: RealUser) => (
                  <span className={`badge capitalize ${r.role === "owner" ? "badge-amber" : ""}`}>
                    {r.role}
                  </span>
                ),
              },
              {
                key: "status",
                label: "Status",
                render: (r: RealUser) => (
                  <span className={`badge capitalize ${r.is_active ? "badge-green" : "badge-red"}`}>
                    {r.is_active ? "active" : "suspended"}
                  </span>
                ),
              },
              { key: "joined", label: "Joined", render: (r: RealUser) => dateOnly(r.created_at) },
              {
                key: "trial",
                label: "Trial ends",
                render: (r: RealUser) => (r.trial_ends_at ? dateOnly(r.trial_ends_at) : "—"),
              },
            ]}
            rows={rows}
            rowKey={(r: RealUser) => r.id}
            emptyText="No users match your filters."
          />
        </Card>
      )}
    </div>
  );
}
