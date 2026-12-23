import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#050a0c",
        void: "#030708",
        ocean: "#050b0c",
        surface: "#081014",
        "surface-alt": "#0a1419",
        border: {
          DEFAULT: "#0f3d3e",
          active: "#10b981",
          teal: "#2dd4bf",
        },
        emerald: {
          land: "#092620",
          hover: "#14532d",
        },
        slate: {
          muted: "#64748b",
        },
        telemetry: {
          info: "#2dd4bf",
          warn: "#f59e0b",
          breach: "#ef4444",
          ok: "#10b981",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      keyframes: {
        pulseRing: {
          "0%": { transform: "scale(1)", opacity: "0.85" },
          "100%": { transform: "scale(3.6)", opacity: "0" },
        },
        scanLine: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100vh)" },
        },
        blink: {
          "0%, 49%": { opacity: "1" },
          "50%, 100%": { opacity: "0" },
        },
      },
      animation: {
        "pulse-ring": "pulseRing 2s cubic-bezier(0.215, 0.61, 0.355, 1) infinite",
        "scan-line": "scanLine 8s linear infinite",
        blink: "blink 1.1s step-end infinite",
      },
    },
  },
  plugins: [],
};

export default config;
