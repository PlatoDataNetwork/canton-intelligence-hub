// @vitest-environment node
/**
 * Real HTTP status codes from a running dev server. Rendering a 404 component is not a 404: a route with
 * ssr:false once answered 200 and drew "not found" only in the browser (a soft 404 that crawlers index).
 * Every dashboard runs this suite against its own company files, so the expectations follow the ACTIVE
 * config: an enabled alias redirects (307), a disabled one is a true 404. Never assume the example's aliases.
 */
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type ViteDevServer } from "vite";

import config from "@/dashboard.config";
import snapshot from "@/dashboard.data.json";

const ROOT = path.resolve(__dirname, "../..");
let server: ViteDevServer;
let base = "";

beforeAll(async () => {
  server = await createServer({
    root: ROOT,
    logLevel: "silent",
    server: { port: 0, strictPort: false },
  });
  await server.listen();
  const a = server.httpServer?.address();
  base = `http://localhost:${typeof a === "object" && a ? a.port : 0}`;
}, 60_000);

afterAll(async () => {
  await server?.close();
});

const status = async (p: string) => (await fetch(base + p, { redirect: "manual" })).status;
const on = (a: string) => (config.aliases ?? []).includes(a as never);
const known = (snapshot as { campaigns?: { id: string }[] }).campaigns?.[0]?.id;

describe("HTTP status", () => {
  it("serves the dashboard", async () => {
    expect(await status("/")).toBe(200);
  });
  it(`answers /intelligence with ${on("intelligence") ? "a redirect" : "a real 404"}`, async () => {
    expect(await status("/intelligence")).toBe(on("intelligence") ? 307 : 404);
  });
  it(`answers /pr/<campaign> with ${on("pr") ? "a redirect for a known campaign" : "a real 404"}`, async () => {
    if (known) expect(await status(`/pr/${known}`)).toBe(on("pr") ? 307 : 404);
    expect(await status("/pr/no-such-campaign")).toBe(404);
  });
  it("answers an unknown path with 404", async () => {
    expect(await status("/no-such-page")).toBe(404);
  });
});
