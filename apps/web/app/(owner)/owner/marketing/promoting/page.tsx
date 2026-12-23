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
  approvePromoDraft,
  createPromoAd,
  createPromoDraft,
  generatePromoCampaign,
  promoCalendar,
  promoCapabilities,
  promoDrafts,
  promoQueue,
  promoTeam,
  publishPromoDraft,
  rejectPromoDraft,
  runPromoTeam,
  setPromoAutopilot,
  type CalendarEntry,
  type PromoCapabilities,
  type PromoDraft,
  type PromoQueueItem,
  type PromoTeam,
} from "@/lib/promoFinance";
import ShareButton from "@/components/ShareButton";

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
  const [team, setTeam] = useState<PromoTeam | null>(null);
  const [queue, setQueue] = useState<PromoQueueItem[] | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    promoCapabilities().then((r) => {
      if (r.live && r.data) setCaps(r.data);
      else setBackendDown(true);
    });
    promoDrafts().then((r) => {
      if (r.live) setDrafts(r.data ?? []);
    });
    promoTeam().then((r) => {
      if (r.live && r.data) setTeam(r.data);
    });
    promoQueue().then((r) => {
      if (r.live) setQueue(r.data ?? []);
    });
  }, []);

  async function refreshDrafts() {
    const r = await promoDrafts();
    if (r.live) setDrafts(r.data ?? []);
    const q = await promoQueue();
    if (q.live) setQueue(q.data ?? []);
    const t = await promoTeam();
    if (t.live && t.data) setTeam(t.data);
  }

  async function runTeam() {
    if (running) return;
    setRunning(true);
    setError(null);
    const r = await runPromoTeam({});
    setRunning(false);
    if (!r.live || !r.data) {
      setError("The agent team could not run — check the API connection and owner sign-in.");
      return;
    }
    setNotice(r.data.note);
    await refreshDrafts();
  }

  async function generateCampaign() {
    if (running) return;
    setRunning(true);
    setError(null);
    const r = await generatePromoCampaign();
    setRunning(false);
    if (!r.live || !r.data) {
      setError("Campaign generation failed — check the API connection and owner sign-in.");
      return;
    }
    setNotice(r.data.note);
    await refreshDrafts();
  }

  async function toggleAutopilot() {
    if (!team) return;
    const r = await setPromoAutopilot({ enabled: !team.autopilot.enabled });
    if (r.live && r.data) {
      setTeam({ ...team, autopilot: r.data });
      setNotice(
        r.data.enabled
          ? "Autopilot on: the team drafts and queues automatically. Publishing still needs your approval per draft."
          : "Autopilot off: the team only runs when you tap Run team now."
      );
    }
  }

  async function makeAd(ad_format: "image_post" | "video_ad") {
    if (running) return;
    setRunning(true);
    setError(null);
    const r = await createPromoAd({ ad_format, angle: "makers", channel });
    setRunning(false);
    if (!r.live || !r.data) {
      setError("Ad creation failed — check the API connection and owner sign-in.");
      return;
    }
    setNotice(
      ad_format === "image_post"
        ? "Image ad created with app + website links — waiting in your approval queue. $0 ad spend."
        : "Video ad script + storyboard created with app + website links — waiting in your approval queue. $0 ad spend."
    );
    await refreshDrafts();
  }

  async function decide(item: PromoQueueItem, decision: "approve" | "reject") {
    setError(null);
    const r = decision === "approve" ? await approvePromoDraft(item.id) : await rejectPromoDraft(item.id);
    if (!r.live) {
      setError("Could not record your decision — check the API connection.");
      return;
    }
    setNotice(
      decision === "approve"
        ? item.platform_linked
          ? "Approved. Publish will post to your linked account."
          : "Approved. That platform is not linked, so Publish gives you a ready-to-post share link."
        : "Rejected. Nothing will be posted."
    );
    await refreshDrafts();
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
    setNotice(r.data.note ?? "Published.");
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
        <h1 className="page-title">Promo — Personal Promoting Assistant + Agent Team</h1>
        <p className="page-sub">
          {persona?.tagline ??
            "Drafts and plans promotion for Magic of AI Multiverse — nothing goes public without owner approval."}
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

      {team && (
        <Card title="🤖 Your promo agent team" sub="Automatic drafting + scheduling — publishing always needs your approval">
          <div className="grid gap-3 sm:grid-cols-2">
            {team.team.map((a) => (
              <div key={a.id} className="rounded-lg border border-white/10 p-3">
                <p className="text-sm font-semibold text-white">{a.name} · {a.role}</p>
                <p className="mt-1 text-sm text-slate-300">{a.job}</p>
                <p className="mt-1 text-xs text-slate-500">{a.automatic}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button className="btn-primary" onClick={runTeam} disabled={running}>
              {running ? "Team working…" : "Run team now"}
            </button>
            <button className="btn-secondary" onClick={generateCampaign} disabled={running}>
              Generate campaign (all angles)
            </button>
            <button className="btn-secondary" onClick={() => makeAd("image_post")} disabled={running}>
              🖼️ Make image ad
            </button>
            <button className="btn-secondary" onClick={() => makeAd("video_ad")} disabled={running}>
              🎬 Make video ad
            </button>
            <button className="btn-secondary" onClick={toggleAutopilot}>
              Autopilot: {team.autopilot.enabled ? "ON" : "OFF"} — tap to {team.autopilot.enabled ? "pause" : "start"}
            </button>
            <ShareButton />
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Autopilot drafts {team.autopilot.posts_per_run} posts every {team.autopilot.interval_hours}h
            into your approval queue (daily cloud tick). Approval mode: always — it cannot be
            switched off. {team.autopilot.last_run_at ? `Last run ${team.autopilot.last_run_at}.` : "Not run yet."}
          </p>
          <ul className="mt-2 space-y-1 text-xs text-slate-500">
            {team.bounds.map((b) => (
              <li key={b}>• {b}</li>
            ))}
          </ul>
        </Card>
      )}

      {team && (
        <Card title="Social platforms" sub="Linked = you connected your own account; not linked = ready-to-post drafts">
          <ul className="space-y-2 text-sm text-slate-300">
            {team.platforms.map((pl) => (
              <li key={pl.platform} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2">
                <span>
                  <strong className="text-white">{pl.label}</strong>{" "}
                  <span className={`badge ${pl.linked ? "badge-green" : "badge-amber"}`}>{pl.status}</span>
                  {pl.can_auto_post && <span className="ml-2 text-xs text-emerald-300">approved drafts post automatically</span>}
                  {!pl.linked && pl.link_step && <span className="block text-xs text-slate-500">{pl.link_step}</span>}
                </span>
                {pl.share_url && (
                  <a href={pl.share_url} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm">
                    Share link
                  </a>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Approval queue" sub="Approve a draft to allow publishing — nothing posts without your approval">
        {!queue ? (
          <p className="text-sm text-slate-400">Loading queue… (needs the API + owner sign-in)</p>
        ) : queue.length === 0 ? (
          <p className="text-sm text-slate-400">Queue is empty — run the team or draft a post above.</p>
        ) : (
          <ul className="space-y-4">
            {queue.map((item) => (
              <li key={item.id} className="rounded-lg border border-white/10 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">
                    {item.platform ?? "no platform"} · {item.angle ?? item.kind} · by {item.agent}
                  </p>
                  <span className={`badge ${item.queue_status === "posted" ? "badge-green" : item.queue_status === "awaiting_approval" ? "badge-amber" : "badge-violet"}`}>
                    {item.queue_status.replaceAll("_", " ")} · {item.platform_status}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{item.text}</p>
                {item.ad_format && (
                  <div className="mt-3 rounded-lg border border-fuchsia-400/20 bg-fuchsia-400/5 p-3 text-sm text-slate-300">
                    <p className="font-semibold text-white">
                      {item.ad_format === "video_ad" ? "🎬 Video ad" : "🖼️ Image ad"} · $0 ad spend ·{" "}
                      {item.render_status?.replaceAll("_", " ")}
                    </p>
                    {item.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image_url} alt="Generated ad image" className="mt-2 max-h-64 rounded-lg" />
                    )}
                    {item.image_error && <p className="mt-2 text-xs text-amber-300">{item.image_error}</p>}
                    {item.storyboard && (
                      <ol className="mt-2 space-y-1 text-xs text-slate-400">
                        {item.storyboard.map((sc) => (
                          <li key={sc.scene}>
                            <strong className="text-slate-200">Scene {sc.scene} ({sc.seconds}s):</strong> {sc.visual} — “{sc.voiceover}”
                          </li>
                        ))}
                      </ol>
                    )}
                    <p className="mt-2 break-all text-xs text-slate-400">
                      📱 App: {item.app_link} · 🌐 Website: {item.website_link}
                    </p>
                  </div>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  {item.scheduled_for ? `Scheduled ${item.scheduled_for} · ` : ""}
                  {item.stub ? "[STUB] draft — no real generation was performed." : "Real generation."}
                  {item.posted_externally ? " Posted to your linked account." : ""}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {item.queue_status === "awaiting_approval" && (
                    <>
                      <button className="btn-primary btn-sm" onClick={() => decide(item, "approve")}>Approve</button>
                      <button className="btn-ghost btn-sm" onClick={() => decide(item, "reject")}>Reject</button>
                    </>
                  )}
                  {item.queue_status === "approved_ready" && (
                    <button className="btn-primary btn-sm" onClick={() => publish(item)}>
                      {item.platform_linked ? "Publish to linked account" : "Publish (ready-to-post link)"}
                    </button>
                  )}
                  {item.share_url && (
                    <a href={item.share_url} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm">
                      One-tap share
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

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
