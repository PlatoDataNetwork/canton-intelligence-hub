/* Muse briefings: pulled verbatim from the Muse GitHub repo's JSON Feed and stored
   in feed_items + feed_articles (status ok) so they are never AI-rewritten.
   Only items that are new or whose text changed are written, so a routine run
   costs a few kilobytes instead of the whole feed. */
export const MUSE_FEED_URL = "https://raw.githubusercontent.com/PlatoDataNetwork/canton-infiniti-feed/main/feed.json";
export const MUSE_REPO = "https://github.com/PlatoDataNetwork/canton-infiniti-feed";
export const MUSE_UPSERT_CHUNK = 25;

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

async function upsertChunked(db: any, table: string, rows: any[], onConflict: string, chunk = MUSE_UPSERT_CHUNK) {
  for (let i = 0; i < rows.length; i += chunk) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + chunk), { onConflict });
    if (error) throw error;
  }
}

export async function syncMuse(db: any, hashId: (s: string) => string, timeoutMs = 15_000) {
  const res = await fetch(MUSE_FEED_URL + "?t=" + Date.now(), { headers: { "User-Agent": "canton-signal-feed" }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`Muse feed [${res.status}]`);
  const rows = museRows(await res.json(), hashId);
  if (!rows.length) return 0;
  // Only the fingerprints of the briefings in this feed are read, never every stored briefing.
  const known = new Map<string, string>();
  const ids = rows.map((r) => r.item.id);
  for (let i = 0; i < ids.length; i += 100) {
    const { data: stored, error: readError } = await db.from("feed_items").select("id, muse_hash:meta->>muse_hash").in("id", ids.slice(i, i + 100));
    if (readError) throw readError;
    for (const r of (stored ?? []) as { id: string; muse_hash?: string | null }[]) known.set(r.id, String(r.muse_hash ?? ""));
  }
  const fresh = freshMuseRows(rows, known);
  if (!fresh.length) return 0;
  await upsertChunked(db, "feed_articles", fresh.map((r) => r.article), "url");
  await upsertChunked(db, "feed_items", fresh.map((r) => r.item), "id");
  return fresh.length;
}
