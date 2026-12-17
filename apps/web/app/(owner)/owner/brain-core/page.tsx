import BrainCoreClient from "@/components/BrainCoreClient";

export const metadata = { title: "Brain Core — Owner" };

/**
 * Brain Core — owner-only (Dec 8, 2026 build). One big AI brain: the
 * Brain Core front door (#1, wizard as its face) + three coding engines
 * (#2–4: Template / Scaffold Synthesis, Multi-Agent Pipeline, Test-Driven
 * Self-Repair) + fifty cores (#5–54: Research, Integration, Upgrade,
 * Self-Improvement, Self-Evolving + Self-Healing, Universal Generation,
 * Key Detector, Code Gap Detector, Dependency Detector, Performance
 * Detector, Security + Health Detector, Financial, Business, Promoting,
 * Tax, Paperwork + Documents, Crypto, Speed, Long-Context, Local Models,
 * OpenRouter, Voice, Vision, Image + Media, Search + Knowledge,
 * Automation + Offline, Payment, Withdrawal, Speech-to-Speech, AI Avatar Maker,
 * Character Maker, 3D Model Maker, Cartoon Maker, Voice Maker, App + Website Maker,
 * TV Show + Movie Maker, Episode Maker, Audiobook Maker, Comic Audiobook Maker,
 * Moving Picture Book Maker, Novel Builder, API Maker, UI Maker, Companion Maker,
 * Combiner, World Building, Security + Copyright, Social Media, Publishing,
 * App Connector), all plugged into the big AI
 * Motherboard at the center of the panel, plus the 2-hour core update
 * cycle and the 24-hour app upgrade cycle, with a "Build me X" interface and full task history. Owner-only:
 * the (owner) layout
 * redirects non-owners, the proxy (/api/backend/*) requires the owner
 * session, and every /v1/brain/* endpoint requires the owner role
 * server-side.
 */
export default function BrainCorePage() {
  return <BrainCoreClient />;
}
