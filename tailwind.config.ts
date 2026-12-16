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
        brand: {
          50: "#f0f7ff",
          100: "#e0effe",
          200: "#bae0fd",
          300: "#7cc8fb",
          400: "#36aef6",
          500: "#0c93e7",
          600: "#0274c5",
          700: "#035ca0",
          800: "#074e84",
          900: "#0c426e",
        },
        sage: {
          50: "#f2fbf6",
          100: "#e1f7eb",
          200: "#c3eed8",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
        },
      },
    },
  },
  plugins: [],
};

export default config;
