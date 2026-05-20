import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{vue,ts,tsx}"],
  theme: {
    extend: {
      boxShadow: {
        "soft-md": "0 10px 30px rgba(2, 6, 23, 0.10)",
      },
    },
  },
  plugins: [typography],
} satisfies Config;

