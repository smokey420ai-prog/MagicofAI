import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AgentsPageClient from "./Client";

export const metadata = { title: "AI Agents" };

/**
 * Agent workforce page — OWNER-ONLY (owner decision Dec 7, 2026).
 * Agents are invisible to everyone except the owner: non-owners are
 * redirected server-side before any agent UI mounts, and the API
 * denies them (403) on /agents/* even by direct URL.
 */
export default function AgentsPage() {
  const session = getSession();
  if (session.role !== "owner") redirect("/home");
  return <AgentsPageClient />;
}
