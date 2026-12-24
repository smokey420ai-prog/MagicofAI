import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://magic-of-ai-ai-open-world.vercel.app";

/** Public marketing/legal pages are crawlable; the signed-in app,
 *  owner area and API routes are not. */
const DISALLOW = [
  "/api/",
  "/owner/",
  "/home", "/create", "/command-center", "/assistant", "/agents",
  "/projects", "/analytics", "/planning", "/tools", "/ai-network",
  "/my-agents", "/my-memory", "/companions", "/companions-3d", "/companions-2d",
  "/makers", "/blueprint", "/mcp",
  "/crypto-agents", "/characters", "/avatar", "/worlds", "/studios",
  "/stories", "/tv", "/movies", "/cartoons", "/images", "/videos",
  "/music", "/voice", "/audiobooks", "/comics", "/cgi", "/games",
  "/learning", "/learning-sets", "/app-builder", "/social", "/discover",
  "/messages", "/social-maker", "/business", "/trading", "/cloudmine",
  "/mining", "/marketplace", "/pool", "/rig-builder", "/wallet",
  "/subscription", "/credits", "/profile", "/notifications", "/settings",
  "/support", "/billing", "/rewards", "/search", "/universe", "/phone",
  "/pipeline", "/rag", "/wallpapers",
  "/starwire", "/multiverse", "/search-planet", "/tv-worlds",
  "/scene-worlds", "/avatar-creator", "/choose-plan", "/update",
  "/magic-pot-world", "/team-magic-avenge", "/magic-royale",
  "/starquest", "/ship-ai", "/home-galaxy", "/creator-commission",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: DISALLOW }],
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/planets/sitemap.xml`],
  };
}
