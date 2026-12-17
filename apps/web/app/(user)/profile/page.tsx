import Card from "@/components/Card";
import { accounts, posts, initialsBg } from "@/lib/mock";

export const metadata = { title: "Profile" };

export default function ProfilePage() {
  const me = accounts[0];
  const myPosts = posts.slice(0, 2);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card>
        <div className="flex flex-wrap items-center gap-5">
          <span
            className="flex h-20 w-20 items-center justify-center rounded-3xl text-2xl font-bold text-white shadow-glow"
            style={{ background: initialsBg(me.initials) }}
          >
            {me.initials}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold text-white">{me.name}</h1>
            <p className="text-sm text-slate-400">{me.bio}</p>
            <p className="mt-1 text-xs text-slate-500">📍 {me.location} · joined {me.joined}</p>
          </div>
          <button className="btn-ghost btn-sm">Edit profile</button>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3 border-t divider pt-5 text-center">
          {[
            [me.followers.toLocaleString(), "Followers"],
            [me.following.toLocaleString(), "Following"],
            [myPosts.length.toString(), "Posts"],
          ].map(([v, l]) => (
            <div key={l as string}>
              <p className="text-xl font-bold text-white">{v}</p>
              <p className="text-xs text-slate-500">{l}</p>
            </div>
          ))}
        </div>
      </Card>

      <div>
        <h2 className="mb-3 text-lg font-semibold text-white">Recent posts</h2>
        <div className="space-y-4">
          {myPosts.map((p) => (
            <Card key={p.id}>
              <p className="text-sm leading-relaxed text-slate-200">{p.body}</p>
              <p className="mt-3 text-xs text-slate-500">
                ❤️ {p.likes} · 💬 {p.comments.length} · {p.time} ago
              </p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
