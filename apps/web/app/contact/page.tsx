"use client";

import { useState } from "react";
import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/Public";
import Card from "@/components/Card";
import { godPost } from "@/lib/god";

/**
 * Contact — sends a real support ticket (POST /v1/support/tickets
 * via the signed-in backend proxy). Nothing is faked: an unsigned
 * visitor is asked to sign in first (tickets are tied to an
 * account), and a backend failure shows an honest error instead of
 * a fake "Message received".
 */
export default function ContactPage() {
  const [sent, setSent] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("General question");
  const [msg, setMsg] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFailed(false);
    setNeedsSignIn(false);
    setBusy(true);
    const r = await godPost<{ id: string }>(
      "v1/support/tickets",
      {
        subject: `[${topic}] ${name}`,
        body: `${msg}\n\n— ${name} (${email})`,
        category: topic.toLowerCase().replace(/[^a-z]+/g, "_") || "general",
        priority: "normal",
      },
      true
    );
    setBusy(false);
    if (r.live) {
      setSent(true);
      return;
    }
    if (r.status === 401) {
      setNeedsSignIn(true);
      return;
    }
    setFailed(true);
  }

  return (
    <>
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <h1 className="page-title text-center">Contact</h1>
        <p className="mt-2 text-center text-slate-400">
          Questions, feedback, or partnership ideas — messages are saved as
          support tickets and reviewed by the owner.
        </p>
        <Card className="mt-10">
          {sent ? (
            <div className="py-8 text-center">
              <p className="text-4xl">📨</p>
              <h2 className="mt-3 font-semibold text-white">Message received</h2>
              <p className="mt-1 text-sm text-slate-400">
                Thanks for reaching out — your message is saved as a support
                ticket. You can follow it on the{" "}
                <Link href="/support" className="text-fuchsia-300 underline">
                  Support page
                </Link>
                .
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="name">Name</label>
                  <input id="name" required value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Nova Reyes" />
                </div>
                <div>
                  <label className="label" htmlFor="email">Email</label>
                  <input id="email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" placeholder="you@example.com" />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="topic">Topic</label>
                <select id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} className="input">
                  <option>General question</option>
                  <option>Billing</option>
                  <option>Marketplace</option>
                  <option>Partnership</option>
                  <option>Press</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="msg">Message</label>
                <textarea id="msg" required rows={5} value={msg} onChange={(e) => setMsg(e.target.value)} className="input" placeholder="How can we help?" />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full">
                {busy ? "Sending…" : "Send message"}
              </button>
              {needsSignIn && (
                <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-center text-sm text-amber-200">
                  Messages are tied to your account — please{" "}
                  <Link href="/sign-in" className="font-medium underline">
                    sign in
                  </Link>{" "}
                  first, then send your message.
                </p>
              )}
              {failed && (
                <p className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-center text-sm text-red-300">
                  Couldn&apos;t send your message — the backend isn&apos;t reachable right
                  now. Please try again in a moment; nothing was saved.
                </p>
              )}
            </form>
          )}
        </Card>
      </main>
      <PublicFooter />
    </>
  );
}
