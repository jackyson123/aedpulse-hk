import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    screens: {
      sm: "640px",
      md: "768px",
      lg: "960px",
      xl: "1280px",
      "2xl": "1536px",
    },
    extend: {
      colors: {
        aed: {
          50: "#fff1f2",
          100: "#ffe4e6",
          200: "#fecdd3",
          300: "#fda4af",
          400: "#fb7185",
          500: "#f43f5e",
          600: "#dc2626",
          700: "#b91c1c",
          800: "#991b1b",
          900: "#7f1d1d",
          950: "#4c0519",
        },
        pulse: {
          50: "#ecfdf5",
          100: "#d1fae5",
          200: "#a7f3d0",
          300: "#6ee7b7",
          400: "#34d399",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
          800: "#065f46",
          900: "#064e3b",
          950: "#022c22",
        },
        ink: {
          50: "#f8fafc",
          100: "#f1f5f9",
          200: "#e2e8f0",
          300: "#cbd5e1",
          400: "#94a3b8",
          500: "#64748b",
          600: "#475569",
          700: "#334155",
          800: "#1e293b",
          900: "#0f172a",
          950: "#020617",
        },
        night: {
          900: "#0b1220",
          850: "#0f172a",
          800: "#131c2e",
          700: "#1c2942",
          600: "#2a3a57",
          500: "#3a4d6e",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "Noto Sans HK",
          "Noto Sans TC",
          "PingFang HK",
          "PingFang TC",
          "Microsoft JhengHei",
          "Segoe UI",
          "system-ui",
          "sans-serif",
        ],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 14px 34px -24px rgba(15, 23, 42, 0.28), 0 1px 2px rgba(15, 23, 42, 0.05)",
        lift: "0 22px 48px -24px rgba(15, 23, 42, 0.35)",
        chip: "0 1px 2px rgba(15, 23, 42, 0.08)",
        glow: "0 0 0 1px rgba(220, 38, 38, 0.28), 0 12px 30px -16px rgba(220, 38, 38, 0.7)",
        green: "0 10px 24px -14px rgba(5, 150, 105, 0.75)",
        red: "0 12px 26px -14px rgba(220, 38, 38, 0.75)",
      },
      keyframes: {
        riseIn: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        popIn: {
          "0%": { opacity: "0", transform: "scale(0.94) translateY(6px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        heartPop: {
          "0%": { transform: "scale(1)" },
          "45%": { transform: "scale(1.28)" },
          "100%": { transform: "scale(1)" },
        },
        pulseRing: {
          "0%": { transform: "scale(0.72)", opacity: "0.75" },
          "80%, 100%": { transform: "scale(2.15)", opacity: "0" },
        },
        softBob: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-3px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
      },
      animation: {
        riseIn: "riseIn 420ms cubic-bezier(0.16, 1, 0.3, 1) both",
        fadeIn: "fadeIn 280ms ease-out both",
        popIn: "popIn 240ms cubic-bezier(0.16, 1, 0.3, 1) both",
        heartPop: "heartPop 300ms cubic-bezier(0.16, 1, 0.3, 1)",
        pulseRing: "pulseRing 1.8s cubic-bezier(0.16, 1, 0.3, 1) infinite",
        softBob: "softBob 3.4s ease-in-out infinite",
        shimmer: "shimmer 1.6s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
