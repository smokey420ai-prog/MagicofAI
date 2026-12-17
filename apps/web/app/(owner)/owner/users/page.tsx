import UsersPageClient from "./Client";

export const metadata = { title: "Users" };

/**
 * Owner Users — the client fetches real platform users from
 * GET /owner/users via the signed-in backend proxy (owner-only
 * allowlist). No mock users, no invented totals; an unreachable
 * backend shows an honest error state instead of demo users.
 */
export default function Page() {
  return <UsersPageClient />;
}
