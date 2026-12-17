import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        galaxy: {
          bg: "#05060f",
          panel: "#0b0d1d",
          violet: "#8b5cf6",
          fuchsia: "#e879f9",
          cyan: "#22d3ee",
          gold: "#fbbf24",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 40px -8px rgba(139, 92, 246, 0.5)",
      },
    },
  },
  plugins: [],
};

export default config;
