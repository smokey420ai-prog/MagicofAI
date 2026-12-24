import type { MetadataRoute } from "next";

/**
 * Sitemap — public pages only (the app itself sits behind sign-in).
 * Base URL comes from NEXT_PUBLIC_SITE_URL; the fallback is the
 * expected Vercel domain for the magic-of-ai project — correct it
 * to the real live domain if the deployment lands elsewhere.
 */
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://magic-of-ai-ai-open-world.vercel.app";

const PUBLIC_PATHS = [
  "/",
  "/features",
  "/pricing",
  "/faq",
  "/contact",
  "/sign-in",
  "/register",
  "/legal/privacy",
  "/legal/terms",
  "/legal/refunds",
  "/legal/creator-commission",
  "/planets",
  "/network",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
