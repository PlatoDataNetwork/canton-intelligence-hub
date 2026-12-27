import { beforeEach, expect, it, vi } from "vitest";
import { X_VIDEO_CACHE_MS, X_VIDEO_SHAPE, type XVideoSnapshot } from "./x-video-data";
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
  const snapshot: XVideoSnapshot = { shape: X_VIDEO_SHAPE, metrics: { likes: 0 }, attemptedAt: new Date().toISOString(), fetchedAt: new Date().toISOString() };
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
  const snapshot: XVideoSnapshot = { shape: X_VIDEO_SHAPE, metrics: { likes: 7 }, attemptedAt: new Date().toISOString(), fetchedAt: new Date().toISOString() };
  const chain = query({ data: { value: snapshot }, error: null });
  mocks.from.mockReturnValue(chain);
  expect((await readXVideo("2136915600178061381")).metrics.likes).toBe(7);
  expect(chain.eq).toHaveBeenCalledWith("key", "x_video_public_2136915600178061381");
  expect(mocks.fetch).not.toHaveBeenCalled();
});

const media = { previewUrl: "https://pbs.twimg.com/amplify_video_thumb/1/img/a.jpg", variants: [{ url: "https://video.twimg.com/amplify_video/1/vid/avc1/1280x720/c.mp4", bitRate: 2_176_000 }] };
const xReply = () => Response.json({ data: { id: "2136524866698293428", author_id: "1", text: "The video", created_at: "2026-12-26T15:04:00.000Z", public_metrics: { like_count: 9 } }, includes: { users: [{ id: "1", username: "CantonSignals", name: "Canton Signals", protected: false }], media: [{ type: "video", preview_image_url: media.previewUrl, variants: [{ content_type: "video/mp4", bit_rate: 2_176_000, url: media.variants[0]!.url }] }] } });
it("refreshes a fresh snapshot saved before the post card fields existed, once", async () => {
  const now = new Date().toISOString();
  const old = { metrics: { likes: 5 }, attemptedAt: now, fetchedAt: now } as XVideoSnapshot;
  mocks.from.mockReturnValueOnce(query({ data: { value: old, updated_at: now }, error: null })).mockReturnValueOnce(query({ data: [{ key: "claim" }], error: null })).mockReturnValueOnce(query({ error: null }));
  mocks.bearer.mockResolvedValue("token"); mocks.fetch.mockResolvedValue(xReply());
  const result = await readXVideo();
  expect(mocks.fetch).toHaveBeenCalledTimes(1);
  expect(result.shape).toBe(X_VIDEO_SHAPE); expect(result.media).toEqual({ previewUrl: media.previewUrl }); expect(result.metrics).toEqual({ likes: 9 });
  mocks.from.mockReturnValue(query({ data: { value: result }, error: null }));
  expect(await readXVideo()).toEqual(result);
  expect(mocks.fetch).toHaveBeenCalledTimes(1);
});
it("marks an old snapshot as current even when its one refresh fails, keeping its counts", async () => {
  const now = new Date().toISOString();
  const old = { metrics: { likes: 5 }, attemptedAt: now, fetchedAt: now } as XVideoSnapshot;
  mocks.from.mockReturnValueOnce(query({ data: { value: old, updated_at: now }, error: null })).mockReturnValueOnce(query({ data: [{ key: "claim" }], error: null })).mockReturnValueOnce(query({ error: null }));
  mocks.bearer.mockRejectedValue(new Error("X not connected"));
  const result = await readXVideo();
  expect(result.shape).toBe(X_VIDEO_SHAPE); expect(result.metrics).toEqual({ likes: 5 }); expect(result.media).toBeUndefined();
});
it("keeps the last good media as well as the counts when a refresh fails", async () => {
  const date = new Date(Date.now() - X_VIDEO_CACHE_MS - 1000).toISOString();
  const snapshot: XVideoSnapshot = { shape: X_VIDEO_SHAPE, metrics: { likes: 5 }, media, author: { name: "Canton Signals", username: "CantonSignals", verified: false }, attemptedAt: date, fetchedAt: date };
  mocks.from.mockReturnValueOnce(query({ data: { value: snapshot, updated_at: date }, error: null })).mockReturnValueOnce(query({ data: [{ key: "claim" }], error: null })).mockReturnValueOnce(query({ error: null }));
  mocks.bearer.mockResolvedValue("token"); mocks.fetch.mockResolvedValue(new Response("down", { status: 503 }));
  const result = await readXVideo();
  expect(result.media).toEqual({ previewUrl: media.previewUrl }); expect(result.author?.username).toBe("CantonSignals"); expect(result.metrics).toEqual({ likes: 5 });
  expect(result.error).toContain("currently unavailable");
});

it("returns old fresh cached card data without exposing its playable variants", async () => {
  const now = new Date().toISOString();
  const snapshot = { shape: X_VIDEO_SHAPE, metrics: { likes: 7 }, media, attemptedAt: now, fetchedAt: now };
  mocks.from.mockReturnValue(query({ data: { value: snapshot }, error: null }));
  expect((await readXVideo()).media).toEqual({ previewUrl: media.previewUrl });
  expect(mocks.fetch).not.toHaveBeenCalled();
});
