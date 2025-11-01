import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#0b7285",
          50: "#e6f6f9",
          100: "#ccebf1",
          200: "#99d7e3",
          300: "#66c2d6",
          400: "#33aec8",
          500: "#069abc",
          600: "#058aa8",
          700: "057892",
          800: "#04657b",
          900: "#034b57"
        }
      }
    }
  },
  plugins: []
};

export default config;
