import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const CRITICAL_FONT_PATTERNS = [
  /cormorant-garamond-latin-(ext-)?600-normal.*\.woff2$/,
  /plus-jakarta-sans-latin-(ext-)?400-normal.*\.woff2$/,
  /ibm-plex-mono-latin-(ext-)?400-normal.*\.woff2$/,
];

function preloadCriticalFonts(): Plugin {
  return {
    name: "preload-critical-latin-fonts",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        if (!ctx.bundle) return html;

        const preloadTags = Object.keys(ctx.bundle)
          .filter((fileName) =>
            CRITICAL_FONT_PATTERNS.some((pattern) => pattern.test(fileName))
          )
          .sort()
          .map((fileName) => ({
            tag: "link",
            attrs: {
              rel: "preload",
              href: `/${fileName}`,
              as: "font",
              type: "font/woff2",
              crossorigin: "",
            },
            injectTo: "head" as const,
          }));

        return { html, tags: preloadTags };
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadCriticalFonts()],
});
