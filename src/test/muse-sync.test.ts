import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashId } from "@/research/feed-sync.server";
import { freshMuseRows, museFingerprint, museRows, syncMuse } from "@/research/muse-sync.server";
import { WAIT_PREFIX } from "@/research/signal-queue.server";
import { memoryDb, resetDb, table } from "./memory-db";

const item = (n: number, text = `body ${n}`) => ({
  id: `m-${n}`,
  slug: `story-${n}`,
  url: `https://canton.w3ai.io/feed/story-${n}`,
  title: `Story ${n}`,
  content_text: text,
  date_published: "2026-11-18T03:12:00-05:00",
  tags: ["canton"],
});

const feed = (count: number, text?: (n: number) => string) => ({
  items: Array.from({ length: count }, (_, i) => item(i + 1, text ? text(i + 1) : undefined)),
});

const serve = (payload: unknown) => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 })));
};

/** Briefings that are already listed in the feed. */
const list = (rows: ReturnType<typeof museRows>) => { for (const r of rows) table("feed_items").push({ ...r.item }); };
const waiting = () => table("feed_sync_state").filter((r) => String(r["key"]).startsWith(WAIT_PREFIX));

describe("Muse briefings", () => {
  beforeEach(() => { resetDb(); });
  it("stores a briefing verbatim with its own source type and a ready article", () => {
    const [row] = museRows(feed(1), hashId);
    expect(row!.item.source_type).toBe("muse");
    expect(row!.item.host).toBe("canton.w3ai.io");
    expect(row!.item.published_at).toBe("2026-11-18T08:12:00.000Z");
    expect(row!.article.status).toBe("ok");
    expect(row!.article.article.rewritten).toBe(false);
    expect(row!.article.article.markdown).toBe("body 1");
  });

  it("writes nothing when every briefing is already listed", async () => {
    list(museRows(feed(3), hashId));
    serve(feed(3));
    await expect(syncMuse(memoryDb, hashId)).resolves.toBe(0);
    expect(waiting()).toEqual([]);
    expect(table("feed_items")).toHaveLength(3);
  });

  it("puts only the new briefing on the waiting list, with its finished article, and lists nothing itself", async () => {
    list(museRows(feed(2), hashId));
    serve(feed(3));
    await expect(syncMuse(memoryDb, hashId)).resolves.toBe(1);
    expect(waiting().map((r) => r["key"])).toEqual([WAIT_PREFIX + hashId("muse:m-3")]);
    expect(waiting()[0]!["value"]).toMatchObject({ state: "waiting", kind: "muse", row: { id: hashId("muse:m-3"), source_type: "muse" }, article: { url: "https://canton.w3ai.io/feed/story-3", status: "ok" } });
    expect(table("feed_items")).toHaveLength(2);
    expect(table("feed_articles")).toHaveLength(0);
    // Collected again before it is published: still one entry.
    await expect(syncMuse(memoryDb, hashId)).resolves.toBe(0);
    expect(waiting()).toHaveLength(1);
  });

  it("leaves a listed briefing alone when its text changed: collecting never writes to the feed", async () => {
    list(museRows(feed(1), hashId));
    serve(feed(1, () => "corrected body"));
    await expect(syncMuse(memoryDb, hashId)).resolves.toBe(0);
    expect(waiting()).toEqual([]);
  });

  it("queues a first full feed without listing any of it", async () => {
    serve(feed(60));
    await expect(syncMuse(memoryDb, hashId)).resolves.toBe(60);
    expect(waiting()).toHaveLength(60);
    expect(table("feed_items")).toHaveLength(0);
  });

  it("treats a different publication time or body as a different briefing", () => {
    const base = museFingerprint(hashId, "2026-11-18T03:12:00-05:00", "same");
    expect(museFingerprint(hashId, "2026-11-18T04:12:00-05:00", "same")).not.toBe(base);
    expect(museFingerprint(hashId, "2026-11-18T03:12:00-05:00", "edited")).not.toBe(base);
    expect(museFingerprint(hashId, "2026-11-18T03:12:00-05:00", "same")).toBe(base);
  });

  it("skips briefings with no usable address or title", () => {
    expect(museRows({ items: [{ id: "x", title: "No url" }, { id: "y", url: "http://plain/", title: "Not https" }] }, hashId)).toEqual([]);
    expect(freshMuseRows([], new Map())).toEqual([]);
  });
});
