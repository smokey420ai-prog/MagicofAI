/** @type {import('next').NextConfig} */

// Security headers (Round 2, Dec 19, 2026 — live eval found the home
// page missing CSP / X-Content-Type-Options). CSP is tuned to not
// break the Galaxy/Three.js experience: inline styles/scripts (Next
// runtime + shader canvases), blob/data media (generated images,
// audio, workers), https images/media (provider + stock URLs), and
// Stripe checkout form posts. No third-party script origins.
// v46: frame-ancestors 'self' / SAMEORIGIN so the avatar VR app
// screen can embed our own pages; third-party framing stays blocked.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: wss:",
  "worker-src 'self' blob:",
  "frame-src 'self' https: blob:",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), geolocation=(), payment=(self \"https://js.stripe.com\"), microphone=(self)",
  },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
];

const nextConfig = {
  reactStrictMode: true,
  // v41 runtime/perf evidence: experimental.optimizePackageImports
  // (["three","shaders"] — the heavy libs actually used) was tried
  // and REVERTED: production build shared First Load rose
  // 88.5 -> 88.6 kB with no route win, so it stays queued until a
  // Next upgrade re-measures it. No next/image usage exists in
  // app/components/lib, so images.formats (avif/webp) is
  // intentionally not set — add it with the first next/image
  // adoption. No major Next/React version jump in this slice.
  async redirects() {
    return [
      { source: "/privacy", destination: "/legal/privacy", permanent: false },
      { source: "/terms", destination: "/legal/terms", permanent: false },
      { source: "/refunds", destination: "/legal/refunds", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // The service worker script itself must never be HTTP-cached,
        // or phones keep running the previous release's worker/shell
        // and updates look "not live" (Dec 23, 2026 fix).
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        // Rescue page must never be HTTP-cached, or a phone stuck on
        // the old shell could be served a stale copy of the fixer.
        source: "/update",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
      {
        source: "/manifest.webmanifest",
        headers: [{ key: "Cache-Control", value: "no-cache, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
