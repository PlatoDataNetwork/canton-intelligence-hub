import { describe, expect, it, vi } from "vitest";
import { scanCantonFeed, selectFeedProjects, type FeedProject } from "@/research/feed.server";
import { searchYou } from "@/research/youcom.server";

vi.mock("@/research/youcom.server", () => ({
  searchYou: vi.fn(async (_query: string, options: { signal?: AbortSignal }) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    if (options?.signal?.aborted) throw new Error("aborted");
    return [];
  }),
}));

const projects: FeedProject[] = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, website: "" }));

describe("Canton Signal Feed scan budget", () => {
  it("stops starting searches once the budget is spent and advances only past scanned companies", async () => {
    const result = await scanCantonFeed(projects, 0, { batchSize: 9, budgetMs: 500 });
    const attempted = vi.mocked(searchYou).mock.calls.length;
    expect(attempted).toBeLessThan(10);
    expect(result.meta.scannedProjects).toHaveLength(attempted - 1);
    expect(result.meta.nextCursor).toBe(attempted - 1);
    vi.mocked(searchYou).mockClear();
  });

  it("keeps the cursor where it is when no search could start", async () => {
    const result = await scanCantonFeed(projects, 4, { batchSize: 9, budgetMs: 1 });
    expect(vi.mocked(searchYou).mock.calls.length).toBe(0);
    expect(result.meta.nextCursor).toBe(4);
    expect(result.meta.scannedProjects).toEqual([]);
  });

  it("scans a smaller rotating batch when the run asks for one", () => {
    expect(selectFeedProjects(projects, 0, 3).map((p) => p!.id)).toEqual(["p0", "p1", "p2"]);
  });
});
