"use client";

/** Root-layout failure fallback (Cycle 3): must render its own
 *  html/body since the root layout itself failed. Inline styles only —
 *  globals.css may be part of what broke. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#05060f", color: "#e2e8f0", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div>
            <h1 style={{ fontSize: 36, marginBottom: 8 }}>A spell fizzled</h1>
            <p style={{ opacity: 0.8, marginBottom: 20 }}>
              Magic of AI Multiverse hit a snag loading. Your creations are safe — try again.
            </p>
            <button
              onClick={() => reset()}
              style={{ background: "#7c3aed", color: "#fff", padding: "12px 24px", minHeight: 44, borderRadius: 999, fontWeight: 700, border: "none", cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
