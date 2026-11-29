import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectExport } from "./export.server";
import { parseExport } from "./export";
const db = vi.hoisted(() => {
  const chain: Record<string, unknown> = { count: 0, error: null, data: [] };
  for (const method of ["select", "neq", "order", "gte", "ilike", "eq", "in"]) chain[method] = vi.fn(() => chain);
  chain["range"] = vi.fn(async () => ({ data: [], error: null }));
  return { from: vi.fn(() => chain) };
});
vi.mock("@/lib/server/public-db", () => ({ publicDb: () => db }));
describe("export dataset selection", () => {
  beforeEach(() => vi.restoreAllMocks());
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