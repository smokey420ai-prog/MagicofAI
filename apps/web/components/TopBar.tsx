"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { initialsBg } from "@/lib/avatar";
import Logo from "@/components/Logo";
import ProBadge from "@/components/ProBadge";
import ShareButton from "@/components/ShareButton";
import { clearRuntimeCacheOnLogout } from "@/components/ServiceWorkerRegister";

interface TopBarProps {
  title: string;
  userName: string;
  userEmail: string;
  initials: string;
  role: "user" | "owner";
  view: "user" | "owner";
}

/** Top bar with role switcher (owner only) and account menu. */
export default function TopBar({ title, userName, userEmail, initials, role, view }: TopBarProps) {
  const router = useRouter();
  const [switching, setSwitching] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Account menu: click/tap + keyboard (Escape closes, focus returns).
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [menuOpen]);

  const switchView = async (nextView: "user" | "owner") => {
    setSwitching(true);
    try {
      await fetch("/api/auth/view", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ view: nextView }),
      });
      router.push(nextView === "owner" ? "/owner" : "/home");
      router.refresh();
    } finally {
      setSwitching(false);
    }
  };

  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-white/10 bg-[var(--acol-bg)]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={view === "owner" ? "/owner" : "/home"} className="flex min-w-0 items-center gap-2">
            {/* Animated wizard logo; the live wordmark hides on the
                smallest screens (the wizard mark stays as the icon). */}
            <Logo size="sm" className="[&_.logo-word]:hidden [&_.logo-word]:sm:inline" />
          </Link>
          <span className="hidden text-sm text-slate-500 md:block">/</span>
          <span className="hidden truncate text-sm text-slate-300 md:block">{title}</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden sm:inline-block">
            <ShareButton label="Share" />
          </span>
          <ProBadge />

          {role === "owner" && (
            <div className="flex rounded-xl border border-white/10 bg-white/5 p-1" title="Switch experience">
              {(["user", "owner"] as const).map((v) => (
                <button
                  key={v}
                  disabled={switching}
                  onClick={() => switchView(v)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    view === v ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {v === "owner" ? "🛰 Owner" : "👤 User"}
                </button>
              ))}
            </div>
          )}

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls="account-menu"
              aria-label={`Account menu for ${userName}`}
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white"
                style={{ background: initialsBg(initials) }}
              >
                {initials}
              </span>
              <span className="hidden max-w-28 truncate text-sm font-medium text-slate-200 sm:block">{userName}</span>
            </button>
            {menuOpen && (
            <div id="account-menu" role="menu" className="absolute right-0 top-full z-40 mt-2 w-60 rounded-2xl border border-white/10 bg-[var(--acol-surface)] p-2 shadow-2xl">
              <div className="px-3 py-2">
                <p className="truncate text-sm font-semibold text-white">{userName}</p>
                <p className="truncate text-xs text-slate-400">{userEmail}</p>
                <p className="mt-1">
                  <span className="badge badge-violet capitalize">{role}</span>
                </p>
              </div>
              <div className="border-t divider pt-1">
                <div className="px-2 py-1 sm:hidden">
                  <ShareButton />
                </div>
                <Link href="/profile" role="menuitem" className="navlink" onClick={() => setMenuOpen(false)}>
                  <span>👤</span> Profile
                </Link>
                <Link href="/settings" role="menuitem" className="navlink" onClick={() => setMenuOpen(false)}>
                  <span>⚙️</span> Settings
                </Link>
                <a
                  href="/api/auth/logout"
                  role="menuitem"
                  className="navlink text-red-300 hover:text-red-200"
                  onClick={(e) => {
                    e.preventDefault();
                    void clearRuntimeCacheOnLogout().finally(() => {
                      window.location.href = "/api/auth/logout";
                    });
                  }}
                >
                  <span>🚪</span> Sign out
                </a>
              </div>
            </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
