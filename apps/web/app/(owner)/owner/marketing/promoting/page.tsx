"use client";

/*
 * Promoting Assistant — Promo, the distinct marketing persona.
 * OWNER-ONLY (owner decision Dec 7, 2026): agents are invisible to
 * everyone except the owner. This page lives under /owner and the
 * /promo/* API requires require_owner (403 for non-owners).
 * Drafts promotion copy through the gateway (stub-labelled until a real
 * provider is connected), plans a promotion calendar, and lists drafts.
 * Approval gate: every draft waits for owner approval before it can be
 * published — the Publish button stays blocked (409) until then, and no
 * paid ads are ever bought. Uses only the shared Galaxy theme tokens.
 */

import { useEffect, useState } from "react";
import Card from "@/components/Card";
import {
  PROMO_KINDS,
  createPromoDraft,
  promoCalendar,
  promoCapabilities,
  promoDrafts,
  publishPromoDraft,
  type CalendarEntry,
  type PromoCapabilities,
  type PromoDraft,
} from "@/lib/promoFinance";

export default function PromotingPage() {
  const [caps, setCaps] = useState<PromoCapabilities | null>(null);
  const [drafts, setDrafts] = useState<PromoDraft[] | null>(null);
  const [kind, setKind] = useState<string>("social_post");
  const [topic, setTopic] = useState("");
  const [channel, setChannel] = useState("x");
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [backendDown, setBackendDown] = useState(false);
  const [weeks, setWeeks] = useState(1);
  const [calendar, setCalendar] = useState<CalendarEntry[] | null>(null);

  useEffect(() => {
    promoCapabilities().then((r) => {
      if (r.live && r.data) setCaps(r.data);
      else setBackendDown(true);
    });
    promoDrafts().then((r) => {
      if (r.live) setDrafts(r.data ?? []);
    });
  }, []);

  async function refreshDrafts() {
    const r = await promoDrafts();
    if (r.live) setDrafts(r.data ?? []);
  }

  async function draft() {
    if (!topic.trim() || drafting) return;
    setDrafting(true);
    setError(null);
    setNotice(null);
    const r = await createPromoDraft({ kind, topic: topic.trim(), channel });
    setDrafting(false);
    if (!r.live || !r.data) {
      setError(
        r.status === 403
          ? "The Promoting Assistant is owner-only — this page and the /promo/* API require the owner account."
          : r.status === 429
            ? "Daily promo-draft cap reached."
            : "The agent backend is not connected right now — check that the API is running and you're signed in, then try again."
      );
      return;
    }
    setNotice(
      "Draft saved and waiting for owner approval — nothing will be published until the owner approves it in Approvals."
    );
    setTopic("");
    await refreshDrafts();
  }

  async function publish(draft: PromoDraft) {
    setError(null);
    setNotice(null);
    const r = await publishPromoDraft(draft.id);
    if (!r.live || !r.data) {
      setError(
        r.status === 409
          ? "Publishing is blocked: this draft hasn't been approved yet. Approve it in Owner → Approvals first."
          : "The agent backend is not connected right now."
      );
      return;
    }
    setNotice(
      "Recorded as published in Magic of AI only — no external channel is connected, so nothing was posted to any outside service."
    );
    await refreshDrafts();
  }

  async function plan() {
    setError(null);
    const r = await promoCalendar(weeks);
    if (!r.live || !r.data) {
      setError("The agent backend is not connected right now.");
      return;
    }
    setCalendar(r.data.entries);
  }

  const persona = caps?.persona;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Promoting Assistant</h1>
        <p className="page-sub">
          {persona?.tagline ??
            "Drafts and plans promotion for Magic of AI — nothing goes public without owner approval."}
        </p>
      </div>

      {backendDown && (
        <Card title="Backend not connected" sub="Honest fallback">
          <p className="text-sm text-slate-300">
            The promoting agent backend isn&apos;t reachable right now. Sign in and make sure the API is
            running — drafts, the calendar and publishing all need it. Nothing here is demo data.
          </p>
        </Card>
      )}

      {persona && (
        <Card title={`🤖 ${persona.name} — ${persona.title}`} sub={persona.specialty}>
          <p className="text-sm text-slate-300">{persona.greeting}</p>
          <ul className="mt-3 space-y-1 text-sm text-slate-300">
            {persona.capabilities.map((c) => (
              <li key={c}>• {c}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            Your plan: <strong className="text-slate-300">{caps?.tier}</strong> ·{" "}
            {caps?.drafts_per_day ?? "∞"} drafts/day · {caps?.drafts_today ?? 0} drafted today ·{" "}
            {caps?.approval_gate}
          </p>
        </Card>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-200">
          {notice}
        </div>
      )}

      <Card title="Draft promotion copy" sub="Gateway draft — stub-labelled until a real provider is connected">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm text-slate-300">
            Kind
            <select className="input mt-1 w-full" value={kind} onChange={(e) => setKind(e.target.value)}>
              {(caps?.allowed_kinds ?? [...PROMO_KINDS]).map((k) => (
                <option key={k} value={k}>
                  {k.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-slate-300">
            Channel
            <select className="input mt-1 w-full" value={channel} onChange={(e) => setChannel(e.target.value)}>
              {(caps?.channels ?? ["x", "instagram", "facebook", "tiktok", "youtube", "email", "app_store", "blog"]).map(
                (c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                )
              )}
            </select>
          </label>
          <label className="text-sm text-slate-300">
            Weeks (calendar)
            <input
              className="input mt-1 w-full"
              type="number"
              min={1}
              max={caps?.max_calendar_weeks ?? 1}
              value={weeks}
              onChange={(e) => setWeeks(Math.max(1, Number(e.target.value) || 1))}
            />
          </label>
        </div>
        <textarea
          className="input mt-3 w-full"
          rows={2}
          placeholder="What are we promoting? e.g. Create a movie with AI in minutes"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
        <div className="mt-3 flex gap-2">
          <button className="btn-primary" onClick={draft} disabled={drafting || !topic.trim()}>
            {drafting ? "Drafting…" : "Draft it"}
          </button>
          <button className="btn-secondary" onClick={plan}>
            Plan calendar
          </button>
        </div>
      </Card>

      {calendar && (
        <Card title="Promotion calendar" sub={`${calendar.length} planned slots — organic only, $0 paid spend`}>
          <ul className="space-y-2 text-sm text-slate-300">
            {calendar.map((e, i) => (
              <li key={i} className="flex justify-between gap-3 border-b border-white/5 pb-2">
                <span>
                  <strong className="text-white">{e.date}</strong> · {e.weekday} · {e.channel} ·{" "}
                  {e.kind.replaceAll("_", " ")}
                </span>
                <span className="text-slate-400">{e.topic}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="My drafts" sub="Each draft waits for owner approval before it can be published">
        {!drafts ? (
          <p className="text-sm text-slate-400">Loading drafts… (needs the API + sign-in)</p>
        ) : drafts.length === 0 ? (
          <p className="text-sm text-slate-400">No drafts yet — draft your first post above.</p>
        ) : (
          <ul className="space-y-4">
            {drafts.map((d) => (
              <li key={d.id} className="rounded-lg border border-white/10 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">
                    {d.kind.replaceAll("_", " ")} · {d.channel ?? "no channel"} · {d.topic}
                  </p>
                  <span className={`badge ${d.published ? "badge-green" : "badge-amber"}`}>
                    {d.published ? "Published (recorded)" : `Approval: ${d.approval_status ?? "pending"}`}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{d.text}</p>
                <p className="mt-2 text-xs text-slate-500">
                  {d.stub ? "[STUB] draft — no real generation was performed." : "Real generation."} Cost:{" "}
                  {d.cost_cents}¢ would-be cost.
                </p>
                {!d.published && (
                  <button
                    className="btn-secondary mt-2"
                    onClick={() => publish(d)}
                    disabled={d.publish_blocked}
                    title={d.publish_blocked ? "Blocked until the owner approves this draft" : "Publish (records only — no external channel connected)"}
                  >
                    {d.publish_blocked ? "Publish — blocked until approved" : "Publish"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
