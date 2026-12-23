import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Magic of AI Multiverse support.",
  alternates: { canonical: "/contact" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
