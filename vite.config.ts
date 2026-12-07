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
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";
import { workflowsPlugin } from "@lovable.dev/workflows-sdk/vite";

/* The static Canton app is hosted byte-for-byte at public/canton/index.html.
   Production serves that file directly; in dev, TanStack's SPA fallback claims
   the path first, so serve it from a pre-enforced middleware. */
const cantonEntry = path.join(path.dirname(fileURLToPath(import.meta.url)), "public", "canton", "index.html");
const CANTON_PATHS = new Set(["/canton", "/canton/index.html"]);

const cantonDevEntry = (): Plugin => ({
  name: "canton-dev-entry",
  enforce: "pre",
  configureServer(server) {
    // TanStack's development adapter buffers route Response bodies and adds a
    // Content-Length. Pipe this one route directly so the preview has the same
    // incremental behaviour as the Worker response used in production.
    server.middlewares.use(async (req, res, next) => {
      const url = ((req?.url || "").split("?")[0] || "").replace(/\/+$/, "") || "/";
      const STREAM_ROUTES: Record<string, string> = {
        "/api/public/research": "/src/routes/api/public/research.ts",
        "/api/public/analyst-chat": "/src/routes/api/public/analyst-chat.ts",
      };
      if (!STREAM_ROUTES[url] || req?.method !== "POST" || !req || !res) return next();
      try {
        const module = await server.ssrLoadModule(STREAM_ROUTES[url]!);
        const route = module["Route"] as unknown as {
          options: { server: { handlers: { POST: (args: { request: Request }) => Promise<Response> } } };
        };
        const headers = new Headers();
        Object.entries(req.headers).forEach(([key, value]) => {
          if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
          else if (value != null) headers.set(key, value);
        });
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        const request = new Request(`http://${req.headers.host || "localhost:8080"}${req.url || url}`, {
          method: "POST",
          headers,
          body: Buffer.concat(chunks),
          duplex: "half",
        } as RequestInit & { duplex: "half" });
        const response = await route.options.server.handlers.POST({ request });
        res.statusCode = response.status;
        response.headers.forEach((value, key) => {
          if (key.toLowerCase() !== "content-length") res.setHeader(key, value);
        });
        if (!response.body) {
          res.end();
          return;
        }
        res.flushHeaders();
        const reader = response.body.getReader();
        res.on("close", () => {
          if (!res.writableEnded) void reader.cancel();
        });
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) res.write(Buffer.from(value));
        }
        res.end();
      } catch (error) {
        console.error("Direct research stream failed", error);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "The research stream could not be opened." }));
        } else if (!res.writableEnded) res.end();
      }
    });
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
    plugins: [cantonDevEntry(), mcpPlugin(), workflowsPlugin()],
  },
});
