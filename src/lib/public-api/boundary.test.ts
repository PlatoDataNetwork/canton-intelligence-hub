import { describe, expect, it } from "vitest";
import { apiBoundary, apiMethods } from "./boundary";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { API_ROUTE_METHODS } from "./route-catalog";

describe("API routes never fall through to website HTML", () => {
  it.each(["/api/public/v2/not-a-real-endpoint", "/api/public/v1/signals", "/api/typo", "/api/"])("returns typed 404 for %s", async path => {
    const response = apiBoundary(new Request(`https://canton.w3ai.io${path}`));
    expect(response?.status).toBe(404);
    expect(response?.headers.get("content-type")).not.toContain("text/html");
    expect(await response?.json()).toEqual({ error: { code: "not_found", message: "The requested API resource was not found." } });
  });
  it.each(["POST", "PUT", "PATCH", "DELETE"])("rejects %s on health with typed 405 and Allow", async method => {
    const response = apiBoundary(new Request("https://canton.w3ai.io/api/public/v2/health", { method }));
    expect(response?.status).toBe(405);
    expect(response?.headers.get("allow")).toBe("OPTIONS, GET");
    expect((await response?.json()).error.code).toBe("method_not_allowed");
    expect(response?.headers.get("content-type")).not.toContain("text/html");
  });
  it("preserves registered routes including dynamic paths and V1", () => {
    expect(apiBoundary(new Request("https://canton.w3ai.io/api/public/v1/projects/digital-asset"))).toBeNull();
    expect(apiMethods("/api/public/sip/analyst-research")).toContain("POST");
    expect(apiMethods("/api/public/ai-proxy/chat/completions")).toBeUndefined();
    expect(apiBoundary(new Request("https://canton.w3ai.io/research"))).toBeNull();
    expect(apiBoundary(new Request("https://canton.w3ai.io/api?v=v2"))).toBeNull();
  });
  it("the method catalog covers every API source route", () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]);
    for (const path of files("src/routes/api").filter(path => /\.tsx?$/.test(path) && !/\.test\./.test(path))) {
      const source = readFileSync(path, "utf8");
      const route = source.match(/createFileRoute\(["']([^"']+)["']\)/)?.[1];
      const methods = [...new Set([...source.matchAll(/\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*:/g)].map(match => match[1]))];
      expect(API_ROUTE_METHODS.find(row => row.path === route)?.methods).toEqual(methods);
    }
  });
});
