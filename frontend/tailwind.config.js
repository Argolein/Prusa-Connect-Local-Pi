/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Prusa Connect-inspired palette
        bg: {
          base: "#0e1014",
          panel: "#171a20",
          card: "#1d2026",
          hover: "#252830",
          border: "#2a2e36",
        },
        accent: {
          DEFAULT: "#fa6831", // Prusa orange
          hover: "#ff7c4d",
          muted: "#3a2218",
        },
        text: {
          primary: "#e8e9ed",
          secondary: "#a4a8b2",
          muted: "#6d7280",
        },
        state: {
          ok: "#3ec574",
          warn: "#e6b13b",
          err: "#ef5350",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        mono: ["JetBrains Mono", "ui-monospace", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};
