import { describe, it, expect, vi, beforeEach } from "vitest";
import { EXPORT_USAGE, formatExport, parseExport, type ExportRecord } from "./export";
import { exportAccess } from "./export-auth";
import { sha256 } from "./core";

const mocks = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const is = vi.fn(() => ({ maybeSingle }));
  const eq = vi.fn(() => ({ is }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  return { maybeSingle, is, eq, select, from, rpc: vi.fn() };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mocks }));
const key = "csk_" + "a".repeat(32);
const request = () => new Request("https://canton.w3ai.io/api/public/v1/export/data.json", { headers: { "x-api-key": key } });
const record: ExportRecord = { id: "signal-42", silo: "signals", title: "Finance & <Security>", url: "https://canton.w3ai.io/feed/finance-security", content_markdown: "Facts only. [Original](https://example.org/article)", source_urls: ["https://example.org/article"], published_at: "2026-11-26T14:39:00Z", snapshot_at: "2026-11-26T14:40:00Z", data: { revenue: null } };
describe("data export rules", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.maybeSingle.mockResolvedValue({ data: { id: "test-key" }, error: null }); });
  it("permits requests beyond existing v1 quotas without consuming usage", async () => {
    expect(EXPORT_USAGE.per_day).toBeNull(); expect(EXPORT_USAGE.per_minute).toBeNull();
    for (let i = 0; i < 61; i++) expect(await exportAccess(request())).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.eq).toHaveBeenCalledWith("key_hash", await sha256(key));
  });
  it("rejects missing, unknown and revoked credentials", async () => {
    expect((await exportAccess(new Request("https://canton.w3ai.io")))?.status).toBe(401);
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect((await exportAccess(request()))?.status).toBe(401);
    expect(mocks.is).toHaveBeenCalledWith("revoked_at", null);
  });
  it("exports only chosen silos and rejects arbitrary names", () => {
    const opts = parseExport(new URL("https://canton.w3ai.io?silos=signals,research,signals"));
    expect(opts.silos).toEqual(["signals", "research"]);
    expect(() => parseExport(new URL("https://canton.w3ai.io?silos=agent_exchanges"))).toThrow();
  });
  it("has unlimited page requests but bounds individual files", () => {
    expect(parseExport(new URL("https://canton.w3ai.io?page=501&limit=100")).page).toBe(501);
    expect(() => parseExport(new URL("https://canton.w3ai.io?limit=101"))).toThrow();
  });
  it("preserves original links, dates, content and structured data in JSON Feed", () => {
    const feed = JSON.parse(formatExport("json", [record], { page: 1 }, "Disclosure"));
    expect(feed.version).toBe("https://jsonfeed.org/version/1.1");
    expect(feed.items[0].date_published).toBe("2026-11-26T14:39:00Z");
    expect(feed.items[0]._canton.source_urls).toEqual(["https://example.org/article"]);
    expect(feed.items[0].content_text).toBe(record.content_markdown);
    expect(feed.items[0]._canton.data).toEqual({ revenue: null });
    expect(feed._canton.disclosure).toBe("Disclosure");
  });
  it("escapes XML data and preserves stable RSS identifiers", () => {
    const rss = formatExport("rss", [record], { next_page: 2 }, "Disclosure & rights");
    expect(rss).toContain("<guid isPermaLink=\"false\">signals:signal-42</guid>");
    expect(rss).toContain("Finance &amp; &lt;Security&gt;");
    expect(rss).toContain("Thu, 26 Nov 2026 14:39:00 GMT");
    expect(rss).toContain("Disclosure &amp; rights");
  });
  it("retains provenance and full body in Markdown", () => {
    const markdown = formatExport("md", [record], { page: 1 }, "Disclosure");
    expect(markdown).toContain(record.content_markdown);
    expect(markdown).toContain("Snapshot: 2026-11-26T14:40:00Z");
    expect(markdown).toContain("Sources: https://example.org/article");
  });
});