/* Muse briefings: pulled verbatim from the Muse GitHub repo's JSON Feed, never AI-rewritten. Collecting puts the new
   ones on the waiting list (signal-queue.server.ts); they reach feed_items + feed_articles (status ok) only when the
   quarter-hour publishing step lists one. Only briefings not seen before are written. */
export const MUSE_FEED_URL = "https://raw.githubusercontent.com/PlatoDataNetwork/canton-infiniti-feed/main/feed.json";
export const MUSE_REPO = "https://github.com/PlatoDataNetwork/canton-infiniti-feed";

type MuseLink = { source?: string; url?: string };
type MuseItem = { id?: string; slug?: string; url?: string; title?: string; content_text?: string; body?: string; date_published?: string; published?: string; date_modified?: string; tags?: string[]; image?: string | null; image_url?: string | null; kind?: string; authors?: { name?: string }[]; source?: string; publisher?: string; source_url?: string; original_url?: string; external_url?: string; links?: MuseLink[]; source_links?: MuseLink[] };

/** Fingerprint of everything the stored copy depends on, so unchanged briefings are skipped. */
export function museFingerprint(hashId: (s: string) => string, published: string | null, markdown: string, sourceName?: string | null, sourceUrl?: string | null, links?: { url: string }[]) {
  return hashId(`muse|${published ?? ""}|${sourceName ?? ""}|${sourceUrl ?? ""}|${(links ?? []).map((l) => l.url).join(",")}|${markdown}`);
}

export function museRows(feed: { items?: MuseItem[] }, hashId: (s: string) => string) {
  const items = (feed.items ?? []).filter((i) => i.url?.startsWith("https://") && i.title && String(i.content_text || i.body || "").trim());
  return items.map((i) => {
    const markdown = String(i.content_text || i.body || "").trim();
    const published = i.date_published || i.published || null;
    const desc = markdown.replace(/\*\*/g, "").replace(/\s+/g, " ").slice(0, 400);
    // Original-publisher attribution supplied by Muse; shown in the Sources & attribution block.
    const sourceName = i.source || i.publisher || null;
    const sourceUrl = i.original_url || i.source_url || i.external_url || null;
    const sourceLinks = (i.source_links || i.links || []).filter((l) => l && l.url).map((l) => ({ source: l.source || "", url: l.url! }));
    return {
      item: { id: hashId("muse:" + (i.id || i.url)), url: i.url!, title: i.title!, description: desc, host: "canton.w3ai.io", source_type: "muse", project_ids: ["canton-network"], published_at: published && Date.parse(published) ? new Date(published).toISOString() : null, meta: { muse: true, slug: i.slug, kind: i.kind, tags: i.tags ?? [], image: i.image_url || i.image || null, repo: MUSE_REPO, source_name: sourceName, source_url: sourceUrl, source_links: sourceLinks, muse_hash: museFingerprint(hashId, published, markdown, sourceName, sourceUrl, sourceLinks) } },
      article: { url: i.url!, status: "ok", error: null, attempts: 1, article: { title: i.title, description: desc, language: "en", sourceUrl: sourceUrl ?? i.url, statusCode: 200, publishedTime: published ?? "", modifiedTime: i.date_modified ?? "", author: i.authors?.[0]?.name ?? "Infiniti Signals", markdown, truncated: false, rewritten: false, muse: true } },
    };
  });
}

/** Rows the database does not already hold in this exact form. */
export function freshMuseRows(rows: ReturnType<typeof museRows>, stored: Map<string, string>) {
  return rows.filter((r) => stored.get(r.item.id) !== r.item.meta.muse_hash);
}

/** Collects new Muse briefings into the waiting list; the quarter-hour publishing step lists them, one at a time,
    as these same rows. A briefing that is already listed, waiting or released is left alone. Returns how many were new. */
export async function syncMuse(db: any, hashId: (s: string) => string, timeoutMs = 15_000) {
  const res = await fetch(MUSE_FEED_URL + "?t=" + Date.now(), { headers: { "User-Agent": "canton-signal-feed" }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`Muse feed [${res.status}]`);
  const rows = museRows(await res.json(), hashId);
  if (!rows.length) return 0;
  const { enqueueSignals } = await import("./signal-queue.server");
  const now = Date.now();
  return enqueueSignals(db, rows.map((r) => ({ kind: "muse" as const, rank: 0, at: r.item.published_at ?? new Date(now).toISOString(), row: r.item, article: r.article })), now);
}
