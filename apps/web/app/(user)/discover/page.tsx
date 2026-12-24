"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";
import ShareButton from "@/components/ShareButton";
import { APP_URL } from "@/lib/share";
import { initialsBg } from "@/lib/avatar";
import {
  displayName, errorText, followUser, getMe, initialsOf, likePost, listPosts,
  listUsers, unfollowUser, unlikePost, type RealPost, type RealUser,
} from "@/lib/social";

export default function DiscoverPage() {
  const [query, setQuery] = useState("");
  const [posts, setPosts] = useState<RealPost[]>([]);
  const [users, setUsers] = useState<RealUser[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [following, setFollowing] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "live" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState("loading"); setError(null);
    const [me, feed, members] = await Promise.all([getMe(), listPosts(), listUsers()]);
    if (me.live && me.data) setMeId(me.data.id);
    if (!feed.live || !feed.data) {
      setState("error");
      setError(errorText(feed, "Could not load the feed from the backend."));
      return;
    }
    setPosts(feed.data.items);
    if (members.live && members.data) {
      const others = members.data.filter((u) => u.id !== me.data?.id);
      setUsers(others);
      setFollowing(Object.fromEntries(others.map((u) => [u.id, !!u.is_following])));
    }
    setState("live");
  }, []);

  useEffect(() => { load(); }, [load]);

  const q = query.trim().toLowerCase();
  const results = q
    ? posts.filter((p) => p.body.toLowerCase().includes(q) || (p.author_name ?? "").toLowerCase().includes(q))
    : posts;

  const trends = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts)
      for (const tag of p.body.match(/#[A-Za-z0-9_]+/g) ?? [])
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [posts]);

  const toggleFollow = async (u: RealUser) => {
    setBusy(u.id); setError(null);
    const isF = following[u.id];
    const r = isF ? await unfollowUser(u.id) : await followUser(u.id);
    setBusy(null);
    if (r.live) setFollowing((f) => ({ ...f, [u.id]: !isF }));
    else setError(errorText(r, `Could not ${isF ? "unfollow" : "follow"} ${displayName(u)}.`));
  };

  const toggleLike = async (p: RealPost) => {
    setBusy(p.id); setError(null);
    const r = p.liked_by_me ? await unlikePost(p.id) : await likePost(p.id);
    setBusy(null);
    if (r.live && r.data)
      setPosts((ps) => ps.map((x) => x.id === p.id ? { ...x, liked_by_me: r.data!.liked, likes_count: r.data!.likes_count } : x));
    else setError(errorText(r, "Could not update that like."));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Discover</h1>
        <p className="page-sub">Real posts from creators on the platform</p>
      </div>

      <input className="input max-w-xl" placeholder="Search posts and creators…"
        value={query} onChange={(e) => setQuery(e.target.value)} />

      {error && <p className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">{error}</p>}
      {state === "loading" && <Card><p className="text-sm text-slate-400">Loading the feed…</p></Card>}
      {state === "error" && (
        <Card><button onClick={load} className="btn-ghost btn-sm">Retry</button></Card>
      )}

      {state === "live" && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            {q && <p className="text-sm text-slate-400">{results.length} result{results.length === 1 ? "" : "s"} for “{query}”</p>}
            {results.map((p) => {
              const author = p.author_name || "Creator";
              const initials = initialsOf(author);
              return (
                <Card key={p.id}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white"
                      style={{ background: initialsBg(initials) }}>{initials}</span>
                    <div>
                      <p className="text-sm font-semibold text-white">{author}</p>
                      <p className="text-xs text-slate-500">{new Date(p.created_at).toLocaleString()}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-200">{p.body}</p>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <button onClick={() => toggleLike(p)} disabled={busy === p.id}
                      className="text-xs text-slate-400 hover:text-white disabled:opacity-50"
                      aria-pressed={!!p.liked_by_me}
                      aria-label={`${p.liked_by_me ? "Unlike" : "Like"} this post (${p.likes_count} likes, ${p.comments_count} comments)`}>
                      {p.liked_by_me ? "❤️" : "🤍"} {p.likes_count} · 💬 {p.comments_count}
                    </button>
                    <ShareButton label="Share" className="btn-ghost btn-sm" url={`${APP_URL}/discover`}
                      title={`Magic of AI Multiverse — post by ${author}`}
                      text={`${p.body} — made with Magic of AI Multiverse. 7-day free trial with 15,000 credits:`} />
                  </div>
                </Card>
              );
            })}
            {results.length === 0 && (
              <Card><p className="py-6 text-center text-sm text-slate-500">
                {posts.length === 0 ? "No posts yet — be the first to share a creation." : "No results for that search."}
              </p></Card>
            )}
          </div>

          <div className="space-y-5">
            <Card title="🔥 Trending tags">
              {trends.length === 0 ? (
                <p className="text-sm text-slate-500">No hashtags in posts yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {trends.map(([tag, count]) => (
                    <li key={tag}>
                      <button onClick={() => setQuery(tag.replace("#", ""))}
                        className="block w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/5">
                        <p className="text-sm font-semibold text-fuchsia-300">{tag}</p>
                        <p className="text-xs text-slate-500">{count} post{count === 1 ? "" : "s"}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Creators">
              {users.length === 0 ? (
                <p className="text-sm text-slate-500">No other creators to show yet.</p>
              ) : (
                <ul className="space-y-3">
                  {users.slice(0, 10).map((u) => {
                    const name = displayName(u);
                    const initials = initialsOf(name);
                    return (
                      <li key={u.id} className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold text-white"
                          style={{ background: initialsBg(initials) }}>{initials}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">{name}</p>
                          <p className="truncate text-xs text-slate-500">{u.bio || u.location || "Creator"}</p>
                        </div>
                        <button onClick={() => toggleFollow(u)} disabled={busy === u.id || u.id === meId}
                          className="btn-ghost btn-sm disabled:opacity-50">
                          {following[u.id] ? "Following" : "Follow"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
