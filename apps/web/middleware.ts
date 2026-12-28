import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ROLE_COOKIE = "acol_role";

/** Public paths that never require a session. */
const PUBLIC_PREFIXES = [
  "/",
  "/features",
  "/pricing",
  "/faq",
  "/contact",
  "/legal",
  "/sign-in",
  "/register",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/offline",
  "/planets", // public planet previews (actions auth/credit gated)
  "/game", // separate Magic of AI Multiverse Game app entry/install page
  "/network", // Multiverse Network hub preview
  "/api/registry", // public read-only registry BFF
  "/update",
  "/manifest.webmanifest",
  "/sw.js",
  "/robots.txt",
  "/sitemap.xml",
  "/icons",
  "/brand",
  "/favicon.ico",
  "/og-image.png",
  "/og-image.webp",
  "/favicon.svg",
  "/logo-wizard.webp",
  "/logo-wizard-mark.webp",
  "/api/auth",
];

function isPublic(pathname: string): boolean {
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some(
    (p) => p !== "/" && (pathname === p || pathname.startsWith(p + "/"))
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const role = request.cookies.get(ROLE_COOKIE)?.value;

  // Owner routes require the owner role.
  if (pathname === "/owner" || pathname.startsWith("/owner/")) {
    if (!role) {
      const url = new URL("/sign-in", request.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    if (role !== "owner") {
      return NextResponse.redirect(new URL("/home", request.url));
    }
    return NextResponse.next();
  }

  if (isPublic(pathname)) return NextResponse.next();

  // Everything else (user app) requires any authenticated role.
  if (!role) {
    const url = new URL("/sign-in", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|brand/|icons/|.*\\.(?:png|jpe?g|webp|svg|ico|gif|avif|webmanifest)$).*)"],
};
