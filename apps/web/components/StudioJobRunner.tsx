"use client";
import Link from "next/link";
import Card from "@/components/Card";

/**
 * RETIRED Dec 20, 2026 (NO DEMOS): this used to run simulated studio
 * jobs. It now points at the real generation surfaces instead of
 * faking a render. Kept as a component so old imports stay honest.
 */
export default function StudioJobRunner({ title }: { jobType?: string; title: string; placeholder?: string; note?: string }) {
  return (
    <Card title={title} sub="Real generation only — simulated studio jobs were retired.">
      <p className="text-sm text-slate-300">
        Create for real in the <Link className="text-fuchsia-300 underline" href="/makers">154 AI Makers</Link>,{" "}
        <Link className="text-fuchsia-300 underline" href="/music">Nebula Songforge</Link> or{" "}
        <Link className="text-fuchsia-300 underline" href="/tv">TV &amp; Movie makers</Link>.
      </p>
    </Card>
  );
}
