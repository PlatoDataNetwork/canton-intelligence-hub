import { describe, expect, it, vi } from "vitest";
import { xLength, xPostParts } from "@/lib/social-x";
import { briefingRows, formatBriefingPost, formatSignalPost, pickSignals, X_BRIEFING_HEADLINES, type FeedRow } from "@/lib/social-briefing";
import { createXPublisher } from "@/research/social-x.server";

const at = new Date("2026-11-26T21:00:00Z");
const rows: FeedRow[] = Array.from({ length: 6 }, (_, i) => ({ title: `Headline ${i + 1}: Canton 🚀 settlement upgrade`, url: `https://example.org/${i}`, description: "A factual development was recorded today.", source_type: "muse", published_at: at.toISOString() }));
const credentials = { consumerKey: "test-key", consumerSecret: "test-secret", accessToken: "test-token", accessSecret: "test-token-secret" };

describe("X publishing", () => {
  it("selects four individual non-GitHub signals per run", () => {
    expect(pickSignals([...rows, { ...rows[0], title: "GitHub", url: "https://github.com/org/repo", source_type: "github", description: "", published_at: at.toISOString() }], new Set())).toHaveLength(4);
  });
  it("keeps dated Unicode signals within X's 280-character budget", () => {
    const row = rows[0];
    if (!row) throw new Error("Missing fixture");
    const text = formatSignalPost(row, at, "x");
    expect(xLength(text)).toBeLessThanOrEqual(280);
    expect(text).toContain("Nov 26, 2026 · 4:00 PM EST");
    expect(xLength("abc")).toBe(3);
    expect(xLength("🚀")).toBe(2);
  });
  it("keeps two complete stories and two Canton article links in an hourly thread", () => {
    const parts = xPostParts(formatBriefingPost(briefingRows(rows, at, new Set(), X_BRIEFING_HEADLINES), at, "x"));
    expect(parts).toHaveLength(2);
    parts.forEach((part, i) => {
      expect(part).toContain(`${i + 1}. Headline ${i + 1}`);
      expect(part).toContain("A factual development was recorded today.");
      expect(part).toContain("https://canton.w3ai.io/signals/");
      expect(part).toContain("#InfinitiMarkets");
      expect(part.match(/#[A-Za-z]+/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
      expect(xLength(part)).toBeLessThanOrEqual(280);
    });
  });
  it("uploads rotating artwork and connects both replies", async () => {
    const bodies: Record<string, unknown>[] = [];
    const request = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/users/me")) return Response.json({ data: { username: "infinitimarkets" } });
      if (url.startsWith("https://art.example/")) return new Response(new Uint8Array([1, 2, 3]));
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      if (url.endsWith("/media/upload")) { expect(body['media_category']).toBe("tweet_image"); return Response.json({ data: { id: "media-1" } }); }
      bodies.push(body);
      return Response.json({ data: { id: String(bodies.length) } });
    });
    const publisher = createXPublisher(credentials, request);
    const briefing = briefingRows(rows, at, new Set(), X_BRIEFING_HEADLINES);
    expect(await publisher.send(formatBriefingPost(briefing, at, "x"), "https://art.example/image.webp")).toBe("1,2");
    expect(bodies[0]?.['media']).toEqual({ media_ids: ["media-1"] });
    expect(bodies[1]?.['reply']).toEqual({ in_reply_to_tweet_id: "1" });
    for (const body of bodies) {
      const text = String(body['text']);
      expect(text).toContain("#InfinitiMarkets");
      expect(text.match(/#[A-Za-z]+/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
      expect(xLength(text)).toBeLessThanOrEqual(280);
    }
  });
  it("refuses to publish to an unintended account", async () => {
    const request = vi.fn<typeof fetch>(async () => Response.json({ data: { username: "other-account" } }));
    await expect(createXPublisher(credentials, request).send("Canton Signals", "https://art.example/image.jpg")).rejects.toThrow("@infinitimarkets");
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("retains provider denial status for the channel's pause logic", async () => {
    const request = vi.fn<typeof fetch>(async () => new Response('{"detail":"Write permission denied"}', { status: 403 }));
    await expect(createXPublisher(credentials, request).verify()).rejects.toMatchObject({ status: 403 });
  });
});