"use client";

import { useState } from "react";
import Card from "@/components/Card";
import { flags as seed } from "@/lib/mock";

export default function FlagsPage() {
  const [flags, setFlags] = useState(seed);

  const toggle = (id: string) =>
    setFlags((fs) => fs.map((f) => (f.id === id ? { ...f, on: !f.on } : f)));

  const onCount = flags.filter((f) => f.on).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">Feature Flags</h1>
        <p className="page-sub">Roll out safely — kill switches for every major surface · {onCount}/{flags.length} on</p>
      </div>

      <Card className="!p-2">
        <ul className="divide-y divide-white/5">
          {flags.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-semibold text-white">
                  <span>{f.on ? "🚩" : "🏳️"}</span> {f.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500">{f.desc}</p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-600">{f.id}</p>
              </div>
              <button
                onClick={() => toggle(f.id)}
                role="switch"
                aria-checked={f.on}
                aria-label={f.name}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-[background-color] ${
                  f.on ? "bg-gradient-to-r from-violet-600 to-fuchsia-600" : "bg-white/10"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-[left] duration-200 ${
                    f.on ? "left-[22px]" : "left-0.5"
                  }`}
                />
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <p className="text-xs text-slate-500">
        Flag changes apply to the mock layer instantly; production propagates via the rollout pipeline with approval gates.
      </p>
    </div>
  );
}
