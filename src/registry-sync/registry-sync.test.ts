import { afterEach, describe, expect, it, vi } from "vitest";
import { runRegistrySync } from "./registry-sync.server";
const db = vi.hoisted(() => ({ from: vi.fn(), runs: vi.fn(async () => ({ error: null })) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
vi.mock("./registry-parse", () => ({ norm: (s: string) => s, domainOf: (s: string) => s, parseOfficialModals: () => [], cctoolsSlugs: () => ["existing"], buildCctoolsProject: () => null, buildOfficialProject: () => null }));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("independent directory source refresh", () => {
  it("starts CC Tools without waiting for failed official directory requests and records the failure", async () => {
    db.from.mockImplementation((table: string) => table === "registry_sync_runs" ? { insert: db.runs } : { select: vi.fn(async () => ({ data: [] })) });
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes("cantonecosystem.com")) throw new Error("Official source timed out");
      return new Response("<urlset/>");
    });
    vi.stubGlobal("fetch", fetcher);
    const run = await runRegistrySync();
    expect(fetcher).toHaveBeenCalledTimes(8); // six official pages, one sitemap, one fresh profile
    expect(fetcher).toHaveBeenCalledWith("https://www.cantonecosystem.com/?f30afd7b_page=2", expect.any(Object));
    expect(run.cctools_seen).toBe(1);
    expect(run.error).toContain("Official source timed out");
    expect(db.runs).toHaveBeenCalledWith(expect.objectContaining({ ok: false, cctools_seen: 1 }));
  });
});
