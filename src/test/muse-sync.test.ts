import { describe, expect, it, vi } from "vitest";
import { hashId } from "@/research/feed-sync.server";
import { MUSE_UPSERT_CHUNK, freshMuseRows, museFingerprint, museRows, syncMuse } from "@/research/muse-sync.server";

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

/** Records every write and answers the "what is already stored" read. */
function fakeDb(stored: { id: string; meta: { muse_hash?: string } }[]) {
  const writes: { table: string; rows: { id?: string; url?: string }[] }[] = [];
  return {
    writes,
    from: (table: string) => ({
      select: () => ({ in: async (_key: string, ids: string[]) => ({ data: table === "feed_items" ? stored.filter((r) => ids.includes(r.id)).map((r) => ({ id: r.id, muse_hash: r.meta.muse_hash ?? null })) : null, error: null }) }),
      upsert: async (rows: { id?: string; url?: string }[]) => {
        writes.push({ table, rows });
        return { error: null };
      },
    }),
  };
}

const serve = (payload: unknown) => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 })));
};

const storedFrom = (rows: ReturnType<typeof museRows>) =>
  rows.map((r) => ({ id: r.item.id, meta: { muse_hash: String(r.item.meta.muse_hash) } }));

describe("Muse briefings", () => {
  it("stores a briefing verbatim with its own source type and a ready article", () => {
    const [row] = museRows(feed(1), hashId);
    expect(row!.item.source_type).toBe("muse");
    expect(row!.item.host).toBe("canton.w3ai.io");
    expect(row!.item.published_at).toBe("2026-11-18T08:12:00.000Z");
    expect(row!.article.status).toBe("ok");
    expect(row!.article.article.rewritten).toBe(false);
    expect(row!.article.article.markdown).toBe("body 1");
  });

  it("writes nothing when every briefing is already stored unchanged", async () => {
    const rows = museRows(feed(3), hashId);
    const db = fakeDb(storedFrom(rows));
    serve(feed(3));
    await expect(syncMuse(db, hashId)).resolves.toBe(0);
    expect(db.writes).toEqual([]);
  });

  it("writes only the briefing that is new", async () => {
    const stored = storedFrom(museRows(feed(2), hashId));
    const db = fakeDb(stored);
    serve(feed(3));
    await expect(syncMuse(db, hashId)).resolves.toBe(1);
    expect(db.writes.map((w) => w.table)).toEqual(["feed_items", "feed_articles"]);
    expect(db.writes[0]!.rows.map((r) => r.id)).toEqual([hashId("muse:m-3")]);
    expect(db.writes[1]!.rows.map((r) => r.url)).toEqual(["https://canton.w3ai.io/feed/story-3"]);
  });

  it("rewrites a briefing whose text changed", async () => {
    const stored = storedFrom(museRows(feed(1), hashId));
    const db = fakeDb(stored);
    serve(feed(1, () => "corrected body"));
    await expect(syncMuse(db, hashId)).resolves.toBe(1);
    expect(db.writes[0]!.rows).toHaveLength(1);
  });

  it("keeps every write small by chunking a first full refresh", async () => {
    const db = fakeDb([]);
    serve(feed(60));
    await expect(syncMuse(db, hashId)).resolves.toBe(60);
    expect(db.writes.map((w) => w.rows.length)).toEqual([
      MUSE_UPSERT_CHUNK, MUSE_UPSERT_CHUNK, 10,
      MUSE_UPSERT_CHUNK, MUSE_UPSERT_CHUNK, 10,
    ]);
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
