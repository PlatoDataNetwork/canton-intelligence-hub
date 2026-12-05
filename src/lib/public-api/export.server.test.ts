import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectExport } from "./export.server";
import { parseExport } from "./export";
const db = vi.hoisted(() => {
  const chain: Record<string, unknown> = { count: 0, error: null, data: [] };
  for (const method of ["select", "neq", "order", "gte", "ilike", "eq", "in"]) chain[method] = vi.fn(() => chain);
  const range = vi.fn(async (): Promise<{ data: Record<string, unknown>[]; error: null }> => ({ data: [], error: null }));
  chain["range"] = range;
  return { chain, range, from: vi.fn(() => chain) };
});
vi.mock("@/lib/server/public-db", () => ({ publicDb: () => db }));
describe("export dataset selection", () => {
  beforeEach(() => vi.restoreAllMocks());
  it("keeps available full text and explicitly labels summary-only records in the same page", async () => {
    db.range.mockResolvedValueOnce({ data: [
      { id: "full", url: "https://example.org/full", title: "Full Canton article", source_type: "web", published_at: "2026-12-05T07:00:00Z" },
      { id: "summary", url: "https://example.org/summary", title: "Canton summary", description: "Original summary.", source_type: "web", published_at: "2026-12-05T06:00:00Z" },
    ], error: null });
    const articleChain = { select: vi.fn(), eq: vi.fn(), in: vi.fn() };
    articleChain.select.mockReturnValue(articleChain);
    articleChain.eq.mockReturnValue(articleChain);
    articleChain.in.mockResolvedValue({ data: [{ url: "https://example.org/full", article: { markdown: "Exact available full text.", sourceUrl: "https://example.org/full" } }], error: null });
    db.from.mockReturnValueOnce(db.chain).mockReturnValueOnce(articleChain);
    const url = new URL("https://canton.w3ai.io?silos=signals&limit=2");
    const records = (await collectExport(new Request(url), parseExport(url)))["signals"]?.records ?? [];
    expect(records).toHaveLength(2);
    expect(records[0]?.content_markdown).toBe("Exact available full text.");
    expect(records[0]?.data).toMatchObject({ full_article_available: true, content_status: "full_article" });
    expect(records[1]?.content_markdown).toBe("Original summary.");
    expect(records[1]?.data).toMatchObject({ full_article_available: false, content_status: "archived_summary_only" });
    expect(records[1]?.source_urls).toEqual(["https://example.org/summary"]);
  });
  it("excludes GitHub from archived signals and labels missing article bodies", async () => {
    const url = new URL("https://canton.w3ai.io/api/public/v1/export/data.json?silos=signals&limit=5");
    const result = await collectExport(new Request(url), parseExport(url));
    const records = result["signals"]?.records ?? [];
    expect(records.length).toBe(5);
    for (const record of records) {
      const data = record.data as Record<string, unknown>;
      expect(data["source_type"]).not.toBe("github");
      expect(data["content_status"]).toBe("archived_summary_only");
      expect(data["full_article_available"]).toBe(false);
    }
  });
  it("pages archived signals without duplicates", async () => {
    const url1 = new URL("https://canton.w3ai.io?silos=signals&limit=2&page=1");
    const url2 = new URL("https://canton.w3ai.io?silos=signals&limit=2&page=2");
    const first = await collectExport(new Request(url1), parseExport(url1));
    const second = await collectExport(new Request(url2), parseExport(url2));
    expect(first["signals"]?.next_page).toBe(2);
    const ids = first["signals"]?.records.map(r => r.id) ?? [];
    expect(second["signals"]?.records.length).toBe(2);
    for (const r of second["signals"]?.records ?? []) expect(ids).not.toContain(r.id);
  });
  it("marks absent calendar snapshots instead of inventing events", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ error: "No snapshot" }, { status: 503 }));
    const url = new URL("https://canton.w3ai.io?silos=calendar");
    const result = await collectExport(new Request(url), parseExport(url));
    expect(result["calendar"]?.records).toEqual([]);
    expect(result["calendar"]?.unavailable_reason).toBe("No readable calendar snapshot is available in this project yet.");
  });
});