"use client";

import { useState } from "react";
import Card from "@/components/Card";
import ShareButton from "@/components/ShareButton";
import { APP_URL } from "@/lib/share";
import { trends, suggested, posts, initialsBg } from "@/lib/mock";

export default function DiscoverPage() {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const results = q
    ? posts.filter(
        (p) => p.body.toLowerCase().includes(q) || p.author.toLowerCase().includes(q)
      )
    : posts;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Discover</h1>
        <p className="page-sub">Trending creations across the platform</p>
      </div>

      <input
        className="input max-w-xl"
        placeholder="Search creators, posts, tags…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {q && (
            <p className="text-sm text-slate-400">
              {results.length} result{results.length === 1 ? "" : "s"} for “{query}”
            </p>
          )}
          {results.map((p) => (
            <Card key={p.id}>
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white"
                  style={{ background: initialsBg(p.initials) }}
                >
                  {p.initials}
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">
                    {p.author} {p.verified && <span className="text-cyan-300">✓</span>}
                  </p>
                  <p className="text-xs text-slate-500">{p.time} ago</p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-200">{p.body}</p>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-xs text-slate-500">❤️ {p.likes} · 💬 {p.comments.length}</p>
                <ShareButton
                  label="Share"
                  className="btn-ghost btn-sm"
                  url={`${APP_URL}/discover`}
                  title={`Magic of AI — post by ${p.author}`}
                  text={`${p.body} — made with Magic of AI. 7-day free trial with 10,000 credits:`}
                />
              </div>
            </Card>
          ))}
          {results.length === 0 && (
            <Card>
              <p className="py-6 text-center text-sm text-slate-500">
                No results. Try “avatar”, “voice” or “storyboard”.
              </p>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card title="🔥 Trending">
            <ul className="space-y-2.5">
              {trends.map((t) => (
                <li key={t.tag}>
                  <button
                    onClick={() => setQuery(t.tag.replace("#", ""))}
                    className="block w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/5"
                  >
                    <p className="text-sm font-semibold text-fuchsia-300">{t.tag}</p>
                    <p className="text-xs text-slate-500">{t.posts} posts</p>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Suggested creators">
            <ul className="space-y-3">
              {suggested.map((s) => (
                <li key={s.name} className="flex items-center gap-3">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold text-white"
                    style={{ background: initialsBg(s.initials) }}
                  >
                    {s.initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.note}</p>
                  </div>
                  <button className="btn-ghost btn-sm">Follow</button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
