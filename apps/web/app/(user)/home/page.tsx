"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import GodyRealistic from "@/components/GodyRealistic";
import { chatAssistant, getMyProjects, type ProjectItem } from "@/lib/api";
import { getRecommendations, type Recommendation } from "@/lib/nonai";

/* Gody is realistic (Dec 20) — no Three.js on home, faster first paint. */

/* ============================================================
   Home — Cinely layout reskinned in the Galaxy AI theme:
   prompt bar → 8 category tiles → Continue watching.
   The social feed that used to live here now lives at /social.
   Tile art is original CSS nebula gradients + inline SVG icons
   (no external images, no copied artwork).
   ============================================================ */

function TileIcon({ d }: { d: string }) {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const CATEGORIES: {
  href: string;
  label: string;
  gradient: string;
  icon: string;
  creatorOnly?: boolean;
}[] = [
  { href: "/movies", label: "Movie", gradient: "linear-gradient(150deg,#4c1d95 0%,#7c3aed 55%,#0f0a2e 100%)", icon: "M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm0 5h16M8 4v16M16 4v16", creatorOnly: true },
  { href: "/movies", label: "Trailer", gradient: "linear-gradient(150deg,#831843 0%,#d946ef 55%,#1e0a2e 100%)", icon: "M6 4.5v15l13-7.5-13-7.5Z", creatorOnly: true },
  { href: "/stories", label: "Story", gradient: "linear-gradient(150deg,#1e3a8a 0%,#3b82f6 50%,#22d3ee 100%)", icon: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5Zm0 15V18m16 0v2.5" },
  { href: "/audiobooks", label: "Audio story", gradient: "linear-gradient(150deg,#581c87 0%,#a855f7 55%,#0f0a2e 100%)", icon: "M4 13a8 8 0 0 1 16 0M4 13v4a2 2 0 0 0 2 2h1v-7H6a2 2 0 0 0-2 1Zm16 0v4a2 2 0 0 1-2 2h-1v-7h1a2 2 0 0 1 2 1Z", creatorOnly: true },
  { href: "/videos", label: "Music video", gradient: "linear-gradient(150deg,#701a75 0%,#d946ef 50%,#312e81 100%)", icon: "M9 18V6l10-2v11.5M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm14-2.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z", creatorOnly: true },
  { href: "/social-maker", label: "Ad video", gradient: "linear-gradient(150deg,#155e75 0%,#22d3ee 55%,#1e1b4b 100%)", icon: "M3 11v3l4 1 2 5h2l-1-5 8 3V6L8 9H3v2Zm15-4a4 4 0 0 1 0 8", creatorOnly: true },
  { href: "/makers?maker=comic_page", label: "Comic", gradient: "linear-gradient(150deg,#9d174d 0%,#f472b6 50%,#4c1d95 100%)", icon: "M4 5h16v10H9l-5 4V5Zm4 4h8M8 9.5h8" },
  { href: "/learning", label: "Kids lesson", gradient: "linear-gradient(150deg,#0e7490 0%,#818cf8 55%,#7c3aed 100%)", icon: "M12 3.5 14.3 9l6 0.6-4.4 4 1.2 5.9L12 16.4l-5.1 3.1 1.2-5.9-4.4-4 6-.6L12 3.5Z" },
];

function PlayIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5.5v13l11-6.5-11-6.5Z" />
    </svg>
  );
}

