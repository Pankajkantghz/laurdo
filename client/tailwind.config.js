/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1d2823",
        moss: "#d9f36a",
        paper: "#f7f8f5",
        muted: "#76817a",
      },
      boxShadow: {
        card: "0 12px 40px rgba(25, 43, 34, .055)",
      },
    },
  },
  plugins: [],
};
