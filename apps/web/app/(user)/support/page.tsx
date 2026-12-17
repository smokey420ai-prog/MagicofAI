"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import Card from "@/components/Card";
import { godGet } from "@/lib/god";

interface Ticket {
  id: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
}

/**
 * Support — lists the signed-in user's real support tickets
 * (GET /v1/support/tickets via the signed-in backend proxy).
 * The owner sees every ticket; regular users see only their own
 * (enforced server-side). Nothing is faked: unsigned visitors and
 * unreachable backends get an honest state, never invented rows.
 */
export default function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [state, setState] = useState<"loading" | "live" | "signin" | "down">("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await godGet<Ticket[]>("v1/support/tickets", true);
      if (cancelled) return;
      if (r.live && Array.isArray(r.data)) {
        setTickets(r.data);
        setState("live");
      } else if (r.status === 401) {
        setState("signin");
      } else {
        setState("down");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="page-title text-center">Support</h1>
        <p className="mt-2 text-center text-slate-400">
          Help, tickets &amp; contact — included on every plan.
        </p>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/contact" className="btn-primary px-6 py-2.5">Contact us</Link>
          <Link href="/faq" className="btn-ghost px-6 py-2.5">FAQ</Link>
        </div>

        <Card className="mt-8">
          <h2 className="font-semibold text-white">Your tickets</h2>
          {state === "loading" && (
            <p className="mt-3 text-sm text-slate-400">Loading your tickets…</p>
          )}
          {state === "signin" && (
            <p className="mt-3 text-sm text-slate-400">
              Sign in to see your support tickets — or{" "}
              <Link href="/contact" className="text-fuchsia-300 underline">contact us</Link>{" "}
              and we&apos;ll help from there.
            </p>
          )}
          {state === "down" && (
            <p className="mt-3 text-sm text-slate-400">
              The support backend isn&apos;t reachable right now — your tickets
              couldn&apos;t be loaded. Please try again in a moment.
            </p>
          )}
          {state === "live" && tickets !== null && tickets.length === 0 && (
            <p className="mt-3 text-sm text-slate-400">
              No tickets yet. Send your first message from the{" "}
              <Link href="/contact" className="text-fuchsia-300 underline">Contact page</Link>.
            </p>
          )}
          {state === "live" && tickets !== null && tickets.length > 0 && (
            <ul className="mt-4 space-y-3">
              {tickets.map((t) => (
                <li key={t.id} className="glass flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{t.subject}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {t.category} · {t.priority} priority
                    </p>
                  </div>
                  <span className="badge shrink-0 capitalize">{t.status}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </main>
      <PublicFooter />
    </>
  );
}
