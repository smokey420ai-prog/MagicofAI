"use client";

import { useState } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import ShareButton from "@/components/ShareButton";
import { APP_VERSION_LABEL } from "@/lib/version";

const LINKS = [
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export function PublicHeader({ animatedLogo = true }: { animatedLogo?: boolean } = {}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[var(--acol-bg)]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <Logo size="sm" animated={animatedLogo} />
        </Link>
        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex" aria-label="Public">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="transition hover:text-white">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ShareButton label="Share" />
          <Link href="/sign-in" className="btn-ghost btn-sm hidden sm:inline-flex">
            Sign in
          </Link>
          <Link href="/register" className="btn-primary btn-sm">
            Start free trial
          </Link>
          <button
            type="button"
            className="btn-ghost btn-sm min-h-[48px] min-w-[48px] md:hidden"
            aria-expanded={menuOpen}
            aria-controls="public-mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav
          id="public-mobile-menu"
          aria-label="Public mobile"
          className="border-t border-white/10 px-4 pb-4 pt-2 md:hidden"
        >
          <ul className="space-y-1">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="flex min-h-[48px] items-center rounded-xl px-3 text-base font-medium text-slate-200 hover:bg-white/5 hover:text-white"
                  onClick={() => setMenuOpen(false)}
                >
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/sign-in"
                className="flex min-h-[48px] items-center rounded-xl px-3 text-base font-medium text-slate-200 hover:bg-white/5 hover:text-white"
                onClick={() => setMenuOpen(false)}
              >
                Sign in
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-white/10 bg-black/30">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div>
          <Logo size="sm" animated={false} />
          <p className="mt-2 text-sm text-slate-400">
            24 studios, 154 AI makers, companions, TV &amp; movie makers, crypto agents
            (paper trading) and talk-to-talk with your avatar assistant — one galaxy-themed platform.
          </p>
          <div className="mt-4">
            <ShareButton menuAlign="left" />
          </div>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Product</p>
          <ul className="space-y-2 text-sm text-slate-300">
            <li><Link href="/features" className="hover:text-white">Features</Link></li>
            <li><Link href="/pricing" className="hover:text-white">Pricing</Link></li>
            <li><Link href="/faq" className="hover:text-white">FAQ</Link></li>
            <li><Link href="/update" className="hover:text-white">Seeing old version? Tap to force update</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Company</p>
          <ul className="space-y-2 text-sm text-slate-300">
            <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
            <li><Link href="/sign-in" className="hover:text-white">Sign in</Link></li>
            <li><Link href="/register" className="hover:text-white">Register</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Legal</p>
          <ul className="space-y-2 text-sm text-slate-300">
            <li><Link href="/legal/privacy" className="hover:text-white">Privacy Policy</Link></li>
            <li><Link href="/legal/terms" className="hover:text-white">Terms of Service</Link></li>
            <li><Link href="/legal/refunds" className="hover:text-white">No-Refunds Policy</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t divider py-5 text-center text-xs text-slate-500">
        © 2026 Magic of AI Multiverse · 24 studios · 154 AI makers · companions · TV &amp; movie makers · talk-to-talk
        <span className="mt-1 block text-slate-400">{APP_VERSION_LABEL} · 200,614 app/tool planets run inside · 49,539 directory tools launch out · 80 skills · 80,000 TV Cartoon Planets</span>
      </div>
    </footer>
  );
}
