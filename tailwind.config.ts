import type { Config } from "tailwindcss";

// Charte : specs/06 §3. Les associations texte et fond permises sont celles
// du tableau de contraste de specs/06 §3.1 (rose jamais en texte sur fond clair).
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        rose: { DEFAULT: "#C8825B", light: "#E9A87C" },
        terracotta: { DEFAULT: "#B56A45", deep: "#9C5532" },
        ink: "#2E2A27",
        ivory: "#FBF7F4",
        nude: "#F9E7E1",
        taupe: "#7A6B63",
        sage: "#A8B5A0",
        line: "#E5DDD7",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        text: ["var(--font-text)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        field: "12px",
        card: "24px",
      },
      boxShadow: {
        card: "0 12px 36px -18px rgba(46, 42, 39, 0.18)",
      },
      maxWidth: {
        site: "1280px",
      },
      height: {
        header: "72px",
      },
    },
  },
  plugins: [],
};

export default config;
