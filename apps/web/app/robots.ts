import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://magic-of-ai-ai-open-world.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/owner/", "/home", "/account", "/credits", "/universe", "/notifications"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
