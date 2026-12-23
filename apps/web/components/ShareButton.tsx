"use client";

/* Share Magic of AI Multiverse button (Dec 19, 2026).
 * Mobile: native Web Share API sheet (every app on the phone).
 * Fallback: menu with Facebook, X, WhatsApp, Telegram, Reddit,
 * LinkedIn, Pinterest, email, and copy link. Used in the public
 * header/footer, landing hero, signed-in top bar + sidebar, and on
 * social posts/creations (pass url/text/title for those). */

import { useEffect, useRef, useState } from "react";
import { APP_URL, SHARE_TEXT, SHARE_TITLE, shareTargets } from "@/lib/share";

export default function ShareButton({
  url = APP_URL,
  text = SHARE_TEXT,
  title = SHARE_TITLE,
  label = "Share Magic of AI Multiverse",
  className = "btn-ghost btn-sm",
  menuAlign = "right",
}: {
  url?: string;
  text?: string;
  title?: string;
  label?: string;
  className?: string;
  menuAlign?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  async function onShare() {
    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    if (nav && "share" in nav) {
      try {
        await nav.share({ title, text, url });
        return;
      } catch {
        /* user dismissed or share failed — fall through to the menu */
      }
    }
    setOpen((v) => !v);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — the link is shown in the menu */
    }
  }

  return (
    <div ref={ref} className="relative inline-block">
      <button type="button" onClick={onShare} className={className} aria-haspopup="menu" aria-expanded={open}>
        🔗 {label}
      </button>
      {open && (
        <div
          role="menu"
          className={`absolute ${menuAlign === "right" ? "right-0" : "left-0"} top-full z-50 mt-2 w-60 rounded-2xl border border-white/10 bg-[var(--acol-surface)] p-2 shadow-2xl`}
        >
          <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Share to
          </p>
          {shareTargets(url, text, title).map((t) => (
            <a
              key={t.platform}
              href={t.href}
              target={t.platform === "email" ? undefined : "_blank"}
              rel="noopener noreferrer"
              className="navlink"
              onClick={() => setOpen(false)}
            >
              <span>{t.icon}</span> {t.label}
            </a>
          ))}
          <div className="mt-1 border-t divider pt-1">
            <button type="button" onClick={copyLink} className="navlink w-full text-left">
              <span>📋</span> {copied ? "Link copied!" : "Copy link"}
            </button>
            <p className="break-all px-3 py-1.5 text-[11px] text-slate-500">{url}</p>
          </div>
        </div>
      )}
    </div>
  );
}
