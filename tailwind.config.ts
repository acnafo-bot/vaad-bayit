import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Heebo", "Assistant", "Segoe UI", "Arial", "sans-serif"],
      },
      colors: {
        // ARBA ARATZOT 37 — Luxury 3D Botanical Palette from Figma
        brand: {
          50: "#f3f7ea",
          100: "#e5efd4",
          200: "#cde0ae",
          300: "#adc980",
          400: "#84a94c",
          500: "#6f9638",
          600: "#5c7f2e",
          700: "#496525",
          800: "#3e5a1e",
          900: "#2c4115",
          950: "#1a280b",
        },
        sage: {
          50: "#eef6f4",
          100: "#d8ece7",
          200: "#b2dad1",
          500: "#5d9e91",
          600: "#478578",
          700: "#3a6e65",
        },
        cream: {
          50: "#faf8f3",
          100: "#f3eee2",
          200: "#e5decb",
        },
        gold: {
          100: "#f8f1e2",
          200: "#efe1c2",
          300: "#e2c997",
          400: "#d4b57c",
          500: "#c9a96e",
          600: "#a9884c",
        },
        obsidian: {
          700: "#1f3b47",
          800: "#182e38",
          900: "#162c36",
          950: "#0f2028",
        },
        ink: {
          900: "#182e38",
        },
      },
    },
  },
  plugins: [],
};

export default config;
