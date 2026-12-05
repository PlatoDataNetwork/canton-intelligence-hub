import { beforeEach, describe, expect, it, vi } from "vitest";
import { handleSignalDownload, handleSignals } from "./handlers";
import { OPENAPI, OPENAPI_V2 } from "./openapi";

const mocks = vi.hoisted(() => ({ access: vi.fn(), collect: vi.fn() }));
vi.mock("./core", async (original) => ({ ...await original<typeof import("./core")>(), forwardIfExternal: vi.fn(async () => null) }));
vi.mock("./export-auth", () => ({ exportAccess: mocks.access }));
vi.mock("./export.server", () => ({ collectExport: mocks.collect }));

describe("direct v2 Signals downloads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.access.mockResolvedValue(null);
    mocks.collect.mockResolvedValue({ signals: { records: [{ id: "signal-1", silo: "signals", title: "Canton update", url: "https://canton.w3ai.io/feed/canton-update", content_markdown: "Verified article text.", published_at: "2026-11-29T12:00:00Z", snapshot_at: "2026-11-29T12:01:00Z", source_urls: ["https://example.org/original"], data: { source_type: "website" } }], next_page: 3, snapshot_at: "2026-11-29T12:01:00Z", unavailable_reason: null } });
  });
  it("forces Signals only while retaining existing search/date/pagination filters", async () => {
    const request = new Request("https://canton.w3ai.io/api/public/v2/signals?q=Canton&since=2026-11-29T00:00:00Z&page=2&limit=10&silos=registry");
    const response = await handleSignals({ request });
    expect(response.status).toBe(200);
    expect(mocks.collect).toHaveBeenCalledWith(request, { silos: ["signals"], q: "Canton", since: "2026-11-29T00:00:00Z", page: 2, limit: 10 });
    const body = await response.json();
    expect(body._canton.schema_version).toBe("2.0");
    expect(body._canton.datasets.signals.next_page).toBe(3);
    expect(body.items[0]._canton.source_urls).toEqual(["https://example.org/original"]);
    expect(response.headers.get("content-disposition")).toContain("canton-signals.json");
  });
  it.each(["json", "rss", "md"])("downloads %s via the same validated selection", async (format) => {
    const response = await handleSignalDownload({ request: new Request("https://canton.w3ai.io/api/public/v2/signals/download/data." + format), params: { format: "data." + format } });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain("canton-signals." + format);
    expect(await response.text()).toContain("Verified article text.");
    expect(mocks.access).toHaveBeenCalledOnce();
  });
  it("denies unauthorized downloads before reading records", async () => {
    mocks.access.mockResolvedValue(new Response(null, { status: 401 }));
    expect((await handleSignals({ request: new Request("https://canton.w3ai.io/api/public/v2/signals") })).status).toBe(401);
    expect(mocks.collect).not.toHaveBeenCalled();
  });
  it.each(["limit=101", "since=invalid", "page=0"])("rejects invalid filters: %s", async (query) => {
    expect((await handleSignals({ request: new Request("https://canton.w3ai.io/api/public/v2/signals?" + query) })).status).toBe(400);
    expect(mocks.collect).not.toHaveBeenCalled();
  });
  it("documents Signals in v2 without adding endpoints to v1", () => {
    expect(OPENAPI_V2.paths).toHaveProperty("/v2/signals");
    expect(OPENAPI_V2.paths).toHaveProperty("/v2/signals/download/data.{format}");
    expect(OPENAPI.paths).not.toHaveProperty("/v1/signals");
  });
});