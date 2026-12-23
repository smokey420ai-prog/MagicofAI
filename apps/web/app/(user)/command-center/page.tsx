import GodOsClient from "@/components/GodOsClient";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Command Center — Magic of AI Multiverse" };

/**
 * GOD OS Command Center (GOD §§3–4, 14; V4 §35) — the user-side OS
 * shell: goal → plan → authorize → execute → verify → report →
 * preserve. The wizard assistant is the face of it. Plans are drafted
 * live via POST /v1/nexus/plans and approved into durable NEXUS jobs
 * (see components/GodOsClient.tsx); jobs never read complete while
 * pending. A local draft is used only when the backend does not
 * answer, and is labelled as such.
 *
 * Owner-exclusivity (Dec 8, 2026): pause-all and the Brain Room /
 * KeyForge cards inside GodOsClient are owner-only (see its `isOwner`).
 */
export default function CommandCenterPage() {
  const isOwner = getSession().role === "owner";
  return <GodOsClient isOwner={isOwner} />;
}
