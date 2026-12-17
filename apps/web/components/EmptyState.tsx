import type { ReactNode } from "react";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  sub?: string;
  action?: ReactNode;
}

export default function EmptyState({ icon, title, sub, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 text-center">
      {icon && <div className="mb-4 text-4xl opacity-80">{icon}</div>}
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      {sub && <p className="mt-1 max-w-sm text-sm text-slate-400">{sub}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
