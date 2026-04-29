import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#EAE8E2",
        canvasDark: "#1B1A17",
        ink: "#2A2823",
        accent: "#C9A88A",
      },
      fontFamily: {
        sans: ['"Inter"', "ui-sans-serif", "system-ui", "sans-serif"],
        display: ['"DM Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      letterSpacing: {
        tightish: "-0.025em",
        displayTight: "-0.05em",
      },
      keyframes: {
        revealFlow: {
          "0%": { opacity: "0", transform: "translateY(40px) scale(0.98)", filter: "blur(12px)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)", filter: "blur(0)" },
        },
        scrollPartners: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-100%)" },
        },
        breathe: {
          "0%, 100%": { transform: "scale(1)", opacity: "0.6" },
          "50%": { transform: "scale(1.08)", opacity: "1" },
        },
      },
      animation: {
        revealFlow: "revealFlow 1.2s cubic-bezier(0.2, 0.6, 0.2, 1) both",
        scrollPartners: "scrollPartners 40s linear infinite",
        breathe: "breathe 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
