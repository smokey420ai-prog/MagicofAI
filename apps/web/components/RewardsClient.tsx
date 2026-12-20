"use client";
import { useEffect, useState } from "react";
import { godGet } from "@/lib/god";

export default function RewardsClient() {
  const [credits, setCredits] = useState<number | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    void (async () => {
      const c = await godGet<{ balance?: number }>("v1/credits", true);
      if (c.live && c.data) setCredits(c.data.balance ?? null);
      const u = await godGet<{ total?: number }>("v1/universe?limit=1", true);
      if (u.live && u.data) setTotal(u.data.total ?? null);
    })();
  }, []);
  const level = total === null ? "…" : total >= 100 ? "Galaxy Legend" : total >= 50 ? "Star Creator" : total >= 20 ? "Nebula Maker" : total >= 5 ? "Rising Star" : "New Explorer";
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="galaxy-panel p-5"><p className="text-xs text-slate-400">Credit balance</p>
        <p className="text-3xl font-bold text-white">{credits ?? "…"}</p></div>
      <div className="galaxy-panel p-5"><p className="text-xs text-slate-400">Creations in Universe</p>
        <p className="text-3xl font-bold text-white">{total ?? "…"}</p></div>
      <div className="galaxy-panel p-5"><p className="text-xs text-slate-400">Creator level</p>
        <p className="text-3xl font-bold text-white">{level}</p></div>
      <a href="/create" className="btn-primary">Create something</a>
      <a href="/credits" className="btn-ghost">Buy credits</a>
    </div>
  );
}
