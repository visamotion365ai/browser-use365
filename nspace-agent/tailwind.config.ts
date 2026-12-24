import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#075E54",
          50: "#EAF7F4",
          100: "#CDEDE6",
          200: "#9AD8CB",
          300: "#5FB9A9",
          400: "#2E9484",
          500: "#0F7668",
          600: "#075E54",
          700: "#064A42",
          800: "#053A34",
          900: "#042A26",
        },
        accent: {
          DEFAULT: "#F59E0B",
          50: "#FFFBEB",
          100: "#FEF3C7",
          200: "#FDE68A",
          600: "#D97706",
        },
        success: "#10B981",
        danger: "#EF4444",
        canvas: "#FAFAFA",
        line: "#E5E7EB",
      },
      borderRadius: {
        "4xl": "24px",
        "5xl": "32px",
      },
      boxShadow: {
        composer: "0 8px 30px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04)",
        card: "0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.04)",
        float: "0 16px 40px rgba(15, 23, 42, 0.12)",
      },
      transitionTimingFunction: {
        spring: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Display",
          "SF Pro Text",
          "Segoe UI",
          "Inter",
          "system-ui",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
