"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { initialsBg } from "@/lib/avatar";
import {
  displayName, errorText, getMe, getUserProfile, initialsOf, listPosts,
  type RealPost, type RealUser,
} from "@/lib/social";

export default function ProfilePage() {
  const [me, setMe] = useState<RealUser | null>(null);
  const [posts, setPosts] = useState<RealPost[]>([]);
  const [state, setState] = useState<"loading" | "live" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState("loading"); setError(null);
    const r = await getMe();
    if (!r.live || !r.data) {
      setState("error");
      setError(errorText(r, "Could not load your profile from the backend."));
      return;
    }
    const [prof, mine] = await Promise.all([getUserProfile(r.data.id), listPosts(r.data.id)]);
    setMe(prof.live && prof.data ? prof.data : r.data);
    setPosts(mine.live && mine.data ? mine.data.items : []);
    if (!mine.live) setError(errorText(mine, "Your posts could not be loaded."));
    setState("live");
  }, []);

  useEffect(() => { load(); }, [load]);

  if (state === "loading") return <Card><p className="text-sm text-slate-400">Loading your profile…</p></Card>;
  if (state === "error" || !me)
    return (
      <Card>
        <p className="text-sm text-red-300">{error}</p>
        <button onClick={load} className="btn-ghost btn-sm mt-3">Retry</button>
      </Card>
    );

  const name = displayName(me);
  const initials = initialsOf(name);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card>
        <div className="flex flex-wrap items-center gap-5">
          <span className="flex h-20 w-20 items-center justify-center rounded-3xl text-2xl font-bold text-white shadow-glow"
            style={{ background: initialsBg(initials) }}>{initials}</span>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold text-white">{name}</h1>
            <p className="text-sm text-slate-400">{me.bio || "No bio yet — add one in Settings."}</p>
            <p className="mt-1 text-xs text-slate-500">
              {me.location ? `📍 ${me.location} · ` : ""}
              {me.created_at ? `joined ${new Date(me.created_at).toLocaleDateString()}` : me.email}
            </p>
          </div>
          <Link href="/settings" className="btn-ghost btn-sm">Edit profile</Link>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3 border-t divider pt-5 text-center">
          {[
            [(me.followers_count ?? 0).toLocaleString(), "Followers"],
            [(me.following_count ?? 0).toLocaleString(), "Following"],
            [(me.posts_count ?? posts.length).toString(), "Posts"],
          ].map(([v, l]) => (
            <div key={l}>
              <p className="text-xl font-bold text-white">{v}</p>
              <p className="text-xs text-slate-500">{l}</p>
            </div>
          ))}
        </div>
      </Card>

      <div>
        <h2 className="mb-3 text-lg font-semibold text-white">Your posts</h2>
        {error && <p className="mb-3 text-sm text-red-300">{error}</p>}
        {posts.length === 0 ? (
          <Card><p className="py-4 text-center text-sm text-slate-500">
            No posts yet. Share a creation from <Link href="/discover" className="text-fuchsia-300 underline">Discover</Link> or the Social feed.
          </p></Card>
        ) : (
          <div className="space-y-4">
            {posts.map((p) => (
              <Card key={p.id}>
                <p className="text-sm leading-relaxed text-slate-200">{p.body}</p>
                <p className="mt-3 text-xs text-slate-500">
                  ❤️ {p.likes_count} · 💬 {p.comments_count} · {new Date(p.created_at).toLocaleString()}
                </p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
