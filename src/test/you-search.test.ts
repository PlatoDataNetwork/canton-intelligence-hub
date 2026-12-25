import { afterEach, describe, expect, it, vi } from "vitest";
import { youSearch } from "@/agent/you-search.server";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("you.com search", () => {
  it("sends the date words the API documents and repeats a refused search with the query alone", async () => {
    vi.stubEnv("YOU_API_KEY", "test");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const calls: URL[] = [];
    vi.stubGlobal("fetch", async (u: string) => {
      calls.push(new URL(u));
      return calls.length === 1
        ? new Response('{"error":"bad setting"}', { status: 422 })
        : Response.json({ results: { web: [{ title: "A", url: "https://a.example", description: "b" }] } });
    });
    const rows = await youSearch({ query: "news", freshness: "week", includeDomains: ["a.example"] });
    expect(calls[0]!.searchParams.get("freshness")).toBe("week");
    expect([...calls[1]!.searchParams.keys()].sort()).toEqual(["count", "query"]);
    expect(rows[0]!.url).toBe("https://a.example");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("news");
  });
});
