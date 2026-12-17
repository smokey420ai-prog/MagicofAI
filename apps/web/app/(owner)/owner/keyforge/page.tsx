import KeyForgeClient from "@/components/KeyForgeClient";

export const metadata = { title: "KeyForge — Owner" };

/**
 * KeyForge — owner-only integration manager (V4 §§19, 37; GOD §12).
 * Owner-only: the (owner) layout redirects non-owners, and every
 * /keyforge endpoint requires the owner role server-side.
 */
export default function KeyForgePage() {
  return <KeyForgeClient />;
}
