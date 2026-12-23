import Link from "next/link";

/** Owner-assistant-only (James, Dec 23, 2026): finances, revenue,
 * all-users and withdrawals exist ONLY inside Sovereign's gateway.
 * This standalone route intentionally shows no data. */
export default function Page() {
  return (
    <div className="mx-auto max-w-xl space-y-4 p-6 text-center">
      <h1 className="text-2xl font-black text-white">👑 Through Sovereign only</h1>
      <p className="text-sm text-slate-300">
        Finances, revenue, all users and withdrawals are available only
        through your owner AI assistant, Sovereign — no standalone pages,
        and no user assistant or agent can reach them.
      </p>
      <Link href="/owner/assistant" className="btn-primary inline-flex min-h-[52px] items-center px-5 text-sm font-bold">
        🎙️ Open Sovereign's gateway
      </Link>
    </div>
  );
}