export default function HomePage() {
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [godyConversationId, setGodyConversationId] = useState<string | null>(null);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectItem[] | null>(null);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [recommendations, setRecommendations] = useState<Recommendation[] | null>(null);

  // Spell-burst every time Gody delivers a reply on this page.
  useEffect(() => {
    if (reply) setBurstKey((k) => k + 1);
  }, [reply]);

  // "Because you made X, try Y" — content-based, no model calls.
  useEffect(() => {
    let cancelled = false;
    getRecommendations()
      .then((r) => {
        if (!cancelled && r.live) setRecommendations(r.data ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Continue watching = the user's REAL saved projects, via GET /projects.
  // The endpoint is not implemented yet, so this resolves to the honest
  // empty state until the proof pipeline starts saving projects.
  useEffect(() => {
    let cancelled = false;
    getMyProjects()
      .then((p) => {
        if (!cancelled) setProjects(p ?? []);
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      })
      .finally(() => {
        if (!cancelled) setProjectsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const message = prompt.trim();
    if (!message || sending) return;
    setSending(true);
    setReplyError(null);
    setReply(null);
    try {
      const res = await chatAssistant(message, [], { conversationId: godyConversationId });
      if (res.conversation_id) setGodyConversationId(res.conversation_id);
      setReply(res.reply);
    } catch {
      setReplyError("Your avatar assistant couldn't be reached — try again, or open the Command Center below.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="relative mx-auto max-w-3xl space-y-8">
      {/* Heading + prompt bar */}
      <section className="relative">
        {/* Nebula orbs behind the hero */}
        <div className="pointer-events-none absolute inset-x-0 -top-4 -z-10 h-72 overflow-hidden" aria-hidden="true">
          <div className="galaxy-orb nebula-drift -left-10 top-0 h-56 w-56 bg-violet-600/30" />
          <div className="galaxy-orb nebula-drift right-0 top-16 h-48 w-48 bg-cyan-500/20" style={{ animationDelay: "-6s" }} />
          <div className="galaxy-orb nebula-drift left-1/3 top-24 h-40 w-40 bg-fuchsia-500/20" style={{ animationDelay: "-12s" }} />
        </div>
        <Logo size="md" className="mb-4" />
        <p className="hud-chip">Galaxy AI · Your creative universe</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          What are we <span className="galaxy-heading">making</span> today?
        </h1>
        <p className="page-sub">Describe it — your avatar assistant routes your idea to the right studio.</p>

        <form onSubmit={ask} className="relative mt-5">
          <input
            className="prompt-bar pr-16"
            placeholder="Describe your film, or ask anything…"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            aria-label="Describe what you want to make, or ask your avatar anything"
          />
          <button
            type="submit"
            disabled={!prompt.trim() || sending}
            className="send-btn absolute right-2.5 top-1/2 -translate-y-1/2"
            aria-label="Ask your avatar"
          >
            {sending ? (
              <span className="flex gap-1" aria-hidden="true">
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-white" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-white" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-white" />
              </span>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            )}
          </button>
        </form>

        {/* Real internet search engine (Dec 23, 2026) — same free
            multi-provider chain every AI in the app searches through */}
        <form
          className="relative mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            const q = prompt.trim();
            window.location.href = q ? `/search?q=${encodeURIComponent(q)}` : "/search";
          }}
        >
          <input
            className="prompt-bar pr-32"
            placeholder="🌐 Search anything on the internet…"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            aria-label="Search anything on the internet"
          />
          <button type="submit" className="btn-primary absolute right-2.5 top-1/2 -translate-y-1/2" aria-label="Search the internet">
            Search web
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/command-center" className="btn-ghost btn-sm min-h-[48px]">
            🧭 Open Command Center
          </Link>
          <Link href="/assistant" className="btn-ghost btn-sm min-h-[48px]">
            🧙 Chat with your avatar
          </Link>
          <Link href="/create" className="btn-ghost btn-sm min-h-[48px]">
            ✨ Create anything
          </Link>
        </div>

        {reply && (
          <div className="galaxy-panel mt-4 p-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-fuchsia-300">Your Avatar Assistant</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">{reply}</p>
            <span className="mt-3 flex flex-wrap gap-4">
              <Link href="/assistant" className="text-sm font-medium text-cyan-300 hover:text-cyan-200">
                Continue with your avatar →
              </Link>
              <Link href="/command-center" className="text-sm font-medium text-cyan-300 hover:text-cyan-200">
                Open Command Center →
              </Link>
            </span>
          </div>
        )}
        {replyError && (
          <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-2.5 text-sm text-red-200">{replyError}</p>
        )}
      </section>

      {/* Gody, realistic wizard — reacts to the prompt bar:
          thinking while Gody answers, speaking + spell-burst on a reply. */}
      <section aria-label="Your AI assistant avatar">
        <GodyRealistic
          state={sending ? "thinking" : reply ? "speaking" : "idle"}
          burstKey={burstKey}
          height={300}
        />
      </section>

      {/* Category tiles */}
      <section>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CATEGORIES.map((c) => (
            <Link key={`${c.href}-${c.label}`} href={c.href} className="category-tile group">
              <div className="relative flex h-32 flex-col items-start justify-between p-3.5 sm:h-36" style={{ background: c.gradient }}>
                <span className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(255,255,255,0.28),transparent_55%)]" aria-hidden="true" />
                <span className="relative text-white/95 drop-shadow transition-transform group-hover:scale-110">
                  <TileIcon d={c.icon} />
                </span>
                {c.creatorOnly && (
                  <span className="relative rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200 backdrop-blur">
                    Creator
                  </span>
                )}
                <span className="relative text-sm font-bold text-white drop-shadow-md">{c.label}</span>
              </div>
            </Link>
          ))}
        </div>
        <p className="mt-2 text-right text-xs text-slate-500">
          Tiles marked Creator need the Creator plan ($10/mo) — everything else is in Starter.
        </p>
      </section>

      {/* Continue watching */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xl font-bold text-white">Continue watching</h2>
          <Link href="/projects" className="text-sm font-medium text-slate-400 hover:text-white">
            See all →
          </Link>
        </div>

        {!projectsLoaded && (
          <div className="flex gap-4 overflow-hidden">
            {[0, 1].map((i) => (
              <div key={i} className="galaxy-skeleton h-44 w-40 shrink-0 sm:w-48" />
            ))}
          </div>
        )}

        {projectsLoaded && projects !== null && projects.length === 0 && (
          <div className="rounded-2xl border border-dashed border-violet-400/30 bg-violet-500/[0.06] px-6 py-10 text-center">
            <p className="text-lg font-semibold text-white">No projects yet</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
              Your saved films, stories and creations will appear here once you make your first one.
            </p>
            <Link href="/create" className="btn-primary mt-5 inline-flex">
              Create your first one
            </Link>
          </div>
        )}

        {projectsLoaded && projects !== null && projects.length > 0 && (
          <div className="flex gap-4 overflow-x-auto pb-2">
            {projects.map((p) => (
              <Link key={p.id} href="/projects" className="group w-40 shrink-0 sm:w-48">
                <div className="relative flex h-44 items-end overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(150deg,#4c1d95,#0f0a2e)] p-3">
                  <span className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(217,70,239,0.35),transparent_60%)]" aria-hidden="true" />
                  <span className="absolute inset-0 flex items-center justify-center text-white/70 transition-transform group-hover:scale-110">
                    <PlayIcon />
                  </span>
                  <span className="relative text-sm font-bold text-white drop-shadow">{p.title}</span>
                </div>
                <p className="mt-2 truncate text-sm font-semibold text-white">{p.title}</p>
                <p className="text-xs text-slate-500">
                  {[p.type, p.updated_at ? new Date(p.updated_at).toLocaleDateString() : null].filter(Boolean).join(" · ") || "Project"}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recommended for you — "because you made X, try Y" (no model calls). */}
      {recommendations !== null && recommendations.length > 0 && (
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-xl font-bold text-white">Recommended for you</h2>
            <Link href="/search" className="text-sm font-medium text-slate-400 hover:text-white">
              Search everything →
            </Link>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {recommendations.map((r) => (
              <div key={`${r.type}-${r.id}`} className="galaxy-panel w-60 shrink-0 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-fuchsia-300">
                  {r.type}
                </p>
                <p className="mt-1.5 font-semibold text-white">{r.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{r.reason}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Feed lives at /social now */}
      <section className="galaxy-panel flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="font-semibold text-white">See what the galaxy is creating</p>
          <p className="text-sm text-slate-400">The community feed moved to Social — posts, likes and comments live there.</p>
        </div>
        <Link href="/social" className="btn-ghost btn-sm shrink-0">
          Open Social →
        </Link>
      </section>
    </div>
  );
}
