import Link from "next/link";
import RdPanel from "@/components/RdPanel";

export const metadata = { title: "Research & Upgrades" };

/**
 * Owner Research & Upgrades — the R&D agents' home: run research on
 * demand, queue topics, review proposals (research sources, diff,
 * test results), approve/reject, apply with backups, and roll back.
 *
 * Owner-only: the (owner) layout redirects non-owners, the proxy
 * (/api/backend/*) requires the owner session, and every /rd endpoint
 * requires the owner role server-side.
 */
export default function UpgradesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🔬 Research &amp; Upgrades</h1>
        <p className="page-sub">
          R&amp;D agents research free sources and draft upgrades — nothing ships without your
          approval, except passing upgrades inside the pre-approval window (Dec 7, 2026 – Mar 7,
          2027), which are logged in the{" "}
          <Link href="/owner/command-center" className="text-fuchsia-300 underline">
            control panel change log
          </Link>
          .
        </p>
      </div>
      <RdPanel />
    </div>
  );
}
