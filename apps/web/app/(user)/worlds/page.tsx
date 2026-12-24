import WorldsClient from "@/components/WorldsClient";
import CreditPackStore from "@/components/CreditPackStore";
import Link from "next/link";

export const metadata = { title: "World Maker — Magic of AI Multiverse" };

/** World Maker — world bibles with contradiction checks (V4 §41.1). */
export default function WorldsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🌍 World Maker</h1>
        <p className="page-sub">Build a world to set your stories in — Starter: 1 world</p>
      </div>
      <WorldsClient />
      <CreditPackStore worldName="World Maker" returnTo="/worlds" />
      <div className="flex flex-wrap gap-3">
        <Link href="/stories" className="btn-primary min-h-[48px]">Write in Story Studio →</Link>
        <Link href="/tv" className="btn-ghost min-h-[48px]">TV &amp; Movie Studio →</Link>
      </div>
    </div>
  );
}
