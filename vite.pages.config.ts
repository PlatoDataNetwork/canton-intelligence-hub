// Static build of the dashboard for GitHub Pages: `npm run build:pages` writes dist-pages/.
// PAGES_BASE sets the sub-path (default /<repo>/ for https://<org>.github.io/<repo>/).
import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { bootScript } from "./src/dash/boot";
import config from "./src/dashboard.config";

const base = process.env["PAGES_BASE"] ?? "/dashboard-template/";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const head = [
  `<title>${esc(config.title)}</title>`,
  `<meta name="description" content="${esc(config.description)}" />`,
  `<meta property="og:title" content="${esc(config.title)}" />`,
  `<meta property="og:description" content="${esc(config.description)}" />`,
  `<meta property="og:type" content="website" />`,
  `<meta property="og:image" content="${base}icon-512.png" />`,
  `<meta name="twitter:card" content="summary" />`,
  `<link rel="icon" href="${base}favicon.ico" sizes="16x16 32x32 48x48" />`,
  `<link rel="icon" href="${base}favicon-32.png" type="image/png" sizes="32x32" />`,
  `<link rel="apple-touch-icon" href="${base}apple-touch-icon.png" sizes="180x180" />`,
  `<script>${bootScript(config)}</script>`,
].join("\n    ");

export default defineConfig({
  root: path.resolve(__dirname, "pages"),
  base,
  publicDir: path.resolve(__dirname, "public"),
  plugins: [
    react(),
    tailwindcss(),
    { name: "dash-head", transformIndexHtml: (html) => html.replace("<!--dash-head-->", head) },
  ],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  build: { outDir: path.resolve(__dirname, "dist-pages"), emptyOutDir: true },
});
