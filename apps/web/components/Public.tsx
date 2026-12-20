import Link from "next/link";
import Logo from "@/components/Logo";
import ShareButton from "@/components/ShareButton";

const LINKS = [
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export function PublicHeader({ animatedLogo = true }: { animatedLogo?: boolean } = {}) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[var(--acol-bg)]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <Logo size="sm" animated={animatedLogo} />
        </Link>
        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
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
        </div>
      </div>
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
            One platform for AI-powered creation — social, studios, marketplace and your avatar companion.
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
        © 2026 Magic of AI · One platform, one codebase, two role-based experiences.
      </div>
    </footer>
  );
}
