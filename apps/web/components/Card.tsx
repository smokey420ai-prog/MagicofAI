import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
  title?: string;
  sub?: string;
  action?: ReactNode;
}

/** Glassmorphic content card used across user + owner surfaces. */
export default function Card({ children, className = "", title, sub, action }: CardProps) {
  return (
    <section className={`glass epic-card p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title && <h2 className="text-lg font-semibold text-white">{title}</h2>}
            {sub && <p className="mt-0.5 text-sm text-slate-400">{sub}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
