import { expect, it, vi } from "vitest";
import { publicXVideo, X_VIDEO_ID, X_VIDEO_IDS, isXVideoId } from "./x-video-data";
import { fetchXVideo } from "./x-video.server";
const payload = () => ({ data: { id: X_VIDEO_ID, author_id: "1", text: "The video", public_metrics: { like_count: 0, impression_count: 120, retweet_count: 4 }, non_public_metrics: { url_link_clicks: 90 }, promoted_metrics: { impression_count: 800 } }, includes: { users: [{ id: "1", username: "CantonSignals", protected: false }], media: [{ type: "video", public_metrics: { view_count: 45 } }] } });
it("returns only public post counts and public video views, including real zeros", () => {
  expect(publicXVideo(payload())).toEqual({ text: "The video", metrics: { likes: 0, impressions: 120, reposts: 4, videoViews: 45 } });
});
it("does not invent missing metrics or substitute promoted impressions", () => {
  const p = payload(); p.data.public_metrics = {} as typeof p.data.public_metrics; p.includes.media = [];
  expect(publicXVideo(p).metrics).toEqual({});
});
it("rejects protected posts, wrong accounts and wrong post IDs", () => {
  const p = payload(); p.includes.users[0]!.protected = true;
  expect(() => publicXVideo(p)).toThrow();
  p.includes.users[0]!.protected = false; p.includes.users[0]!.username = "other";
  expect(() => publicXVideo(p)).toThrow();
  p.includes.users[0]!.username = "CantonSignals"; p.data.id = "other";
  expect(() => publicXVideo(p)).toThrow();
});
it("requests the exact post without requesting private boost metrics", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json(payload()));
  await fetchXVideo("test-token", fetcher);
  const url = String(fetcher.mock.calls[0]![0]);
  expect(url).toContain(`/2/tweets/${X_VIDEO_ID}?`);
  expect(url).toContain("public_metrics"); expect(url).not.toMatch(/non_public|organic|promoted/);
});
it("surfaces X lookup failures rather than returning zeros", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("Not available", { status: 403 }));
  await expect(fetchXVideo("test-token", fetcher)).rejects.toThrow("403");
});
it("reads the additional CantonSignals post without mixing the original post's counts", () => {
  const p = payload(); p.data.id = "2136915600178061381";
  expect(publicXVideo(p, "2136915600178061381").metrics.impressions).toBe(120);
  expect(() => publicXVideo(p)).toThrow();
});

it("allows only the three configured public post IDs", () => {
  expect(isXVideoId("2136915600178061381")).toBe(true);
  expect(isXVideoId("2136790390917193815")).toBe(true);
  expect(isXVideoId(X_VIDEO_ID)).toBe(true);
  expect(isXVideoId("unrelated")).toBe(false);
});
it("places the new video immediately below the top post", () => {
  expect(X_VIDEO_IDS).toEqual(["2136915600178061381", "2136790390917193815", X_VIDEO_ID]);
  const p = payload(); p.data.id = "2136790390917193815";
  expect(publicXVideo(p, "2136790390917193815").metrics.impressions).toBe(120);
});
