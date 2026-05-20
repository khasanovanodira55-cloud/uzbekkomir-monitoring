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
        brand: {
          DEFAULT: "#0EA5A4",
          dark:    "#0F766E",
          soft:    "#CCFBF1",
        },
        ink: {
          DEFAULT: "#0F172A",
          soft:    "#334155",
          muted:   "#64748B",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          alt:     "#F8FAFC",
          border:  "#E2E8F0",
        },
        danger:  "#DC2626",
        warn:    "#F59E0B",
        success: "#16A34A",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 2px 16px rgba(15, 23, 42, 0.06)",
      },
    },
  },
  plugins: [],
};
export default config;
