import { beforeEach, expect, it, vi } from "vitest";
import { X_VIDEO_CACHE_MS, type XVideoSnapshot } from "./x-video-data";
const mocks = vi.hoisted(() => ({ from: vi.fn(), bearer: vi.fn(), fetch: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/research/x-oauth2.server", () => ({ xBearer: mocks.bearer }));
import { readXVideo } from "./x-video.server";
beforeEach(() => { vi.resetAllMocks(); vi.stubGlobal("fetch", mocks.fetch); });
function query(result: unknown) {
  const chain: any = { then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve) };
  for (const method of ["select", "eq", "maybeSingle", "update", "upsert"]) chain[method] = vi.fn(() => chain);
  return chain;
}
it("reuses a fresh snapshot without another paid X lookup", async () => {
  const snapshot: XVideoSnapshot = { metrics: { likes: 0 }, attemptedAt: new Date().toISOString(), fetchedAt: new Date().toISOString() };
  mocks.from.mockReturnValue(query({ data: { value: snapshot }, error: null }));
  expect(await readXVideo()).toEqual(snapshot);
  expect(mocks.bearer).not.toHaveBeenCalled(); expect(mocks.fetch).not.toHaveBeenCalled();
});
it("retains successful counts and their original date on an X outage", async () => {
  const date = new Date(Date.now() - X_VIDEO_CACHE_MS - 1000).toISOString();
  const snapshot: XVideoSnapshot = { metrics: { likes: 5 }, attemptedAt: date, fetchedAt: date };
  mocks.from.mockReturnValueOnce(query({ data: { value: snapshot, updated_at: date }, error: null })).mockReturnValueOnce(query({ data: [{ key: "claim" }], error: null })).mockReturnValueOnce(query({ error: null }));
  mocks.bearer.mockRejectedValue(new Error("X not connected"));
  const result = await readXVideo();
  expect(result.metrics).toEqual({ likes: 5 }); expect(result.fetchedAt).toBe(date);
  expect(result.error).toContain("currently unavailable");
  expect(Date.parse(result.attemptedAt)).toBeGreaterThan(Date.parse(date));
});
it("does not make a second X lookup when another visitor owns the claim", async () => {
  mocks.from.mockReturnValueOnce(query({ data: null, error: null })).mockReturnValueOnce(query({ data: [], error: null }));
  expect((await readXVideo()).error).toContain("refreshing");
  expect(mocks.bearer).not.toHaveBeenCalled(); expect(mocks.fetch).not.toHaveBeenCalled();
});
it("uses a separate cache key for the additional post", async () => {
  const snapshot: XVideoSnapshot = { metrics: { likes: 7 }, attemptedAt: new Date().toISOString(), fetchedAt: new Date().toISOString() };
  const chain = query({ data: { value: snapshot }, error: null });
  mocks.from.mockReturnValue(chain);
  expect((await readXVideo("2136915600178061381")).metrics.likes).toBe(7);
  expect(chain.eq).toHaveBeenCalledWith("key", "x_video_public_2136915600178061381");
  expect(mocks.fetch).not.toHaveBeenCalled();
});
