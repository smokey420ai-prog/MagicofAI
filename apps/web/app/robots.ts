import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://magic-of-ai-ai-open-world.vercel.app";

/** Public marketing/legal pages are crawlable; the signed-in app,
 *  owner control center and API routes are not. */
const DISALLOW = [
  "/api/",
  "/owner/",
  "/home", "/create", "/command-center", "/assistant", "/agents",
  "/projects", "/analytics", "/planning", "/tools", "/ai-network",
  "/my-agents", "/my-memory", "/companions", "/companions-3d",
  "/crypto-agents", "/characters", "/avatar", "/worlds", "/studios",
  "/stories", "/tv", "/movies", "/cartoons", "/images", "/videos",
  "/music", "/voice", "/audiobooks", "/comics", "/cgi", "/games",
  "/learning", "/learning-sets", "/app-builder", "/social", "/discover",
  "/messages", "/social-maker", "/business", "/trading", "/cloudmine",
  "/mining", "/marketplace", "/pool", "/rig-builder", "/wallet",
  "/subscription", "/credits", "/profile", "/notifications", "/settings",
  "/support", "/billing", "/rewards", "/search", "/universe", "/phone",
  "/pipeline", "/rag", "/wallpapers", "/account",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: DISALLOW }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
