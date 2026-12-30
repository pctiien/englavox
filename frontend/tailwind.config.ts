import type { Config } from "tailwindcss";

// Colour tokens are CSS variables (see globals.css) so the same utility classes
// work in light and dark mode. `rgb(var(--token) / <alpha-value>)` keeps the
// opacity modifiers (e.g. bg-white/80) working.
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: token("brand"),
          deep: token("brand-deep"),
          soft: token("brand-soft"),
        },
        mint: token("mint"),
        ink: token("ink"),
        muted: token("muted"),
        page: token("page"),
        line: token("line"),
        amber: {
          DEFAULT: token("amber"),
          deep: token("amber-deep"),
          soft: token("amber-soft"),
        },
        danger: token("danger"),
        surface: token("surface"),
        "surface-2": token("surface-2"),
        "surface-3": token("surface-3"),
        "danger-soft": token("danger-soft"),
        "gram": token("gram"),
        "gram-soft": token("gram-soft"),
        "vocab": token("vocab"),
        "vocab-soft": token("vocab-soft"),
        "phrase": token("phrase"),
        "phrase-ink": token("phrase-ink"),
      },
      borderRadius: { card: "16px" },
      boxShadow: {
        card: "0 18px 40px rgb(0 0 0 / var(--shadow-strength))",
        soft: "0 6px 16px rgb(0 0 0 / calc(var(--shadow-strength) * 0.8))",
      },
      keyframes: {
        floatY: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-9px)" },
        },
        floatX: {
          "0%,100%": { transform: "translate(0,0)" },
          "50%": { transform: "translate(6px,-6px)" },
        },
        pulseRing: {
          "0%": { transform: "scale(.85)", opacity: ".7" },
          "70%": { transform: "scale(1.35)", opacity: "0" },
          "100%": { opacity: "0" },
        },
        wavebar: {
          "0%,100%": { transform: "scaleY(.35)" },
          "50%": { transform: "scaleY(1)" },
        },
        fadeInUp: {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        floatY: "floatY 5s ease-in-out infinite",
        floatX: "floatX 6s ease-in-out infinite",
        pulseRing: "pulseRing 2.4s ease-out infinite",
        wavebar: "wavebar 1.1s ease-in-out infinite",
        fadeInUp: "fadeInUp .6s ease both",
        shimmer: "shimmer 1.6s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;
