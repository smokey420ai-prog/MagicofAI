import type { Metadata, Viewport } from "next";
import "./globals.css";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import OfflineBanner from "@/components/OfflineBanner";
import InitialSplash from "@/components/InitialSplash";
import dynamic from "next/dynamic";
const Starfield = dynamic(() => import("@/components/Starfield"));
const VoiceCommandBar = dynamic(() => import("@/components/VoiceCommandBar"));
const ServerSyncBridge = dynamic(() => import("@/components/ServerSyncBridge"));
const CreditShortfallWatcher = dynamic(() => import("@/components/CreditShortfallWatcher"));

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#7c3aed",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://magic-of-ai-ai-open-world.vercel.app"),
  title: {
    default: "Magic of AI Multiverse",
    template: "%s · Magic of AI Multiverse",
  },
  description:
    "One platform for AI-powered creation — social feed, your own AI assistant avatar + companion, creator studios, and marketplace.",
  openGraph: {
    title: "Magic of AI Multiverse",
    description:
      "Create entire worlds with your AI companion — stories, art, music, voices, audiobooks and avatars in one galaxy-themed platform.",
    siteName: "Magic of AI Multiverse",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Magic of AI Multiverse — orb-galaxy emblem" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Magic of AI Multiverse",
    description:
      "Create entire worlds with your AI companion — stories, art, music, voices, audiobooks and avatars.",
    images: ["/og-image.png"],
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Magic of AI Multiverse",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" as="image" href="/brand/wizard-dragon-loading.webp" fetchPriority="high" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(sessionStorage.getItem('moa-splash-seen'))document.documentElement.classList.add('splash-seen')}catch(e){}",
          }}
        />
      </head>
      <body>
        <a href="#main-content" className="skip-link">Skip to content</a>
        <InitialSplash />
        <ServiceWorkerRegister />
        <OfflineBanner />
        <ServerSyncBridge /><CreditShortfallWatcher /><VoiceCommandBar /><Starfield />
        {children}
      </body>
    </html>
  );
}
