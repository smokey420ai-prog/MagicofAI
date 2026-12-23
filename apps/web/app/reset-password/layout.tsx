import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new Magic of AI Multiverse password.",
  alternates: { canonical: "/reset-password" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
