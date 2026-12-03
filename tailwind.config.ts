import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        void: "#080B12",
        abyss: "#0B101B",
        panel: "#101827",
        "panel-light": "#141E31",
        ice: "#E5E7EB",
        mist: "#8491A5",
        cyan: "#38BDF8",
        violet: "#7C3AED",
        "violet-deep": "#4C1D95",
        gold: "#EAB308",
      },
      fontFamily: {
        sans: ["Inter Variable", "Inter", "system-ui", "sans-serif"],
        display: ["Orbitron", "Inter Variable", "sans-serif"],
      },
      boxShadow: {
        panel: "0 24px 80px -32px rgba(0,0,0,0.9)",
        cyan: "0 0 32px -8px rgba(56,189,248,0.55)",
        violet: "0 0 36px -8px rgba(124,58,237,0.55)",
      },
      backgroundImage: {
        "grid-faint":
          "linear-gradient(to right, rgba(148,163,184,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.05) 1px, transparent 1px)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "0.55" },
          "50%": { opacity: "1" },
        },
        scan: {
          "0%": { transform: "translateY(-120%)" },
          "100%": { transform: "translateY(420%)" },
        },
        spin: {
          to: { transform: "rotate(360deg)" },
        },
        "spin-slow": {
          to: { transform: "rotate(360deg)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
        "glow-breathe": {
          "0%, 100%": { opacity: "0.45", transform: "scale(1)" },
          "50%": { opacity: "0.85", transform: "scale(1.05)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.55s cubic-bezier(0.22,1,0.36,1) both",
        "fade-in": "fade-in 0.4s ease-out both",
        "pulse-soft": "pulse-soft 3.2s ease-in-out infinite",
        scan: "scan 5.5s linear infinite",
        "spin-slow": "spin-slow 32s linear infinite",
        shimmer: "shimmer 2.8s linear infinite",
        float: "float 6s ease-in-out infinite",
        "glow-breathe": "glow-breathe 5s ease-in-out infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
