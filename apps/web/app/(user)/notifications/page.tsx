"use client";

import { useState } from "react";
import Card from "@/components/Card";
import { notifications as seed } from "@/lib/mock";

const ICONS: Record<string, string> = {
  heart: "❤️",
  user: "👤",
  zap: "⚡",
  bag: "🛍️",
  card: "💳",
};

export default function NotificationsPage() {
  const [items, setItems] = useState(seed);
  const unread = items.filter((n) => n.unread).length;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-sub">{unread} unread</p>
        </div>
        <button
          onClick={() => setItems((ns) => ns.map((n) => ({ ...n, unread: false })))}
          className="btn-ghost btn-sm"
        >
          Mark all read
        </button>
      </div>

      <Card className="!p-2">
        <ul className="divide-y divide-white/5">
          {items.map((n) => (
            <li key={n.id} className="flex items-start gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-lg">
                {ICONS[n.icon] ?? "🔔"}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className="text-sm text-slate-200"
                  dangerouslySetInnerHTML={{ __html: n.text }}
                />
                <p className="mt-1 text-xs text-slate-500">{n.time} ago</p>
              </div>
              {n.unread && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-fuchsia-400" />}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
