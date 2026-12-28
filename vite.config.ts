import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig(({ mode }) => ({
  base: mode === "staging" ? "/AMS-staging/" : "/AMS/",
  plugins: [
    react(),
    tailwind(),
    ...(mode !== "test"
      ? [
          {
            name: "staging-index-policy",
            transformIndexHtml() {
              return [
                {tag:"link",attrs:{rel:"manifest",href:mode==="staging"?"/AMS-staging/patrol.webmanifest":"/AMS/patrol.webmanifest"},injectTo:"head" as const},
                ...(mode==="staging"?[{
                  tag: "meta",
                  attrs: { name: "robots", content: "noindex, nofollow" },
                  injectTo: "head" as const,
                }]:[]),
              ];
            },
            generateBundle(_,bundle) {
              const icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#142637"/><path d="M122 383 236 115h40l114 268h-65l-69-178-69 178Z" fill="white"/><circle cx="256" cy="352" r="32" fill="#e9783d"/></svg>';
              this.emitFile({type:"asset",fileName:"patrol.svg",source:icon});
              this.emitFile({type:"asset",fileName:"patrol.webmanifest",source:JSON.stringify({
                name:"AMS Daily Patrol",short_name:"AMS Patrol",start_url:"./#/patrol",scope:"./",display:"standalone",
                theme_color:"#142637",background_color:"#f5f6f8",icons:[{src:"patrol.svg",sizes:"any",type:"image/svg+xml"}]
              })});
              const files=Object.keys(bundle).filter(name=>/\.(css|js)$/.test(name));
              this.emitFile({type:"asset",fileName:"patrol-sw.js",source:readFileSync("src/patrol-worker.txt","utf8")
                .replace("VERSION",JSON.stringify(files.find(x=>x.startsWith("assets/index-")&&x.endsWith(".js"))?.split("/").pop()??"v1"))
                .replace("ASSETS",JSON.stringify(files.concat("patrol.svg","patrol.webmanifest")))});

              if(mode==="staging")this.emitFile({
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
