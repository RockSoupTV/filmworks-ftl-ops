/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#070c18",
          900: "#0b1120",
          800: "#111827",
          700: "#1e293b"
        }
      }
    }
  },
  plugins: []
};
