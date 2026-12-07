import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig(({ mode }) => ({
  base: mode === "staging" ? "/AMS-staging/" : "/AMS/",
  plugins: [
    react(),
    tailwind(),
    ...(mode === "staging"
      ? [
          {
            name: "staging-index-policy",
            transformIndexHtml() {
              return [
                {
                  tag: "meta",
                  attrs: { name: "robots", content: "noindex, nofollow" },
                  injectTo: "head" as const,
                },
              ];
            },
            generateBundle() {
              this.emitFile({
                type: "asset",
                fileName: "robots.txt",
                source: "User-agent: *\nDisallow: /\n",
              });
            },
          } satisfies import("vite").Plugin,
        ]
      : []),
  ],
}));
