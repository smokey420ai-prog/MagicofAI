import Link from "next/link";
import Card from "@/components/Card";
import EmptyState from "@/components/EmptyState";

export const metadata = { title: "3D Studio" };

/** Deferred per the blueprint's launch decisions — owner-only placeholder. */
export default function Studio3DPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Character / 3D Studio</h1>
        <p className="page-sub">Owner-exclusive creation tools</p>
      </div>

      <EmptyState
        icon="🧊"
        title="Later phase"
        sub="The full 3D studio is deferred until the core app is stable, per the launch plan. The Avatar Studio in the user app covers character building today."
        action={
          <Link href="/studios" className="btn-primary">
            Open Avatar Studio
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["🎭 Character rigging", "Planned"],
          ["🌐 3D scene builder", "Planned"],
          ["🎞️ Motion capture import", "Planned"],
        ].map(([t, s]) => (
          <Card key={t as string} className="opacity-60">
            <p className="font-semibold text-white">{t}</p>
            <p className="mt-1"><span className="badge badge-amber">{s}</span></p>
          </Card>
        ))}
      </div>
    </div>
  );
}
