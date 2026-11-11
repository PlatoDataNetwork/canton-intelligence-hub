// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/* The static Canton app is hosted byte-for-byte at public/canton/index.html.
   Production serves that file directly; in dev, TanStack's SPA fallback claims
   the path first, so serve it from a pre-enforced middleware. */
const cantonEntry = path.join(path.dirname(fileURLToPath(import.meta.url)), "public", "canton", "index.html");
const CANTON_PATHS = new Set(["/canton", "/canton/index.html"]);

const cantonDevEntry = (): Plugin => ({
  name: "canton-dev-entry",
  enforce: "pre",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = ((req?.url || "").split("?")[0] || "").replace(/\/+$/, "") || "/";
      if (!CANTON_PATHS.has(url) || !res) return next();
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(readFileSync(cantonEntry));
    });
  },
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = ((req?.url || "").split("?")[0] || "").replace(/\/+$/, "") || "/";
      if (!CANTON_PATHS.has(url) || !res) return next();
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(readFileSync(cantonEntry));
    });
  },
});

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [cantonDevEntry()],
  },
});
