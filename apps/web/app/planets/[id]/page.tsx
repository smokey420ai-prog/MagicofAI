import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PlanetDetailClient from "@/components/PlanetDetailClient";
import { serverBackendBase } from "@/lib/backend";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  "https://magic-of-ai-ai-open-world.vercel.app";

interface PlanetMeta {
  name?: string;
  genre?: string;
  setting?: string;
  flavor?: string;
  class_label?: string;
  population?: { citizens_label?: string };
}

/** Server-fetched planet name/description for share/search metadata
 * (Dec 23, 2026): every one of the 1,000,153 base planets plus
 * James-published additions gets its own canonical title/description
 * instead of a generic shell. Falls back honestly if the API is
 * unreachable; the client page still loads the full detail. */
/** v24 fix: invalid planet ids were soft-404s (HTTP 200 + canonical
 * metadata for a planet that does not exist). The API 404s unknown
 * ids honestly; mirror that here. Only an explicit API 404 means
 * "no such planet" — network/API outages still render the client
 * page so real planets never 404 during a backend blip.
 * v25: root app/loading.tsx deleted — its Suspense boundary streamed
 * the shell with HTTP 200 before notFound() resolved (soft-404).
 * Do NOT add loading.tsx at app/ or app/planets/ level; it would
 * wrap this segment and reintroduce soft-404s. (user)/(owner)
 * keep their own loading screens; planet client shows its own
 * "Charting planet…" state. */
async function fetchPlanetMeta(
  id: string,
): Promise<{ planet: PlanetMeta | null; missing: boolean }> {
  try {
    const res = await fetch(
      `${serverBackendBase()}/v1/planets/detail/${encodeURIComponent(id)}`,
      { headers: { Accept: "application/json" }, next: { revalidate: 300 } },
    );
    if (res.status === 404) return { planet: null, missing: true };
    if (res.ok) return { planet: (await res.json()) as PlanetMeta, missing: false };
  } catch {
    /* API unreachable: honest fallback, not a 404 */
  }
  return { planet: null, missing: false };
}

export async function generateMetadata(
  { params }: { params: { id: string } },
): Promise<Metadata> {
  const id = params.id.toLowerCase();
  const canonical = `${SITE_URL}/planets/${id}`;
  const { planet, missing } = await fetchPlanetMeta(id);
  if (missing) {
    return {
      title: "Planet not found",
      description:
        "That planet does not exist in Magic of AI Multiverse. Browse the 1,000,153 base planets plus James-published additions instead.",
      robots: { index: false, follow: false },
    };
  }
  const title = planet?.name
    ? `${planet.name} — ${planet.class_label || "Planet"}`
    : `Planet ${id}`;
  const description = planet?.flavor
    ? `${planet.flavor} ${planet.genre || ""} · ${planet.setting || ""} · ${
        planet.population?.citizens_label || "500+"
      } citizens, each with their own mini-quest and personal AI brain. Core app/tool first; public preview free, entry follows planet allowance + credits.`
    : "A planet in Magic of AI Multiverse — core app/tool first, featured cast, 500+ citizens each with their own mini-quest and personal AI brain, quests, mini-game, features and skill moons. Public preview free; entry follows planet allowance + credits.";
  return {
    title,
    description: description.slice(0, 300),
    alternates: { canonical },
    openGraph: {
      title: `${title} · Magic of AI Multiverse`,
      description: description.slice(0, 300),
      url: canonical,
      siteName: "Magic of AI Multiverse",
      type: "website",
    },
    twitter: {
      card: "summary",
      title: `${title} · Magic of AI Multiverse`,
      description: description.slice(0, 200),
    },
  };
}

export default async function PlanetDetailPage({ params }: { params: { id: string } }) {
  const { missing } = await fetchPlanetMeta(params.id.toLowerCase());
  if (missing) notFound();
  return <PlanetDetailClient id={params.id} />;
}
