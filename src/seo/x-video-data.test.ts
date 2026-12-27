import { expect, it, vi } from "vitest";
import { publicXVideo, X_VIDEO_ID, X_VIDEO_IDS, isXVideoId, pickXVideoVariant, xDuration, xImageSized, xImageUrl, xPostParts, xVideoUrl } from "./x-video-data";
import { fetchXVideo } from "./x-video.server";
const payload = () => ({ data: { id: X_VIDEO_ID, author_id: "1", text: "The video", public_metrics: { like_count: 0, impression_count: 120, retweet_count: 4 }, non_public_metrics: { url_link_clicks: 90 }, promoted_metrics: { impression_count: 800 } }, includes: { users: [{ id: "1", username: "CantonSignals", protected: false }], media: [{ type: "video", public_metrics: { view_count: 45 } }] } });
it("returns only public post counts and public video views, including real zeros", () => {
  expect(publicXVideo(payload())).toEqual({ text: "The video", metrics: { likes: 0, impressions: 120, reposts: 4, videoViews: 45 }, author: { name: "CantonSignals", username: "CantonSignals", verified: false } });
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

const rich = () => {
  const p = payload() as any;
  p.data.created_at = "2026-12-26T15:04:00.000Z";
  p.includes.users[0] = { id: "1", username: "CantonSignals", name: "Canton Signals", protected: false, verified: true, profile_image_url: "https://pbs.twimg.com/profile_images/1/a_normal.jpg" };
  p.includes.media = [{ type: "video", public_metrics: { view_count: 45 }, preview_image_url: "https://pbs.twimg.com/amplify_video_thumb/1/img/a.jpg", duration_ms: 118_400, width: 1920, height: 1080, variants: [
    { content_type: "application/x-mpegURL", url: "https://video.twimg.com/amplify_video/1/pl/a.m3u8" },
    { content_type: "video/mp4", bit_rate: 10_368_000, url: "https://video.twimg.com/amplify_video/1/vid/avc1/1920x1080/d.mp4" },
    { content_type: "video/mp4", bit_rate: 288_000, url: "https://video.twimg.com/amplify_video/1/vid/avc1/480x270/a.mp4" },
    { content_type: "video/mp4", bit_rate: 2_176_000, url: "https://video.twimg.com/amplify_video/1/vid/avc1/1280x720/c.mp4" },
    { content_type: "video/mp4", bit_rate: 832_000, url: "https://video.twimg.com/amplify_video/1/vid/avc1/640x360/b.mp4" },
  ] }];
  return p;
};
it("returns the post card fields from the same X response", () => {
  const post = publicXVideo(rich());
  expect(post.createdAt).toBe("2026-12-26T15:04:00.000Z");
  expect(post.author).toEqual({ name: "Canton Signals", username: "CantonSignals", verified: true, avatar: "https://pbs.twimg.com/profile_images/1/a_normal.jpg" });
  expect(post.media).toMatchObject({ previewUrl: "https://pbs.twimg.com/amplify_video_thumb/1/img/a.jpg", durationMs: 118_400, width: 1920, height: 1080 });
  expect(post.media?.variants.map((v) => v.bitRate)).toEqual([288_000, 832_000, 2_176_000, 10_368_000]);
});
it("asks X for the card fields in the one existing request", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json(rich()));
  await fetchXVideo("test-token", fetcher);
  expect(fetcher).toHaveBeenCalledTimes(1);
  const q = new URL(String(fetcher.mock.calls[0]![0])).searchParams;
  expect(q.get("tweet.fields")).toContain("created_at");
  expect(q.get("user.fields")).toBe("username,protected,name,profile_image_url,verified");
  expect(q.get("media.fields")).toBe("type,public_metrics,preview_image_url,duration_ms,width,height,variants");
});
it("accepts only https addresses on X's own image and video hosts", () => {
  expect(xImageUrl("https://pbs.twimg.com/a.jpg")).toBe("https://pbs.twimg.com/a.jpg");
  for (const bad of ["http://pbs.twimg.com/a.jpg", "https://pbs.twimg.com.evil.test/a.jpg", "https://evil.test/pbs.twimg.com/a.jpg", "https://user@pbs.twimg.com/a.jpg", "https://pbs.twimg.com:8443/a.jpg", "javascript:alert(1)", "//pbs.twimg.com/a.jpg", 5, null]) expect(xImageUrl(bad)).toBeUndefined();
  expect(xVideoUrl("https://video.twimg.com/a.mp4")).toBe("https://video.twimg.com/a.mp4");
  expect(xVideoUrl("https://pbs.twimg.com/a.mp4")).toBeUndefined();
  expect(xVideoUrl("http://video.twimg.com/a.mp4")).toBeUndefined();
});
it("drops media and avatars from other hosts and non-mp4 files", () => {
  const p = rich();
  p.includes.users[0].profile_image_url = "https://evil.test/a.jpg";
  p.includes.media[0].variants.push({ content_type: "video/mp4", bit_rate: 5, url: "https://evil.test/vid/100x100/a.mp4" });
  const post = publicXVideo(p);
  expect(post.author?.avatar).toBeUndefined();
  expect(post.media?.variants.every((v) => v.url.startsWith("https://video.twimg.com/") && v.url.endsWith(".mp4"))).toBe(true);
  expect(post.media?.variants).toHaveLength(4);
  p.includes.media[0].preview_image_url = "https://evil.test/a.jpg";
  expect(publicXVideo(p).media).toBeUndefined();
});
it("returns no media when the post has none or only a photo", () => {
  const p = rich(); p.includes.media = [{ type: "photo", url: "https://pbs.twimg.com/media/a.jpg" }];
  expect(publicXVideo(p).media).toBeUndefined();
  delete p.includes.media;
  expect(publicXVideo(p).media).toBeUndefined();
});
it("plays at most a 1280px file on desktop and a smaller one on phones", () => {
  const variants = publicXVideo(rich()).media!.variants;
  expect(pickXVideoVariant(variants, 1280)).toContain("/1280x720/");
  expect(pickXVideoVariant(variants, 720)).toContain("/640x360/");
  expect(pickXVideoVariant(variants.slice(3), 1280)).toContain("/1920x1080/");
  expect(pickXVideoVariant([], 1280)).toBeUndefined();
  const unsized = [{ url: "https://video.twimg.com/a.mp4", bitRate: 5_000_000 }, { url: "https://video.twimg.com/b.mp4", bitRate: 2_000_000 }, { url: "https://video.twimg.com/c.mp4", bitRate: 600_000 }];
  expect(pickXVideoVariant(unsized, 1280)).toBe("https://video.twimg.com/b.mp4");
  expect(pickXVideoVariant(unsized, 720)).toBe("https://video.twimg.com/c.mp4");
});
it("drops the trailing media link, keeps line breaks and links the rest", () => {
  expect(xPostParts("Line one\n\nRead https://t.co/abc123. Now &amp; later https://t.co/media99", true)).toEqual([
    { text: "Line one\n\nRead " }, { text: "t.co/abc123", href: "https://t.co/abc123" }, { text: "." }, { text: " Now & later" },
  ]);
  expect(xPostParts("Read https://t.co/abc123", false)).toEqual([{ text: "Read " }, { text: "t.co/abc123", href: "https://t.co/abc123" }]);
});
it("sizes previews and formats the duration", () => {
  expect(xImageSized("https://pbs.twimg.com/amplify_video_thumb/1/img/a.jpg", "small")).toBe("https://pbs.twimg.com/amplify_video_thumb/1/img/a.jpg?name=small");
  expect(xDuration(118_400)).toBe("1:58");
  expect(xDuration(9_000)).toBe("0:09");
});
