/* Share Magic of AI Multiverse — app/website link sharing (Dec 19, 2026).
 * Web Share API on mobile; platform share-intent links as fallback.
 * Copy is accurate: 154 makers, six tiers ($5/$10/$20/$50/$70/$100; Universe = all features, Multiverse = all features + most credits/lowest costs/highest caps), 7-day trial with 15,000 credits,
 * cloud network only. Mirrors GET /v1/share/config on the API. */

export const APP_URL = "https://magic-of-ai-ai-open-world.vercel.app";
export const SHARE_TITLE = "Magic of AI Multiverse — Wish Upon a Galaxy Star";
export const SHARE_TEXT =
  "Magic of AI Multiverse: 154 Galaxy AI makers, your AI assistant avatar companion, movies, stories, music, comics and characters from one prompt. 7-day free trial with 15,000 credits, plans from $5/month. All in the cloud — no device needs to be connected.";

export interface ShareTarget {
  platform: string;
  label: string;
  icon: string;
  href: string;
}

export function shareTargets(url: string = APP_URL, text: string = SHARE_TEXT, title: string = SHARE_TITLE): ShareTarget[] {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  const ti = encodeURIComponent(title);
  return [
    { platform: "facebook", label: "Facebook", icon: "📘", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { platform: "x", label: "X", icon: "𝕏", href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { platform: "whatsapp", label: "WhatsApp", icon: "💬", href: `https://wa.me/?text=${t}%20${u}` },
    { platform: "telegram", label: "Telegram", icon: "✈️", href: `https://t.me/share/url?url=${u}&text=${t}` },
    { platform: "reddit", label: "Reddit", icon: "👽", href: `https://www.reddit.com/submit?url=${u}&title=${ti}` },
    { platform: "linkedin", label: "LinkedIn", icon: "💼", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { platform: "pinterest", label: "Pinterest", icon: "📌", href: `https://pinterest.com/pin/create/button/?url=${u}&description=${t}` },
    { platform: "email", label: "Email", icon: "✉️", href: `mailto:?subject=${ti}&body=${t}%0A%0A${u}` },
  ];
}
