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
        // Inspired by ARBA ARATZOT 37 TEL AVIV logo: botanical olive green, sage teal & warm cream
        brand: {
          50: "#f4f8ec",
          100: "#e6efd6",
          200: "#cee0b0",
          300: "#aec981",
          400: "#8eb256",
          500: "#72983b",
          600: "#5c7f2e",
          700: "#496525",
          800: "#3b5120",
          900: "#2e3f1a",
        },
        sage: {
          50: "#eff7f5",
          100: "#d9ede9",
          200: "#b5dcd4",
          500: "#5d9e91",
          600: "#478578",
          700: "#396c62",
        },
        cream: {
          50: "#fbf9f4",
          100: "#f5efe2",
          200: "#ebe1cd",
        },
        ink: {
          900: "#1f3b47",
        },
      },
    },
  },
  plugins: [],
};

export default config;
