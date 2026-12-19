"use client";

/* Notifications (Dec 19, 2026 V11 re-audit): real rows from
   GET /v1/notifications. This page previously rendered mock seed
   data; it now shows only the member's actual notifications and
   surfaces errors verbatim. */

import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import {
  getNotifications, markAllNotificationsRead, markNotificationRead,
  type AppNotification,
} from "@/lib/v11";

const ICONS: Record<string, string> = {
  like: "❤️",
  follow: "👤",
  render: "⚡",
  billing: "💳",
  promo: "🛍️",
  system: "🔔",
};

export default function NotificationsPage() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const result = await getNotifications();
    if (result.live && result.data) {
      setItems(result.data.notifications);
      setUnread(result.data.unread);
      setError(null);
    } else {
      setError(result.error || "Could not load notifications.");
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function markAll() {
    const result = await markAllNotificationsRead();
    if (result.live) {
      setItems((ns) => ns.map((n) => ({ ...n, is_read: true })));
      setUnread(0);
    } else {
      setError(result.error || "Could not mark all read.");
    }
  }

  async function markOne(id: string) {
    const result = await markNotificationRead(id);
    if (result.live) {
      setItems((ns) =>
        ns.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnread((u) => Math.max(0, u - 1));
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-sub">{unread} unread</p>
        </div>
        <button onClick={() => void markAll()} className="btn-ghost btn-sm">
          Mark all read
        </button>
      </div>

      {error && (
        <p className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </p>
      )}
      {loading ? (
        <p className="text-sm text-slate-400">Loading notifications…</p>
      ) : items.length === 0 && !error ? (
        <Card className="p-6 text-center text-sm text-slate-400">
          No notifications yet. Likes, follows, finished creations and
          billing updates will appear here.
        </Card>
      ) : (
        <Card className="!p-2">
          <ul className="divide-y divide-white/5">
            {items.map((n) => (
              <li key={n.id} className="flex items-start gap-3 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-lg">
                  {ICONS[n.type] ?? "🔔"}
                </span>
                <button
                  onClick={() => void markOne(n.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  {n.title && (
                    <p className="text-sm font-semibold text-slate-100">
                      {n.title}
                    </p>
                  )}
                  {n.body && (
                    <p className="text-sm text-slate-300">{n.body}</p>
                  )}
                  <p className="mt-1 text-xs text-slate-500">
                    {n.created_at
                      ? new Date(n.created_at).toLocaleString()
                      : ""}
                  </p>
                </button>
                {!n.is_read && (
                  <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-fuchsia-400" />
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
